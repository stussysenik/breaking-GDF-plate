"""PS2 .SET moveset decoder.

Walks the B-Boy (USA) PS2 ``.SET`` container byte-for-byte and emits a partial
``clip-1`` shaped document with provenance, chunk metadata, embedded evidence
and explicit ``unknown`` bytes.  It never invents clip names, events,
transitions or joint mappings: payload decoding (key layout / skeleton map)
stays open until the staged deep-dive proves it.

Format evidence (docs/re/bboy-ps2/subsystems/animation-motion.md):
  - Header: ``SET\\0`` + u32 ``n``, ``24``, ``4n+24``, ``0``, ``0``, ``12n+24``,
    ``metaOff``.
  - Offset table at ``+0x20``: ``n`` little-endian u32 offsets. Positive entries
    point at ``0x0F59`` chunks (``type, size, version=0``). Some files pad the
    table with trailing zeros; small single-clip files (``BENNYA``) start the
    chunk right after the table.
  - ``metaOff`` (+0x1c) points at another ``0x0F59`` chunk when non-zero.
  - Chunk payload head: float duration (s), u32 ``24``, u32 size/offset word,
    followed by pointer-shaped fields — layout not decoded yet.
  - Tail: RenderWare paths (animation graphs, moveset cross-refs) and
    ``st_r1_*`` joint-name records.

Invalid files refuse with a named reason (``ValueError``).
"""

from __future__ import annotations

import hashlib
import json
import math
import re
import struct
from pathlib import Path
from typing import Any

MAGIC = b"SET\x00"
CHUNK_TYPE = 0x0F59
CHUNK_HEADER = 12  # u32 type, u32 size, u32 version
N_JOINTS = 25
MAX_UNKNOWN_PER_CHUNK = 8

_PATH_RE = re.compile(rb"[A-Za-z]:\\\\[^\x00]+\.rp2|[A-Za-z0-9_ -]+\.rp2")
_JOINT_RE = re.compile(rb"st_r1_[A-Za-z0-9_]+")
_MOVESET_RE = re.compile(rb"[A-Za-z0-9_]+\.[Ss][Ee][Tt]")
_TEXT_RE = re.compile(rb"[\x20-\x7e]{5,}")


def _sha256_of_path(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _read_header(data: bytes) -> dict[str, int]:
    if not data.startswith(MAGIC):
        raise ValueError(f"bad magic: expected {MAGIC!r}, got {data[:4]!r}")
    if len(data) < 32:
        raise ValueError("truncated SET header")
    n, w24, w4n24, zero1, zero2, w12n24, meta_off = struct.unpack_from("<7I", data, 4)
    table_end = 32 + 4 * n
    if table_end > len(data):
        raise ValueError(f"truncated offset table: need {table_end} bytes, have {len(data)}")
    return {
        "n": n,
        "word24": w24,
        "word_4n24": w4n24,
        "zero1": zero1,
        "zero2": zero2,
        "word_12n24": w12n24,
        "metaOff": meta_off,
    }


def _chunk_offsets(data: bytes, header: dict[str, int], strict: bool = True) -> tuple[list[int], list[int]]:
    n = header["n"]
    offsets = list(struct.unpack_from(f"<{n}I", data, 32)) if n else []
    positive = [o for o in offsets if o]
    meta = header["metaOff"]
    # Single-clip files put the chunk immediately after the table.
    if not positive and len(data) >= 32 + 4 * n + CHUNK_HEADER:
        after = 32 + 4 * n
        if struct.unpack_from("<I", data, after)[0] == CHUNK_TYPE:
            positive = [after]
    if meta and meta + CHUNK_HEADER <= len(data):
        positive = [*positive, meta]
    seen: set[int] = set()
    ordered: list[int] = []
    for o in positive:
        if o in seen:
            continue
        seen.add(o)
        if o < 32 or o + CHUNK_HEADER > len(data):
            if strict:
                raise ValueError(f"offset {o} out of range for {len(data)}-byte file")
            continue
        ordered.append(o)
    return offsets, ordered


def _read_chunk(data: bytes, off: int) -> dict[str, Any]:
    ctype, size, version = struct.unpack_from("<3I", data, off)
    if ctype != CHUNK_TYPE:
        return {
            "offset": off,
            "type": f"0x{ctype:04X}",
            "size": size,
            "version": version,
            "valid": False,
            "reason": f"chunk type 0x{ctype:04X} is not 0x0F59",
        }
    end = off + CHUNK_HEADER + size
    truncated = end > len(data)
    payload = data[off + CHUNK_HEADER : min(end, len(data))]
    duration = struct.unpack_from("<f", payload, 0)[0] if len(payload) >= 4 else None
    word24 = struct.unpack_from("<I", payload, 4)[0] if len(payload) >= 8 else None
    word8 = struct.unpack_from("<I", payload, 8)[0] if len(payload) >= 12 else None
    return {
        "offset": off,
        "type": "0x0F59",
        "size": size,
        "version": version,
        "valid": version == 0 and not truncated,
        "payload_offset": off + CHUNK_HEADER,
        "payload_end": end if not truncated else len(data),
        "duration_sec": round(float(duration), 4) if duration is not None and duration == duration else None,
        "word24": word24,
        "word8": word8,
        "reason": "truncated payload" if truncated else (None if version == 0 else f"version {version}, expected 0"),
    }


def _strings_in(data: bytes) -> dict[str, list[Any]]:
    paths: list[dict[str, Any]] = []
    joints: list[str] = []
    movesets: list[str] = []
    for m in _PATH_RE.finditer(data):
        s = m.group().decode("ascii", errors="replace")
        if s not in [p["text"] for p in paths]:
            paths.append({"offset": m.start(), "text": s})
    for m in _JOINT_RE.finditer(data):
        s = m.group().decode("ascii", errors="replace")
        if s not in joints:
            joints.append(s)
    for m in _MOVESET_RE.finditer(data):
        s = m.group().decode("ascii", errors="replace")
        if s not in movesets:
            movesets.append(s)
    return {"paths": paths, "joint_names": joints, "moveset_refs": movesets}


def inspect_set(path: Path) -> dict[str, Any]:
    """Inspect a .SET file: header, offset table and chunk headers."""
    data = path.read_bytes()
    header = _read_header(data)
    offsets, chunk_offsets = _chunk_offsets(data, header, strict=False)
    chunks = [_read_chunk(data, o) for o in chunk_offsets]
    strings = _strings_in(data)
    return {
        "magic": data[:4].hex(),
        "n": header["n"],
        "header_words": {
            "word24": header["word24"],
            "word_4n24": header["word_4n24"],
            "zero1": header["zero1"],
            "zero2": header["zero2"],
            "word_12n24": header["word_12n24"],
        },
        "metaOff": header["metaOff"],
        "offset_table": offsets,
        "chunk_count": len(chunks),
        "chunks": chunks[:64],
        "joint_names": strings["joint_names"],
        "paths": strings["paths"][:32],
        "moveset_refs": strings["moveset_refs"],
        "file_size": len(data),
    }


def decode_set(path: Path) -> dict[str, Any]:
    """Decode a .SET file into a partial clip-1 document.

    Every discovered chunk is recorded with its byte offset, size, version and
    payload-head metadata.  Payload bytes stay ``unknown`` (the key layout is
    not decoded), and embedded strings are evidence only — never guessed clips.
    """
    data = path.read_bytes()
    header = _read_header(data)
    offsets, chunk_offsets = _chunk_offsets(data, header)
    chunks = [_read_chunk(data, o) for o in chunk_offsets]
    valid_chunks = [c for c in chunks if c["type"] == "0x0F59"]
    if not valid_chunks:
        raise ValueError(
            "unsupported (chunk walker pending): no 0x0F59 chunks discovered; "
            "run staged payload-layout deep-dive to recover clip names/tables"
        )

    strings = _strings_in(data)
    joint_names: list[str] = strings["joint_names"]
    skeleton_joints = joint_names[:N_JOINTS]
    if not skeleton_joints:
        # Honest empty skeleton: no reviewed joint table is decoded yet.
        skeleton_joints = []

    byte_offsets = sorted({0, *chunk_offsets})
    unknown_entries: list[dict[str, Any]] = []
    for c in valid_chunks:
        payload_start = c["payload_offset"]
        payload_end = c["payload_end"]
        sample = data[payload_start : min(payload_start + 32, payload_end)]
        unknown_entries.append(
            {
                "offset": payload_start,
                "size": payload_end - payload_start,
                "chunk_offset": c["offset"],
                "chunk_size": c["size"],
                "head_hex": sample.hex(),
                "reason": "0x0F59 payload: key/skeleton layout not decoded",
            }
        )
        if c.get("reason"):
            unknown_entries.append(
                {"offset": c["offset"], "size": c["size"], "reason": c["reason"]}
            )

    # Clip metadata that the chunk headers actually provide (count, durations,
    # byte ranges). No names/events/transitions are inferred from strings.
    clips = [
        {
            "index": i,
            "offset": c["offset"],
            "byte_size": c["size"],
            "duration_sec": c.get("duration_sec"),
            "frames": None,
        }
        for i, c in enumerate(valid_chunks)
    ]

    stems = [c["offset"] for c in valid_chunks]
    source = {
        "game": "bboy-ps2",
        "file": path.name,
        "byte_offset": stems[0],
        "chunk_type": "0x0F59",
        "hash": _sha256_of_path(path),
    }

    return {
        "id": f"ps2-{path.stem.lower()}",
        "name": path.stem,
        "source": source,
        "fps": None,
        "durationFrames": None,
        "skeleton": {"id": path.stem.upper(), "joints": skeleton_joints},
        "tracks": [],
        "clips": clips,
        "provenance": {
            "method": "decoded",
            "byteOffsets": byte_offsets,
            "notes": (
                "SET header + chunk headers + embedded strings decoded; "
                "0x0F59 payload key layout unsupported (chunk walker staged)"
            ),
            "joint_names_evidence": joint_names,
            "embedded_paths": strings["paths"],
            "moveset_refs": strings["moveset_refs"],
        },
        "unknown": unknown_entries,
    }


# ---------------------------------------------------------------------------
# Full animation decode: RenderWare PS2 compressed rotation keys + DFF skeleton
# ---------------------------------------------------------------------------
#
# Evidence (docs/re/bboy-ps2/subsystems/animation-motion.md):
#  - Chunk payload: header ``[f32 duration][u32 count=24][u32 w8]`` then
#    ``2*count`` 16-byte base entries (tag 0xff.., time 0, custom-float quat),
#    then 16-byte keyframe records until a terminator:
#    ``[u32 prevRelOffset][f32 time][4*u16 custom-float quat xyzw]``.
#    prevRelOffset points back to the previous record of the same track or to
#    a base entry (rel = 24 + 16*j); records continue past the u32 size field.
#  - Custom u16 float: sign bit 15, exponent 11-14, mantissa 0-10,
#    value = sign * (1 + mant/2048) * 2^(exp - 15).
#  - DFF clump (0x10) -> framelist (0x0E) -> frame struct (0x01) + HAnim
#    (0x11E) extensions carrying the 48 bone IDs; root HAnim lists the HAnim
#    order (triples boneId, index, flags); SET track j == HAnim node j.
#  - FK (row-vector): wp = pp + transpose(PR) * localPos; WR = R_local * PR.
#  - Rig mapping: rig = (game x, game z, game y) in mm (z up), constant offset.
#
# Translation keys ("pos keys" pools at chunk w8) are NOT decoded: replay is
# rotation-only and in place. Heels are approximated from the ankle/toe nodes
# (the game skeleton has no heel bone).

from .rig import BONES as RIG_BONES, JOINTS as RIG_JOINTS

RIG_BONE_PAIRS: tuple[tuple[str, str], ...] = tuple((a, c) for a, c in RIG_BONES)

# game node bone id -> rig joint name
GAME_TO_RIG: dict[str, int] = {
    "pelvis": 66,
    "spine": 44,
    "chest": 33,
    "neck": 22,
    "head": 11,
    "l_clavicle": 101,
    "l_shoulder": 102,
    "l_elbow": 103,
    "l_wrist": 104,
    "l_hand": 105,
    "r_clavicle": 201,
    "r_shoulder": 202,
    "r_elbow": 203,
    "r_wrist": 204,
    "r_hand": 205,
    "l_hip": 301,
    "l_knee": 302,
    "l_ankle": 303,
    "l_toe": 304,
    "r_hip": 401,
    "r_knee": 402,
    "r_ankle": 403,
    "r_toe": 404,
}
HEEL_ANCHORS = {"l_heel": "l_ankle", "r_heel": "r_ankle"}


def _c16(u: int) -> float:
    sign = -1.0 if (u & 0x8000) else 1.0
    exp = (u >> 11) & 0xF
    mant = u & 0x7FF
    return sign * (1.0 + mant / 2048.0) * (2.0 ** (exp - 15))


def _quat_words(a: int, b: int) -> list[float]:
    return [_c16(a & 0xFFFF), _c16((a >> 16) & 0xFFFF), _c16(b & 0xFFFF), _c16((b >> 16) & 0xFFFF)]


def _qnorm(q: list[float]) -> float:
    return sum(x * x for x in q) ** 0.5


def _qunit(q: list[float]) -> list[float]:
    n = _qnorm(q)
    return [x / n for x in q] if n > 1e-9 else [0.0, 0.0, 0.0, 1.0]


def _qslerp(a: list[float], b: list[float], t: float) -> list[float]:
    dot = sum(x * y for x, y in zip(a, b))
    if dot < 0.0:
        b = [-x for x in b]
        dot = -dot
    if dot > 0.9995:
        return _qunit([x + (y - x) * t for x, y in zip(a, b)])
    theta = math.acos(max(-1.0, min(1.0, dot)))
    s = math.sin(theta)
    w0 = math.sin((1.0 - t) * theta) / s
    w1 = math.sin(t * theta) / s
    return _qunit([w0 * x + w1 * y for x, y in zip(a, b)])


# Matrix convention matches _mat_to_quat (and the DFF frame / SET key quats):
# transposed standard R(q), so _q_to_mat(_mat_to_quat(M)) == M.
def _q_to_mat(q: list[float]) -> list[float]:
    x, y, z, w = q
    return [
        1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w),
        2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w),
        2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y),
    ]


def _mat_to_quat(m: list[float]) -> list[float]:
    a, b, c = m[0:3], m[3:6], m[6:9]
    tr = a[0] + b[1] + c[2]
    if tr > 0:
        s = math.sqrt(tr + 1.0) * 2
        w = 0.25 * s
        x = (b[2] - c[1]) / s
        y = (c[0] - a[2]) / s
        z = (a[1] - b[0]) / s
    elif a[0] > b[1] and a[0] > c[2]:
        s = math.sqrt(1.0 + a[0] - b[1] - c[2]) * 2
        w = (b[2] - c[1]) / s
        x = 0.25 * s
        y = (b[0] + a[1]) / s
        z = (c[0] + a[2]) / s
    elif b[1] > c[2]:
        s = math.sqrt(1.0 + b[1] - a[0] - c[2]) * 2
        w = (c[0] - a[2]) / s
        x = (b[0] + a[1]) / s
        y = 0.25 * s
        z = (c[1] + b[2]) / s
    else:
        s = math.sqrt(1.0 + c[2] - a[0] - b[1]) * 2
        w = (a[1] - b[0]) / s
        x = (c[0] + a[2]) / s
        y = (c[1] + b[2]) / s
        z = 0.25 * s
    return _qunit([x, y, z, w])


def _mat_mul(a: list[float], b: list[float]) -> list[float]:
    return [sum(a[r * 3 + k] * b[k * 3 + c] for k in range(3)) for r in range(3) for c in range(3)]


def _mat_vec(m: list[float], v: list[float]) -> list[float]:
    return [sum(m[r * 3 + j] * v[j] for j in range(3)) for r in range(3)]


def _mat_vec_t(m: list[float], v: list[float]) -> list[float]:
    # transpose(m) * v == v^T * m
    return [sum(v[j] * m[j * 3 + r] for j in range(3)) for r in range(3)]


def parse_dff_skeleton(char_path: Path) -> dict[str, Any]:
    """Parse the RenderWare clump frame list + HAnim bone IDs/order from a DFF."""
    data = Path(char_path).read_bytes()
    clump = -1
    for stamp in (b"\x65\x00\x02\x1c", b"\x65\x00\x04\x1c"):
        i = 0
        while True:
            i = data.find(stamp, i)
            if i < 0 or i < 8:
                break
            ctype, csize = struct.unpack_from("<2I", data, i - 8)
            if ctype == 0x10 and csize > 100 and i - 8 + 12 + csize <= len(data) + 12:
                clump = i - 8
                break
            i += 1
        if clump >= 0:
            break
    if clump < 0:
        raise ValueError(f"no RenderWare clump (0x10) in {char_path}")
    csize = struct.unpack_from("<I", data, clump + 4)[0]
    end = min(len(data), clump + 12 + csize)
    o = clump + 12
    framelist = None
    while o + 12 <= end:
        t, s, _v = struct.unpack_from("<3I", data, o)
        if t == 0x0E:
            framelist = (o, min(end, o + 12 + s))
            break
        o += 12 + s
    if framelist is None:
        raise ValueError(f"no frame list (0x0E) in clump of {char_path}")
    fl_off, fl_end = framelist
    # child of framelist: 0x01 frame struct, then 0x03 extension chunks
    o = fl_off + 12
    frames: list[dict[str, Any]] = []
    ext_start = None
    while o + 12 <= fl_end:
        t, s, _v = struct.unpack_from("<3I", data, o)
        if t == 0x01 and ext_start is None:
            p = o + 12
            cnt = struct.unpack_from("<I", data, p)[0]
            p += 4
            for _i in range(cnt):
                vals = struct.unpack_from("<12f", data, p)
                parent = struct.unpack_from("<i", data, p + 48)[0]
                frames.append({"R": list(vals[0:9]), "pos": list(vals[9:12]), "parent": parent})
                p += 56
            ext_start = o + 12 + s
            o = ext_start
            continue
        o += 12 + s
    if not frames or ext_start is None:
        raise ValueError(f"no frame struct in {char_path}")
    # frame extensions: each 0x03 wraps an 0x11E HAnim chunk (version, boneId, ...)
    ext_index = 0
    bone_by_frame: dict[int, int] = {}
    hanim_order: list[int] = []
    o = ext_start
    while o + 12 <= fl_end:
        t, s, _v = struct.unpack_from("<3I", data, o)
        if t == 0x03:
            p = o + 12
            e = min(fl_end, o + 12 + s)
            while p + 12 <= e:
                t2, s2, _v2 = struct.unpack_from("<3I", data, p)
                if t2 == 0x11E and s2 >= 12:
                    words = struct.unpack_from("<12I", data, p + 12)
                    # words[0]=version, words[1]=boneId, words[2]=numBones (root) or 0
                    bone_id = words[1]
                    bone_by_frame[ext_index] = bone_id
                    if words[2] >= 2 and len(hanim_order) == 0:
                        n_bones = words[2]
                        base = p + 12 + 20
                        if base + n_bones * 12 <= p + 12 + s2:
                            hanim_order = [struct.unpack_from("<I", data, base + 12 * k)[0] for k in range(n_bones)]
                p += 12 + s2
            ext_index += 1
        o += 12 + s
    if not hanim_order:
        hanim_order = [bone_by_frame[i] for i in sorted(bone_by_frame)]
    id_to_frame = {bone_by_frame[i]: i for i in bone_by_frame if i < len(frames)}
    # rest quats from frame rotation matrices
    for i, fr in enumerate(frames):
        fr["quat"] = _mat_to_quat(fr["R"])
        fr["bone_id"] = bone_by_frame.get(i)
    return {
        "frames": frames,
        "id_to_frame": id_to_frame,
        "hanim_order": hanim_order,
        "bone_by_frame": bone_by_frame,
    }


def decode_clip_chunk(data: bytes, chunk_off: int) -> dict[str, Any]:
    """Decode one 0x0F59 animation chunk into base pose + per-node rotation tracks."""
    ctype, size, _ver = struct.unpack_from("<3I", data, chunk_off)
    if ctype != CHUNK_TYPE:
        raise ValueError(f"chunk at {chunk_off} is 0x{ctype:04X}, not 0x0F59")
    duration, count, w8 = struct.unpack_from("<fII", data, chunk_off + 12)
    n_nodes = 2 * count
    base_rel0 = 24
    base_end = base_rel0 + 16 * n_nodes
    base_rels: dict[int, list[float]] = {}
    for j in range(n_nodes):
        _tag, _z, a, b = struct.unpack_from("<4I", data, chunk_off + base_rel0 + 16 * j)
        base_rels[base_rel0 + 16 * j] = _quat_words(a, b)
    rec_start = chunk_off + base_end
    o = rec_start
    max_time = max(float(duration) + 0.5, 10.0)
    raw_keys: list[tuple[int, int, float, list[float]]] = []  # (rel, prev, t, quat)
    while o + 16 <= len(data):
        rel = o - chunk_off
        prev, t, a, b = struct.unpack_from("<If2I", data, o)
        q = _quat_words(a, b)
        ok = (
            prev >= base_rel0
            and (prev - base_rel0) % 16 == 0
            and prev < rel
            and -1e-3 <= t <= max_time
            and abs(_qnorm(q) - 1.0) < 0.02
        )
        if not ok:
            break
        raw_keys.append((rel, prev, float(t), q))
        o += 16
    key_end = o
    # resolve each key to its base track by following prev links
    track_of_rel: dict[int, int] = {rel: (rel - base_rel0) // 16 for rel in base_rels}
    keys_by_track: dict[int, list[tuple[float, list[float]]]] = {}
    for rel, prev, t, q in raw_keys:
        tr = track_of_rel.get(prev)
        if tr is None:
            tr = -1
        track_of_rel[rel] = tr
        if tr >= 0:
            keys_by_track.setdefault(tr, []).append((t, q))
    tracks: list[list[tuple[float, list[float]]]] = []
    for j in range(n_nodes):
        keys = [(0.0, base_rels[base_rel0 + 16 * j])] + sorted(keys_by_track.get(j, []), key=lambda k: k[0])
        tracks.append(keys)
    return {
        "offset": chunk_off,
        "byte_size": size,
        "duration_sec": round(float(duration), 4),
        "duration": float(duration),
        "node_count": n_nodes,
        "w8": w8,
        "tracks": tracks,
        "keyframe_count": len(raw_keys),
        "keyframe_end": key_end,
        "unresolved_keys": sum(1 for v in track_of_rel.values() if v < 0),
    }


def _sample_track(keys: list[tuple[float, list[float]]], t: float) -> list[float]:
    if t <= keys[0][0]:
        return keys[0][1]
    if t >= keys[-1][0]:
        return keys[-1][1]
    lo = 0
    for i in range(len(keys) - 1):
        if keys[i][0] <= t <= keys[i + 1][0]:
            lo = i
            break
    else:
        return keys[-1][1]
    t0, q0 = keys[lo]
    t1, q1 = keys[lo + 1]
    span = t1 - t0
    if span <= 1e-9:
        return q1
    return _qslerp(q0, q1, (t - t0) / span)


def _fk_pose(
    frames: list[dict[str, Any]],
    id_to_frame: dict[int, int],
    hanim_order: list[int],
    node_quats: list[list[float]],
) -> tuple[list[list[float]], list[list[float]]]:
    """Forward kinematics for the DFF frames with per-HAnim-node local quats."""
    n = len(frames)
    local_q = [fr["quat"] for fr in frames]
    id_to_order = {bid: j for j, bid in enumerate(hanim_order)}
    for i, fr in enumerate(frames):
        bid = fr.get("bone_id")
        if bid is None or bid not in id_to_order:
            continue
        j = id_to_order[bid]
        if j < len(node_quats) and node_quats[j] is not None:
            local_q[i] = node_quats[j]
    world_p: list[list[float] | None] = [None] * n
    world_r: list[list[float] | None] = [None] * n

    def solve(i: int, depth: int = 0) -> tuple[list[float], list[float]]:
        if world_p[i] is not None and world_r[i] is not None:
            return world_p[i], world_r[i]  # type: ignore[return-value]
        fr = frames[i]
        r_local = _q_to_mat(local_q[i])
        parent = fr["parent"]
        if parent < 0 or parent >= n or parent == i or depth > 64:
            wp, wr = list(fr["pos"]), r_local
        else:
            pp, pr = solve(parent, depth + 1)
            off = _mat_vec_t(pr, fr["pos"])
            wp = [pp[k] + off[k] for k in range(3)]
            wr = _mat_mul(r_local, pr)
        world_p[i] = wp
        world_r[i] = wr
        return wp, wr

    for i in range(n):
        solve(i)
    return world_p, world_r  # type: ignore[return-value]


def _game_to_rig(p: list[float]) -> list[float]:
    # game: x side, y up, z forward (m) -> rig: x, y, z up (mm)
    return [round(p[0] * 1000.0, 2), round(p[2] * 1000.0, 2), round(p[1] * 1000.0, 2)]


def _conj_game_to_rig_quat(wr: list[float]) -> list[float]:
    # R_rig = P * R_game * P^T, P swaps axes 1 and 2; then convert to quat.
    m = [wr[0], wr[6], wr[3], wr[8], wr[4], wr[5], wr[7], wr[2], wr[1]]
    return [round(x, 5) for x in _mat_to_quat(m)]


def sample_clip_to_rig(
    raw: dict[str, Any],
    dff: dict[str, Any],
    fps: int = 30,
    max_duration: float | None = None,
) -> dict[str, Any]:
    """Sample decoded rotation tracks to rig joint positions (mm, z up) on a fps grid.

    The whole clip is sampled by default; pass ``max_duration`` to shorten it.
    """
    frames = dff["frames"]
    id_to_frame = dff["id_to_frame"]
    hanim_order = dff["hanim_order"]
    tracks = raw["tracks"]
    full = float(raw["duration"])
    duration = full if max_duration is None else min(full, float(max_duration))
    n_frames = max(2, round(duration * fps) + 1)
    if max_duration is not None and duration < full - 1e-6:
        n_frames = max(2, round(max_duration * fps) + 1)
    # rest pose FK (DFF frame rotations) for heel offsets and ground offset
    rest_p, rest_r = _fk_pose(frames, id_to_frame, hanim_order, [None] * len(hanim_order))  # type: ignore[list-item]
    ankle_frames = {name: id_to_frame.get(GAME_TO_RIG[anchor]) for name, anchor in HEEL_ANCHORS.items()}
    heel_local: dict[str, list[float]] = {}
    for name, af in ankle_frames.items():
        if af is None:
            continue
        # rest heel sits 100 mm below and 70 mm behind the ankle in game space
        off_world = [0.0, -0.10, -0.07]
        heel_local[name] = _mat_vec(rest_r[af], off_world)
    ground = min(p[1] for p in rest_p)
    # node -> frame mapping per rig joint
    node_frame: dict[str, int] = {}
    for joint, bid in GAME_TO_RIG.items():
        fi = id_to_frame.get(bid)
        if fi is not None:
            node_frame[joint] = fi
    times = []
    for f in range(n_frames):
        t = f / float(fps)
        times.append(min(t, duration if duration > 0 else t))
    poses: list[dict[str, list[float]]] = []
    rots: list[dict[str, list[float]]] = []
    for t in times:
        node_quats: list[list[float]] = []
        for j in range(len(hanim_order)):
            keys = tracks[j] if j < len(tracks) else []
            node_quats.append(_sample_track(keys, t) if keys else None)  # type: ignore[arg-type]
        wp, wr = _fk_pose(frames, id_to_frame, hanim_order, node_quats)
        pos: dict[str, list[float]] = {}
        rot: dict[str, list[float]] = {}
        for joint, fi in node_frame.items():
            gp = [wp[fi][0], wp[fi][1] - ground, wp[fi][2]]
            pos[joint] = _game_to_rig(gp)
            rot[joint] = _conj_game_to_rig_quat(wr[fi])
        for name, af in ankle_frames.items():
            anchor = HEEL_ANCHORS[name]
            if af is None or name not in heel_local or anchor not in pos:
                if anchor in pos:
                    pos[name] = pos[anchor]
                    rot[name] = rot[anchor]
                continue
            off = _mat_vec_t(wr[af], heel_local[name])
            gp = [wp[af][0] + off[0], wp[af][1] + off[1] - ground, wp[af][2] + off[2]]
            pos[name] = _game_to_rig(gp)
            rot[name] = rot[anchor]
        for joint in RIG_JOINTS:
            pos.setdefault(joint, [0.0, 0.0, 0.0])
            rot.setdefault(joint, [0.0, 0.0, 0.0, 1.0])
        # Rotation-only decode keeps the root at its bind height, so inverted
        # and floor clips float. Drop each frame onto the floor so its lowest
        # joint touches z=0 (pose-derived contact; root translation keys stay
        # undecoded).
        floor = min(p[2] for p in pos.values())
        if floor > 0:
            for p in pos.values():
                p[2] -= floor
        poses.append(pos)
        rots.append(rot)
    return {
        "fps": fps,
        "frames": n_frames,
        "times": times,
        "poses": poses,
        "rots": rots,
        "duration_sec": round(float(raw["duration"]), 4),
        "sampled_duration_sec": round(times[-1], 4) if times else 0.0,
        "truncated": max_duration is not None and full > duration + 1e-6,
        "ground_offset_m": round(ground, 5),
        "grounded": True,
    }


BOY_CATEGORIES = ("Diss", "TopRock", "Footwork", "PowerMove", "Freeze", "Other")
_HANDS = ("l_hand", "r_hand", "l_wrist", "r_wrist")


def classify_clip_pose(poses: list[dict[str, list[float]]]) -> str:
    """Name a clip's creator-category from its grounded pose.

    The .SET chunks carry no move names, so the category comes from the pose:
    standing still is a Diss, standing and stepping is TopRock, a held inverted
    or hand-supported pose is a Freeze, a rotating inverted or spinning floor
    pose is a PowerMove, and the remaining low hand/floor work is Footwork.
    """
    n = len(poses)
    if n == 0:
        return "Other"
    up = inv = hand = 0
    pelvis = 0.0
    for p in poses:
        if p["head"][2] > p["pelvis"][2] + 50:
            up += 1
        if p["head"][2] < p["pelvis"][2] - 40:
            inv += 1
        if min(p[j][2] for j in _HANDS) < 90:
            hand += 1
        pelvis += p["pelvis"][2]
    speeds: list[float] = []
    spin = 0.0
    for a, b in zip(poses, poses[1:]):
        speeds.append(sum(math.dist(a[j], b[j]) for j in RIG_JOINTS) / len(RIG_JOINTS))
        va = [a["r_shoulder"][k] - a["l_shoulder"][k] for k in range(3)]
        vb = [b["r_shoulder"][k] - b["l_shoulder"][k] for k in range(3)]
        na = math.sqrt(sum(x * x for x in va)) or 1.0
        nb = math.sqrt(sum(x * x for x in vb)) or 1.0
        c = max(-1.0, min(1.0, sum(va[k] * vb[k] for k in range(3)) / (na * nb)))
        spin += math.degrees(math.acos(c))
    ms = sum(speeds) / len(speeds) if speeds else 0.0
    still = sum(1 for s in speeds if s < 6) / len(speeds) if speeds else 1.0
    up /= n
    inv /= n
    hand /= n
    pelvis /= n
    if up >= 0.7 and hand < 0.2:
        return "Diss" if (still >= 0.5 or ms < 8) else "TopRock"
    if still >= 0.45 and (inv >= 0.2 or hand >= 0.25):
        return "Freeze"
    if still < 0.45 and (inv >= 0.3 or (up < 0.7 and pelvis < 500 and spin >= 180)):
        return "PowerMove"
    if pelvis < 750 or hand >= 0.2 or inv >= 0.1:
        return "Footwork"
    return "Other"


def _chunks_for_clips(data: bytes, header: dict[str, int]) -> list[dict[str, Any]]:
    _offsets, chunk_offsets = _chunk_offsets(data, header)
    chunks = [_read_chunk(data, o) for o in chunk_offsets]
    return [c for c in chunks if c["type"] == "0x0F59" and c.get("duration_sec") is not None and c.get("valid")]


def list_ps2_clips(set_path: Path, char_path: Path) -> list[dict[str, Any]]:
    """List decodable animation chunks in a .SET file (keyframes + duration only)."""
    set_path = Path(set_path)
    data = set_path.read_bytes()
    header = _read_header(data)
    chunks = _chunks_for_clips(data, header)
    out: list[dict[str, Any]] = []
    for i, c in enumerate(chunks):
        try:
            raw = decode_clip_chunk(data, c["offset"])
        except ValueError:
            continue
        if raw["keyframe_count"] <= 0 or raw["unresolved_keys"] > 0:
            continue
        out.append(
            {
                "index": len(out),
                "chunk_offset": c["offset"],
                "duration_sec": raw["duration_sec"],
                "node_count": raw["node_count"],
                "track_count": sum(1 for tr in raw["tracks"] if len(tr) > 1),
                "keyframe_count": raw["keyframe_count"],
                "keyframe_end": raw["keyframe_end"],
            }
        )
    return out


def decode_set_animation(
    set_path: Path,
    char_path: Path,
    clip_index: int = 0,
    fps: int = 30,
    max_duration: float | None = None,
) -> dict[str, Any]:
    """Decode one .SET animation chunk with a DFF skeleton into a full clip-1.

    Rotation-only replay: translation keys are not decoded, the root stays in
    place, and heels are approximated from ankle/toe. All of that is recorded in
    ``provenance``/``unknown``.
    """
    set_path = Path(set_path)
    char_path = Path(char_path)
    data = set_path.read_bytes()
    header = _read_header(data)
    chunks = _chunks_for_clips(data, header)
    if not chunks:
        raise ValueError(
            "unsupported (chunk walker pending): no 0x0F59 chunks discovered; "
            "run staged payload-layout deep-dive to recover clip names/tables"
        )
    clip_meta = list_ps2_clips(set_path, char_path)
    if not clip_meta:
        raise ValueError("no decodable animation clips (keyframes) in this .SET file")
    if clip_index < 0 or clip_index >= len(clip_meta):
        raise ValueError(f"clip index {clip_index} out of range (file has {len(clip_meta)} clips)")
    meta = clip_meta[clip_index]
    raw = decode_clip_chunk(data, meta["chunk_offset"])
    dff = parse_dff_skeleton(char_path)
    mapped = sum(1 for _j, bid in GAME_TO_RIG.items() if bid in dff["id_to_frame"])
    sampled = sample_clip_to_rig(raw, dff, fps=fps, max_duration=max_duration)
    tracks: list[dict[str, Any]] = []
    for ji, joint in enumerate(RIG_JOINTS):
        keys = []
        for f in range(sampled["frames"]):
            keys.append(
                {
                    "frame": f,
                    "pos": sampled["poses"][f][joint],
                    "rot": sampled["rots"][f][joint],
                }
            )
        tracks.append({"joint": joint, "keys": keys})
    strings = _strings_in(data)
    stem = set_path.stem.lower()
    char_stem = char_path.stem
    clip_id = f"bboy-{stem}-c{clip_index}"
    notes = (
        "rotation-only replay: RenderWare PS2 compressed quaternion tracks slerped at "
        f"{fps} fps + DFF FK; translation keys (pos-key pools at chunk w8) are not decoded, "
        "root stays in place; heels approximated from ankle/toe (no heel node in game); "
        f"{mapped}/{len(GAME_TO_RIG)} game nodes mapped to the 25-joint rig"
    )
    if sampled["truncated"]:
        notes += f"; truncated to {max_duration} s"
    unknown = [
        {
            "offset": raw["w8"],
            "reason": "translation keys (pos-key pool) not decoded; rotation-only replay",
        }
    ]
    return {
        "id": clip_id,
        "name": f"{set_path.stem} clip {clip_index}",
        "character": char_stem,
        "fps": fps,
        "frames": sampled["frames"],
        "durationFrames": sampled["frames"],
        "space": "3d",
        "license": "B-Boy (USA) PS2 game data — research replay only",
        "source": {
            "game": "bboy-ps2",
            "file": f"{set_path.name}#clip{clip_index}",
            "byte_offset": raw["offset"],
            "chunk_type": "0x0F59",
            "hash": _sha256_of_path(set_path),
            "note": f"{raw['node_count']} nodes · {raw['keyframe_count']} keyframes · "
            f"{raw['duration_sec']} s · skeleton {char_path.name}",
        },
        "skeleton": {
            "id": f"bboy-ps2-{char_stem.lower()}",
            "joints": list(RIG_JOINTS),
            "bones": [list(b) for b in RIG_BONE_PAIRS],
            "source_nodes": raw["node_count"],
            "hanim_order": dff["hanim_order"],
        },
        "tracks": tracks,
        "clips": [
            {k: v for k, v in c.items()}
            for c in clip_meta
        ],
        "provenance": {
            "method": "decoded",
            "byteOffsets": sorted({0, raw["offset"], raw["w8"], raw["keyframe_end"]}),
            "notes": notes,
            "source_nodes": raw["node_count"],
            "keyframe_count": raw["keyframe_count"],
            "keyframe_end": raw["keyframe_end"],
            "sampled_fps": fps,
            "ground_offset_m": sampled["ground_offset_m"],
            "truncated": sampled["truncated"],
            "game_to_rig": GAME_TO_RIG,
            "joint_names_evidence": strings["joint_names"],
            "embedded_paths": strings["paths"][:32],
            "moveset_refs": strings["moveset_refs"],
        },
        "unknown": unknown,
    }


def clip_to_motion1(clip: dict[str, Any]) -> dict[str, Any]:
    """Convert a decoded clip-1 (full per-frame tracks) into a motion-1 file."""
    joints = list(clip["skeleton"]["joints"])
    index = {j: i for i, j in enumerate(joints)}
    frames = int(clip.get("frames") or clip.get("durationFrames") or 0)
    keypoints: list[list[list[float]]] = [
        [[0.0, 0.0, 0.0] for _ in joints] for _ in range(frames)
    ]
    for tr in clip["tracks"]:
        ji = index.get(tr["joint"])
        if ji is None:
            continue
        for k in tr["keys"]:
            f = k["frame"]
            if 0 <= f < frames:
                keypoints[f][ji] = [round(float(x), 2) for x in k["pos"]]
    src = clip.get("source") or {}
    return {
        "schema": "motion-1",
        "id": clip.get("id"),
        "name": clip.get("name"),
        "fps": clip.get("fps", 30),
        "frames": frames,
        "source": src.get("game", "bboy-ps2"),
        "license": clip.get("license"),
        "space": "3d",
        "units": "mm",
        "joints": joints,
        "subject_height_mm": 1720.0,
        "keypoints": keypoints,
        "provenance": {
            "method": "decoded",
            "file": src.get("file"),
            "byte_offset": src.get("byte_offset"),
            "notes": (clip.get("provenance") or {}).get("notes"),
        },
    }


def clips_to_motion1(
    set_path: Path,
    char_path: Path,
    out_dir: Path,
    fps: int = 30,
    max_clips: int | None = None,
    manifest: Path | None = None,
) -> list[str]:
    """Decode every animation clip in a .SET file into motion-1 JSON files.

    When ``manifest`` is given, its JSON list of file names is merged with the
    newly written files (deduplicated, existing order kept).
    """
    set_path = Path(set_path)
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    metas = list_ps2_clips(set_path, char_path)
    if max_clips is not None:
        metas = metas[:max_clips]
    written: list[str] = []
    for meta in metas:
        clip = decode_set_animation(set_path, char_path, clip_index=meta["index"], fps=fps)
        m1 = clip_to_motion1(clip)
        name = f"{set_path.stem.lower()}-c{meta['index']}.json"
        (out_dir / name).write_text(json.dumps(m1, separators=(",", ":")))
        written.append(name)
    if manifest is not None:
        existing: list[str] = []
        if manifest.exists():
            try:
                cur = json.loads(manifest.read_text())
                if isinstance(cur, list):
                    existing = [str(x) for x in cur if isinstance(x, str)]
            except (ValueError, OSError):
                existing = []
        merged = list(dict.fromkeys([*existing, *written]))
        manifest.write_text(json.dumps(merged, indent=2))
    return written


BUNDLE_MAGIC = b"BFBB"
BUNDLE_VERSION = 1
BUNDLE_HEADER = 16  # magic + u32 version + u32 joints + u32 frames
# Movesets without a same-named DFF reuse the closest character skeleton.
_CHAR_ALIASES = {
    "KAZHIRO": "KAZUHIRO",
    "PHYSICX": "PHYSIX",
    "OPPA": "BENNY",
    "ENDTHRO": "BENNY",
    "LEGS": "BENNY",
    "MG2": "BENNY",
}


def match_dff(set_path: Path, chars_dir: Path) -> Path:
    """Pick the character .DFF skeleton for a .SET moveset file."""
    chars = {p.stem.upper(): p for p in Path(chars_dir).rglob("*.DFF")}
    if not chars:
        raise ValueError(f"no .DFF skeletons in {chars_dir}")
    key = Path(set_path).stem.upper()
    base = key[:-1] if len(key) > 3 and key[-1] in "AB" else key
    for cand in (key, base):
        alias = _CHAR_ALIASES.get(cand, cand)
        if alias in chars:
            return chars[alias]
    for name, p in chars.items():
        if name.startswith(base) or base.startswith(name):
            return p
    return chars.get("BENNY") or next(iter(chars.values()))


def _pack_clip_frames(sampled: dict[str, Any], joints: list[str]) -> bytes:
    """Whole millimetres, int16 little-endian: frame → joint → x,y,z."""
    vals: list[int] = []
    for pose in sampled["poses"]:
        for j in joints:
            p = pose[j]
            vals.append(max(-32767, min(32767, int(round(p[0])))))
            vals.append(max(-32767, min(32767, int(round(p[1])))))
            vals.append(max(-32767, min(32767, int(round(p[2])))))
    return struct.pack(f"<{len(vals)}h", *vals)


_MOVEBOOK_MOVE_RE = re.compile(
    r'<Move\s+id="([^"]+)"\s+locked="([^"]+)"\s+level="([^"]+)"\s+levelstep="([^"]+)"', re.I
)
_MOVEBOOK_SECTION = {
    "toprock": "TopRock",
    "footwork": "Footwork",
    "power": "PowerMove",
    "freeze": "Freeze",
    "disses": "Diss",
    "special entries": "Entrance",
    "special entrances": "Entrance",
    "finishing moves": "Finishing",
}
_MOVEBOOK_ORDER = ("TopRock", "Footwork", "PowerMove", "Freeze", "Diss", "Entrance", "Finishing")
_CHAR_MOVE_RE = re.compile(r'<Move\b[^>]*?\bmoveid="([^"]+)"[^>]*?>', re.I)
_SLOT_RE = re.compile(r'\bslot="([^"]+)"', re.I)


def _move_label(mid: str) -> str:
    rest = mid[len("anim_"):] if mid.lower().startswith("anim_") else mid
    return rest.replace("_", " ").upper()


def _accent_category(mid: str) -> str:
    """Category of an accent move from its id prefix/tokens (creators' grouping)."""
    low = mid.lower()[5:] if mid.lower().startswith("anim_") else mid.lower()
    if low.startswith(("toprock", "wop_")):
        return "TopRock"
    if low.startswith(("fw_", "fr_")) or any(
        k in low for k in ("6step", "cc_", "_cc", "web", "pretzel", "kneespin", "zulu", "heli", "blove", "bellyroll", "hooks", "sidekicks")
    ):
        return "Footwork"
    if low.startswith("f_") or any(
        k in low for k in ("hollback", "freeze", "hstand", "airbaby", "baby", "chair", "shoulder", "invert", "handhop", "sidebaby", "efreeze")
    ):
        return "Freeze"
    return "PowerMove"


def _moves_section(text: str) -> str | None:
    m = re.search(r"<Moves\b[^>]*>", text)
    if not m:
        return None
    end = re.search(r"</Moves>", text[m.end():], re.I)
    return text[m.end():m.end() + end.start()] if end else None


def parse_movebook(global_dff: Path, chars_dir: Path | None = None) -> dict[str, Any]:
    """Read the creators' movebook: GLOBAL.DFF <Moves> XML plus character move sheets.

    Categories come from the XML comment sections shipped with the game; input
    slots and per-character availability come from each character .DFF <Moves>
    list. The .SET clip chunks carry no move ids, so this never claims a clip
    is a named move.
    """
    text = Path(global_dff).read_bytes().decode("latin-1")
    seg = _moves_section(text) or ""
    parts = re.split(r"<!--(.*?)-->", seg, flags=re.S)
    section: str | None = None
    moves: dict[str, dict[str, Any]] = {}
    for k, part in enumerate(parts):
        if k % 2 == 1:
            section = part.strip().split("\n")[0].strip().lower()
            continue
        for m in _MOVEBOOK_MOVE_RE.finditer(part):
            mid, locked, level, step = m.groups()
            key = mid.lower()
            if key in moves:
                continue
            sec = section or ""
            if sec == "accents":
                cat = _accent_category(mid)
            else:
                cat = _MOVEBOOK_SECTION.get(sec, "Other")
            moves[key] = {
                "id": mid,
                "label": _move_label(mid),
                "category": cat,
                "accent": sec == "accents",
                "locked": locked.lower() == "true",
                "level": int(level),
                "levelstep": int(step),
                "chars": [],
                "slots": [],
            }
    if chars_dir is not None:
        for p in sorted(Path(chars_dir).rglob("*.DFF")):
            char_text = p.read_bytes().decode("latin-1")
            cseg = _moves_section(char_text)
            if not cseg:
                continue
            active = re.sub(r"<!--.*?-->", "", cseg, flags=re.S)
            stem = p.stem.upper()
            for m in _CHAR_MOVE_RE.finditer(active):
                mv = moves.get(m.group(1).lower())
                if mv is None:
                    continue
                if stem not in mv["chars"]:
                    mv["chars"].append(stem)
                slot = _SLOT_RE.search(m.group(0))
                if slot and slot.group(1) not in mv["slots"]:
                    mv["slots"].append(slot.group(1))
    categories: dict[str, list[str]] = {c: [] for c in _MOVEBOOK_ORDER}
    for mv in moves.values():
        categories.setdefault(mv["category"], []).append(mv["id"])
    return {
        "format": "bboy-movebook",
        "version": 1,
        "source": "GLOBAL.DFF <Moves> XML (category = XML comment section) + CHARS/*.DFF <Moves> moveid/slot lists",
        "license": "B-Boy (USA) PS2 game data — research replay only",
        "note": "Creator category names for the game's moves. MOVESETS/*.SET clip chunks carry no move ids, so manifest.json clip categories are pose-derived (category_basis: pose), not names from this list.",
        "categories": categories,
        "moves": list(moves.values()),
    }


def extract_library(
    movesets_dir: Path,
    chars_dir: Path,
    out_dir: Path,
    fps: int = 30,
    only: list[str] | None = None,
    max_clips: int | None = None,
) -> dict[str, Any]:
    """Extract every animation clip in a MOVESETS folder into compact bundles.

    Writes one binary per .SET (int16 mm frames, header 16 B) and a single
    manifest.json with the clip table (start frame, length, duration). Full
    clip duration is kept; the decode stays rotation-only (no root motion).
    """
    movesets_dir = Path(movesets_dir)
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    only_upper = {s.upper() for s in only} if only else None
    sets = sorted(p for p in movesets_dir.glob("*.SET") if not only_upper or p.stem.upper() in only_upper)
    if not sets:
        raise ValueError(f"no .SET files in {movesets_dir}")
    chars: list[dict[str, Any]] = []
    total_clips = 0
    for set_path in sets:
        dff_path = match_dff(set_path, chars_dir)
        dff = parse_dff_skeleton(dff_path)
        data = set_path.read_bytes()
        header = _read_header(data)
        chunks = _chunks_for_clips(data, header)
        stem = set_path.stem.lower()
        clips: list[dict[str, Any]] = []
        buf = bytearray()
        total_frames = 0
        idx = 0
        for c in chunks:
            if max_clips is not None and idx >= max_clips:
                break
            try:
                raw = decode_clip_chunk(data, c["offset"])
            except ValueError:
                continue
            if raw["keyframe_count"] <= 0 or raw["unresolved_keys"] > 0:
                continue
            sampled = sample_clip_to_rig(raw, dff, fps=fps)
            buf += _pack_clip_frames(sampled, list(RIG_JOINTS))
            frames = sampled["frames"]
            # Creator category names from the movebook, assigned from the pose
            # alone: the .SET chunks carry no move names, so no name is invented.
            category = classify_clip_pose(sampled["poses"])
            clips.append(
                {
                    "id": f"bboy-{stem}-c{idx}",
                    "name": f"{set_path.stem} clip {idx}",
                    "index": idx,
                    "frames": frames,
                    "start": total_frames,
                    "duration": round(float(raw["duration"]), 4),
                    "category": category,
                    "powermove": category == "PowerMove",
                }
            )
            total_frames += frames
            idx += 1
        bin_name = f"{stem}.bin"
        (out_dir / bin_name).write_bytes(
            BUNDLE_MAGIC + struct.pack("<III", BUNDLE_VERSION, N_JOINTS, total_frames) + bytes(buf)
        )
        chars.append(
            {
                "char": set_path.stem,
                "file": bin_name,
                "set": set_path.name,
                "skeleton": dff_path.name,
                "clips": clips,
            }
        )
        total_clips += len(clips)
    manifest = {
        "format": "bboy-motion-bin",
        "version": BUNDLE_VERSION,
        "fps": fps,
        "joints": list(RIG_JOINTS),
        "units": "mm",
        "license": "B-Boy (USA) PS2 game data — research replay only",
        "categories": list(BOY_CATEGORIES),
        "category_basis": "pose",
        "chars": chars,
    }
    (out_dir / "manifest.json").write_text(json.dumps(manifest, separators=(",", ":")))
    return {"chars": len(chars), "clips": total_clips, "out": str(out_dir)}


if __name__ == "__main__":
    import sys

    if len(sys.argv) < 3:
        print("Usage: python -m bf.ps2set <command> <file.set> [--out <path>]", file=sys.stderr)
        sys.exit(1)

    command = sys.argv[1]
    path = Path(sys.argv[2])

    if command == "inspect":
        print(json.dumps(inspect_set(path), indent=2))
    elif command == "decode":
        char = Path(sys.argv[sys.argv.index("--char") + 1]) if "--char" in sys.argv else None
        result = decode_set_animation(path, char) if char else decode_set(path)
        out_path = Path(sys.argv[sys.argv.index("--out") + 1]) if "--out" in sys.argv else path.with_suffix(".clip1.json")
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(result, indent=2))
        print(f"wrote clip-1 to {out_path}")
    else:
        print(f"Unknown command: {command}", file=sys.stderr)
        sys.exit(1)

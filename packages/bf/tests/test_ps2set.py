"""pytest coverage for the bf PS2 .SET decoder.

Validates that the decoder refuses invalid files with named reasons and
emits partial clip-1 output with byteOffsets + provenance + unknown entries.
"""

from pathlib import Path
import hashlib
import json
import struct
import tempfile

import pytest

from bf.ps2set import BOY_CATEGORIES, RIG_JOINTS, classify_clip_pose, decode_set, inspect_set, parse_movebook


def _make_set_file(n: int, chunks: list | None = None) -> Path:
    """Create a temporary .SET file with n offsets and optional chunks.

    Returns the path of the created file.
    """
    magic = b"SET\x00"
    word24 = 24
    word_4n24 = 4 * n + 24
    zero1 = 0
    zero2 = 0
    word_12n24 = 12 * n + 24
    meta_off = 32  # point to first chunk at byte 32

    data = bytearray()
    data += magic  # bytes 0-3
    data += struct.pack("<I", n)  # bytes 4-7: n
    data += struct.pack("<I", word24)  # bytes 8-11: 24
    data += struct.pack("<I", word_4n24)  # bytes 12-15: 4n+24
    data += struct.pack("<I", zero1)  # bytes 16-19: 0
    data += struct.pack("<I", zero2)  # bytes 20-23: 0
    data += struct.pack("<I", word_12n24)  # bytes 24-27: 12n+24
    data += struct.pack("<I", meta_off)  # bytes 28-31: metaOff

    # Offset table at byte 32: n u32 entries
    for i in range(n):
        data += struct.pack("<I", 36 + i * 12)  # offset value

    # Add chunks at the specified offsets
    if chunks:
        for chunk_offset, chunk_size, chunk_type, chunk_version, chunk_payload in chunks:
            if isinstance(chunk_type, str):
                chunk_type = chunk_type.encode()
            data.seek(chunk_offset)
            data.extend(chunk_type)  # type (4 bytes)
            data.extend(struct.pack("<I", chunk_size))  # size (4 bytes)
            data.extend(struct.pack("<I", chunk_version))  # version (4 bytes)
            data.extend(chunk_payload)  # payload

    tmp = Path(tempfile.mktemp(suffix=".set"))
    with open(tmp, "wb") as f:
        f.write(data)
    return tmp


def test_inspect_minimal_set():
    """Inspect a minimal .SET file (n=0) and verify header fields."""
    path = _make_set_file(0)
    try:
        result = inspect_set(path)
        assert result["magic"] == "53455400"
        assert result["n"] == 0
        assert result["offset_table"] == []
    finally:
        path.unlink(missing_ok=True)


def test_decode_minimal_set_refuses():
    """Decode a minimal .SET file (no 0x0F59 chunks) refuses with named reason."""
    path = _make_set_file(0)
    try:
        with pytest.raises(ValueError) as exc:
            decode_set(path)
        assert "unsupported (chunk walker pending)" in str(exc.value)
    finally:
        path.unlink(missing_ok=True)


def test_decode_set_with_offsets_refuses():
    """Test .SET decode with n=1 offset beyond file refuses with a named reason."""
    path = _make_set_file(1)
    try:
        with pytest.raises(ValueError) as exc:
            decode_set(path)
        assert "out of range" in str(exc.value).lower()
    finally:
        path.unlink(missing_ok=True)


def test_decode_walks_chunks_and_extracts_evidence():
    """A valid synthetic .SET decodes to partial clip-1 with chunk metadata."""
    payload = struct.pack("<fII", 2.0, 24, 1562) + b"\x00" * 8 + b"st_r1_rightfoot\x00C:\\fsg_game_05\\bennyB.set\x00"
    data = bytearray(b"SET\x00")
    data += struct.pack("<7I", 1, 24, 28, 0, 0, 36, 0)
    data += struct.pack("<I", 48)
    data += b"\x00" * 12
    data += struct.pack("<3I", 0x0F59, len(payload), 0)
    data += payload
    path = Path(tempfile.mktemp(suffix=".set"))
    path.write_bytes(bytes(data))
    try:
        clip = decode_set(path)
        assert clip["source"]["game"] == "bboy-ps2"
        assert clip["source"]["chunk_type"] == "0x0F59"
        assert len(clip["source"]["hash"]) == 64
        assert clip["skeleton"]["joints"] == ["st_r1_rightfoot"]
        assert clip["tracks"] == []
        assert clip["clips"][0]["duration_sec"] == 2.0
        assert clip["provenance"]["method"] == "decoded"
        assert 48 in clip["provenance"]["byteOffsets"]
        assert clip["unknown"] and clip["unknown"][0]["offset"] == 60
    finally:
        path.unlink(missing_ok=True)


def test_decode_refuses_bad_magic():
    path = Path(tempfile.mktemp(suffix=".set"))
    path.write_bytes(b"NOPE" + b"\x00" * 32)
    try:
        with pytest.raises(ValueError) as exc:
            decode_set(path)
        assert "bad magic" in str(exc.value)
    finally:
        path.unlink(missing_ok=True)


def test_sha256_computed_directly():
    """Verify sha256 can be computed from a .SET file directly."""
    path = _make_set_file(0)
    try:
        # Read the file and compute sha256 directly
        data = path.read_bytes()
        h = hashlib.sha256(data).hexdigest()
        assert len(h) == 64
        # Also verify the decoder's internal _sha256_of_path works on the file
        from bf.ps2set import _sha256_of_path as _internal_sha256
        internal_hash = _internal_sha256(path)
        assert internal_hash == h
    finally:
        path.unlink(missing_ok=True)


def test_custom_float_and_matrix_quat_roundtrip():
    from bf.ps2set import _c16, _mat_to_quat, _q_to_mat

    assert abs(_c16(0x8000)) < 1e-4  # sign bit only -> ~ -2^-15
    assert abs(_c16(0x7800) - 1.0) < 1e-6  # exp 15, mant 0 -> 1.0
    m = [0.0, 1.0, 0.0, -1.0, 0.0, 0.0, 0.0, 0.0, 1.0]  # 90 deg about z
    q = _mat_to_quat(m)
    m2 = _q_to_mat(q)
    assert max(abs(a - b) for a, b in zip(m, m2)) < 1e-6
    assert abs(sum(x * x for x in q) - 1.0) < 1e-6


ISO_CHAR = Path("/Volumes/Untitled/CHARS/A_TO_M/BENNY.DFF")
ISO_SET = Path("/Volumes/Untitled/MOVESETS/OPPA.SET")


@pytest.mark.skipif(not (ISO_CHAR.exists() and ISO_SET.exists()), reason="ISO not mounted")
def test_parse_dff_skeleton_rest_pose():
    from bf.ps2set import GAME_TO_RIG, _fk_pose, parse_dff_skeleton

    dff = parse_dff_skeleton(ISO_CHAR)
    assert len(dff["frames"]) == 49
    assert len(dff["hanim_order"]) == 48
    rest_p, _rest_r = _fk_pose(
        dff["frames"], dff["id_to_frame"], dff["hanim_order"], [None] * 48
    )
    head = rest_p[dff["id_to_frame"][GAME_TO_RIG["head"]]]
    ankle = rest_p[dff["id_to_frame"][GAME_TO_RIG["l_ankle"]]]
    # T-pose: head at ~1.72 m, ankle near the ground, left leg on +x
    assert 1.6 < head[1] < 1.8
    assert 0.05 < ankle[1] < 0.25
    assert ankle[0] > 0.2


@pytest.mark.skipif(not (ISO_CHAR.exists() and ISO_SET.exists()), reason="ISO not mounted")
@pytest.mark.skipif(
    not Path("/Volumes/Untitled/CHARS/A_TO_M/BENNY.DFF").exists(),
    reason="ISO char missing",
)
def test_decode_set_animation_produces_full_clip():
    from bf.ps2set import RIG_JOINTS, clip_to_motion1, decode_set_animation, list_ps2_clips

    metas = list_ps2_clips(ISO_SET, ISO_CHAR)
    assert len(metas) >= 1
    clip = decode_set_animation(ISO_SET, ISO_CHAR, clip_index=0, fps=30)
    assert clip["id"] == "bboy-oppa-c0"
    assert clip["source"]["game"] == "bboy-ps2"
    assert clip["provenance"]["method"] == "decoded"
    assert "rotation-only" in clip["provenance"]["notes"]
    assert clip["skeleton"]["joints"] == list(RIG_JOINTS)
    assert len(clip["tracks"]) == 25
    frames = clip["frames"]
    assert frames == 96
    for tr in clip["tracks"]:
        assert [k["frame"] for k in tr["keys"]] == list(range(frames))
        for k in tr["keys"]:
            assert len(k["pos"]) == 3
            assert abs(sum(x * x for x in k["rot"]) - 1.0) < 0.05
    # feet stay near the deck and the head is up around stature height
    heel = next(t for t in clip["tracks"] if t["joint"] == "l_heel")
    head = next(t for t in clip["tracks"] if t["joint"] == "head")
    assert min(k["pos"][2] for k in heel["keys"]) > -150
    assert max(k["pos"][2] for k in head["keys"]) > 1500
    m1 = clip_to_motion1(clip)
    assert m1["schema"] == "motion-1"
    assert len(m1["keypoints"]) == frames
    assert len(m1["keypoints"][0]) == 25


@pytest.mark.skipif(not Path("/Volumes/Untitled/CHARS").exists(), reason="ISO not mounted")
def test_extract_library_bundle(tmp_path):
    from bf.ps2set import BUNDLE_MAGIC, extract_library

    res = extract_library(
        ISO_SET.parent, Path("/Volumes/Untitled/CHARS"), tmp_path,
        fps=30, only=["BENNYA"], max_clips=1,
    )
    assert res["clips"] == 1
    manifest = json.loads((tmp_path / "manifest.json").read_text())
    assert manifest["format"] == "bboy-motion-bin"
    assert manifest["joints"][0] == "pelvis" and len(manifest["joints"]) == 25
    char = manifest["chars"][0]
    assert char["char"] == "BENNYA" and char["skeleton"] == "BENNY.DFF"
    clip = char["clips"][0]
    assert clip["id"] == "bboy-bennya-c0" and clip["start"] == 0
    buf = (tmp_path / char["file"]).read_bytes()
    assert buf[:4] == BUNDLE_MAGIC
    version, joints, frames = struct.unpack_from("<III", buf, 4)
    assert version == 1 and joints == 25 and frames == clip["frames"] == 61
    assert len(buf) == 16 + frames * 25 * 3 * 2
    # millimetres at int16: the head sits around stature height
    head_j = manifest["joints"].index("head")
    off = 16 + (head_j * 3 + 2) * 2
    z = struct.unpack_from("<h", buf, off)[0]
    assert 1200 < z < 2200
    assert clip["category"] in BOY_CATEGORIES
    assert clip["powermove"] is (clip["category"] == "PowerMove")
    assert manifest["category_basis"] == "pose"
    # The skeleton is complete: every frame has all 25 joints with a real point.
    vals = struct.unpack_from(f"<{frames * 25 * 3}h", buf, 16)
    assert all(any(vals[i:i + 3]) for i in range(0, len(vals), 3))
    # Grounded: each frame's lowest joint rests on z=0 (mm).
    for f in range(frames):
        assert min(vals[(f * 25 + j) * 3 + 2] for j in range(25)) == 0


def _test_pose(*, head: float, pelvis: float, hand: float, dx: float = 0.0) -> dict:
    p = {j: [dx, 0.0, 900.0] for j in RIG_JOINTS}
    p["pelvis"] = [dx, 0.0, pelvis]
    p["head"] = [dx, 0.0, head]
    p["l_hand"] = [dx - 100, 0.0, hand]
    p["r_hand"] = [dx + 100, 0.0, hand]
    p["l_wrist"] = [dx - 80, 0.0, hand + 20]
    p["r_wrist"] = [dx + 80, 0.0, hand + 20]
    p["l_shoulder"] = [dx - 150, 0.0, pelvis + 250]
    p["r_shoulder"] = [dx + 150, 0.0, pelvis + 250]
    return p


def test_classify_clip_pose_uses_creator_categories():
    still = [_test_pose(head=1500, pelvis=1000, hand=900)] * 8
    moving = [_test_pose(head=1500, pelvis=1000, hand=900, dx=40.0 * i) for i in range(8)]
    assert classify_clip_pose(still) == "Diss"
    assert classify_clip_pose(moving) == "TopRock"
    assert classify_clip_pose([_test_pose(head=400, pelvis=1000, hand=1100)] * 8) == "Freeze"
    assert classify_clip_pose(
        [_test_pose(head=400 + 5.0 * i, pelvis=1000, hand=1100, dx=40.0 * i) for i in range(8)]
    ) == "PowerMove"
    assert classify_clip_pose(
        [_test_pose(head=1200, pelvis=500, hand=20, dx=40.0 * i) for i in range(8)]
    ) == "Footwork"


@pytest.mark.skipif(not Path("/Volumes/Untitled/GLOBAL/GLOBAL.DFF").exists(), reason="ISO not mounted")
def test_parse_movebook_reads_game_categories_and_slots():
    book = parse_movebook(Path("/Volumes/Untitled/GLOBAL/GLOBAL.DFF"), Path("/Volumes/Untitled/CHARS"))
    assert book["format"] == "bboy-movebook"
    assert len(book["moves"]) == 111
    assert set(book["categories"]) == {"TopRock", "Footwork", "PowerMove", "Freeze", "Diss", "Entrance", "Finishing"}
    flare = next(m for m in book["moves"] if m["id"] == "anim_PM_FLARE")
    assert flare["category"] == "PowerMove" and flare["slots"] == ["UU_C"]
    assert "BUDDY" in flare["chars"] and "BRONX" not in flare["chars"]
    assert all(m["category"] for m in book["moves"])
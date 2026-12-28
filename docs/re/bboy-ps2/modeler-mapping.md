# B-Boy RE -> /modeler mapping

Purpose: translate observed B-Boy evidence into a minimal, buildable `/modeler` contract.

## Evidence basis (confirmed)

- Move events exist as named states: `MoveQueued`, `MoveEntered`, `MoveCompleted`, `MoveLooped`, `MoveExecuted` (`SLUS_217.61` strings).
- Graph/list/diamond movebook UIs exist: `CGraphMoveList`, `CMoveListMenu`, `CMoveBookDiamondMenu` (`SLUS_217.61`).
- Transitions are a first-class concept: `STR_NEW_TRANSITIONS_AVAILABLE` (`TEXT_PS2`/exe strings).
- Per-character moveset containers exist: `MOVESETS/*A.SET` + `*B.SET`, magic `SET\0` (ISO + xxd).
- Beat marker concept exists: `STR_CHEAT_MISC_NOBEATMARKERS` (exe string).

## Clip schema (minimal, proposed for next spec)

```json
{
  "id": "string",
  "name": "string",
  "source": { "game": "bboy-ps2", "file": "MOVESETS/BENNYB.SET", "ref": "offset/index TBD" },
  "character": "BENNY",
  "category": "toprock|footwork|freeze|power|uprock|transition|unknown",
  "fps": 60,
  "durationFrames": 0,
  "skeleton": { "id": "string", "joints": ["..."] },
  "tracks": [{ "joint": "Hips", "keys": [{ "t": 0, "pos": [0,0,0], "rot": [0,0,0,1] }] }],
  "events": [{ "t": 0, "type": "queued|entered|completed|looped|executed|marker" }],
  "transitions": [{ "to": "clipId", "window": { "start": 0, "end": 0 }, "condition": "string" }],
  "markers": [{ "t": 0, "label": "beat" }]
}
```

Rules:
- Unknown fields stay explicit (`unknown`/null), never guessed.
- Every imported field carries provenance (`source.file/ref`).
- Time base is frames + fps (no float-only seconds).

## Editor controls (first slice)

- Scrub timeline (frame-accurate).
- Play/pause/loop.
- Set/delete keyframe at current time for selected joint.
- Pose snapshot (copy current pose as keyframe).
- Transition edge list (view-only first; edit later).

## Import / validation constraints

- Reject clips with missing skeleton/joint map.
- Reject transitions pointing to unknown clip IDs.
- Validate event ordering (`queued <= entered <= completed`, loop optional).
- Validate window bounds inside clip duration.
- Preserve source provenance and hash of imported file.

## Not now (after contract exists)

- Full movebook graph editor UI.
- Physics/active-ragdoll constraints.
- Automatic retargeting from B-Boy -> BREAKFLOOR without reviewed bone map.

## 2026-12-28 — reverse-thinking clip contract update

New `.SET` evidence adds two concrete requirements to the proposed clip schema:

- **Reverse-fidelity replay**: importing a finished clip (B-Boy `.SET` chunk when decodable, BVH/mocap, BRACE/AIST++ motion) loads it as keyframes and replays it through the modeler stage; fidelity is a measured report (per-frame joint error in mm and % stature, bone-length deviation, timing/frame mapping, contact agreement) against the source, never a "loaded" boolean.
- **Chunk provenance**: every clip keeps `source.file`, `source.byte_offset`, `source.chunk_type` (`0x0F59` for `.SET` payloads), `source.hash`, and a reviewed joint-map status (`st_r1_*` table not yet mapped to the 25-joint rig). `.SET` stays `decode: unsupported (chunk walker pending)` until the staged decoder exists — no partial fake clips.
- **Events/transitions**: keep `queued/entered/completed/looped/executed` with frame windows; `idle`, `ben_wo_15_to_cc_var01`, `to_headstand_var02` are known name examples for the graph layer.
- **First slice widgets**: Stage, Timeline (with beat map), Keys, and one consolidated Transport/Pose control strip only; no hidden `reference/generator/structure` panels or duplicated Add/Copy/Paste key buttons.

# 00 - Foundation

## Goal

Reproducible local RE workspace for B-Boy (PS2) with evidence-first notes.

## Source identity (confirmed)

- Zip: `assets/B-BOY2/B-Boy (USA) (EnFrDeEsIt).zip` (1242335269 bytes)
- SHA256: `033732360e5c1f8e556f97f13768bd072a1133e20cc6cdc4fb854590ac45b41a`
- ISO inside zip: `B-Boy (USA) (En,Fr,De,Es,It).iso` (3155427328 bytes)
- Boot: `SYSTEM.CNF` -> `cdrom0:\SLUS_217.61;1`, `VER=1.00`, `VMODE=NTSC`
- Main exe: `SLUS_217.61` (3657712 bytes)

## Local workspace

- Extract dir (gitignored): `assets/B-BOY2/extracted/`
- ISO mounted via macOS `hdiutil` for inventory.
- Docs/evidence only in git: `docs/re/bboy-ps2/`

## Toolchain used (this pass)

- `shasum`, `unzip`, `hdiutil`, `strings`, `xxd`, `python3`, `rg`
- No PS2-specialized tools found locally: `7z/7zz`, `isoinfo`, `bchunk`, `binwalk` absent.
- REA MCP: attempted. `open_binary` recognized `SLUS_217.61` as MIPS ELF (sha256 `0a695a863a1ec59aa75616aa7ac4ccdadf85950bb53a4b024b49daf83709479d`), but `binary_overview` returned `capability_unavailable` (Ghidra: MIPS variant profile unsupported; Hopper/IDA not available for this target). Fallback: strings/xxd/hdiutil.

## Container / format map (first pass)

| Path | Observed | Role (hypothesis unless noted) |
|---|---|---|
| `SYSTEM.CNF` | text boot config | boot target confirmed |
| `SLUS_217.61` | ELF-like PS2 executable (3.6MB) | main game executable confirmed |
| `MODULES/*.IRX`, `PAD2`, `METRICS`, `DEBUG/RELEASE` | IOP modules/config | runtime/system modules confirmed |
| `MOVESETS/*A.SET`, `*B.SET` | 30 files, magic `SET\0` | animation/motion data (strong hypothesis) |
| `CHARS/A_TO_M/*.DFF`, `CHARS/N_TO_Z/*.DFF` | 45 DFF files | character models |
| `BBOYS/AUTOEXP` | small dir/file | bboy config/data (unknown) |
| `LOGIC/*.DFF` | BATTLE/PRACTICE/TUTORIAL/CUTSCENE | mode logic assets |
| `FRONTEND/*.DFF` | FRONTEND/HUB | UI assets |
| `ENVIRS/*.DFF` | 28 env DFFs | environments |
| `TEXT_PS2/{FEM,GAME,RES,TUT}/*` | localized text files | UI/text resources |
| `SOUND/{BGAMB,MUSIC,SPEECH}/` | dirs | audio assets |
| `CUTSCENE/*`, `MOVIES/*`, `SPLASH/*`, `ICONS/*`, `GLOBAL/*` | assets | presentation/content |

## Limitations

- `.SET` internal format not decoded (only magic/size pattern observed).
- DFF skeleton/animation linkage not mapped.
- No decompilation/xref evidence yet (needs REA/Ghidra pass).
- Public sources consulted as hypotheses only in this pass; no live web evidence captured.

## Public sources to cross-check (hypotheses)

- PCSX2 wiki: https://wiki.pcsx2.net/B-Boy
- GameFAQs B-Boy (PS2) guides/move lists: https://gamefaqs.gamespot.com/ps2/932269-b-boy
- MobyGames entry: https://www.mobygames.com/game/ps2/b-boy
- CGW/GamesRadar-era coverage (movebook/transition mechanics) - use as vocabulary seed, confirm against ISO.

## Evidence rule

- Confirmed: backed by local file/string/offset/command output.
- Hypothesis: plausible but not confirmed; must be labeled.
- Every note includes next RE step.

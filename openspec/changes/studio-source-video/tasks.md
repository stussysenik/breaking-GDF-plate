## 1. Contract

- [ ] 1.1 Add optional `video?: string` to `RecordItem` in `packages/contracts/src/index.ts`; absent reads as no original video
- [ ] 1.2 Round-trip test: a record with `video` keeps it, a legacy record without it reads unchanged

## 2. Studio pairing

- [ ] 2.1 Add a pure pairing helper in `apps/studio/src/engine/` (exact case-insensitive name match, returns the expected name and whether it pairs) with a node test
- [ ] 2.2 Show the original video name in the video pane and pair a picked file with the record for the session; manual load stays when the record names none
- [ ] 2.3 Keep the stage-master sync for the paired video; no second transport

## 3. Licence guard

- [ ] 3.1 `webexport` drops `video` from every written record and never embeds video bytes; a test pins it

## 4. Verification

- [ ] 4.1 Mock the pane states (paired, expected-but-missing, no original) and take the owner's yes
- [ ] 4.2 `vue-tsc --noEmit`, the node tests, and `pytest` for the Python side
- [ ] 4.3 Play a real 2D record with its original video beside the stage and capture the screenshot

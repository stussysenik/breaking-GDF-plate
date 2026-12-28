# Command log (repro)

Run from repo root: `/Users/s3nik/Desktop/breaking-GDF-plate`

## 1) Identity

```sh
ls -lh "assets/B-BOY2/B-Boy (USA) (EnFrDeEsIt).zip"
shasum -a 256 "assets/B-BOY2/B-Boy (USA) (EnFrDeEsIt).zip"
unzip -l "assets/B-BOY2/B-Boy (USA) (EnFrDeEsIt).zip"
```

Observed:
- zip sha256: `033732360e5c1f8e556f97f13768bd072a1133e20cc6cdc4fb854590ac45b41a`
- contains `B-Boy (USA) (En,Fr,De,Es,It).iso` (3155427328 bytes)

## 2) Extract (local, gitignored)

```sh
mkdir -p "assets/B-BOY2/extracted"
unzip -o "assets/B-BOY2/B-Boy (USA) (EnFrDeEsIt).zip" -d "assets/B-BOY2/extracted/"
```

## 3) Mount + inventory

```sh
hdiutil attach "assets/B-BOY2/extracted/B-Boy (USA) (En,Fr,De,Es,It).iso" -readonly -nobrowse
ls -la "/Volumes/Untitled/"
find "/Volumes/Untitled" -maxdepth 2 -type f | sort | head -40
cat "/Volumes/Untitled/SYSTEM.CNF"
ls "/Volumes/Untitled/MOVESETS" | wc -l
ls -la "/Volumes/Untitled/MOVESETS" | head
ls "/Volumes/Untitled/BBOYS"
find "/Volumes/Untitled/CHARS" -maxdepth 2 -type f | sort | head
find "/Volumes/Untitled/TEXT_PS2" -maxdepth 2 -type f | sort
ls -la "/Volumes/Untitled/SOUND"
```

## 4) Executable strings (evidence)

```sh
strings -n 6 "/Volumes/Untitled/SLUS_217.61" | rg -i "move|anim|bboy|battle|freeze|toprock|footwork|powermove|spin|transition|combo|practice|tutorial|livin|redbull|groove|beat" | head -60
strings -n 5 "/Volumes/Untitled/SLUS_217.61" | rg -i "uprock|transition|camera|cutscene|crowd|combo" | head -40
```

## 5) Text resource sampling

```sh
python3 - <<'PY'
path="/Volumes/Untitled/TEXT_PS2/GAME/GAMEUS.TXT"
b=open(path,'rb').read().replace(b'\x00',b'\n')
t=b.decode('latin1',errors='ignore')
import re
for m in re.finditer(r'(movebook|transition|toprock|footwork|freeze|powermove|throwdown|combo|move list)', t, re.I):
    s=max(0,m.start()-40); e=min(len(t), m.end()+100)
    print('---')
    print(' '.join(t[s:e].split())[:180])
    break
PY
```

## 6) Moveset container clue

```sh
xxd -l 128 "/Volumes/Untitled/MOVESETS/BENNYA.SET"
xxd -l 128 "/Volumes/Untitled/MOVESETS/BENNYB.SET"
ls -la "/Volumes/Untitled/MOVESETS/" | head
```

## 7) Detach

```sh
hdiutil detach "/Volumes/Untitled"
```

## Notes

- No PS2-specific disassembler installed in this pass (`7z/isoinfo/binwalk/ghidra` absent); used `hdiutil`, `strings`, `xxd`, `python3`.
- REA MCP: available in environment for follow-up binary analysis; this pass captured local evidence first.

## 8) REA MCP attempt (evidence of tool limit)

```js
// execute: tools.rea.open_binary({ path: ".../assets/B-BOY2/extracted/SLUS_217.61" })
```

Observed:
- `open_binary` succeeded: format=`elf`, kind=`executable`, arch=`mips`, sha256=`0a695a863a1ec59aa75616aa7ac4ccdadf85950bb53a4b024b49daf83709479d`.
- `binary_overview` failed: `capability_unavailable` / `target_unsupported`.
- Ghidra rejection: "Machine-specific MIPS variants, including PSP Allegrex, need a separately supported processor profile."
- Hopper/IDA unavailable or MIPS lane not supported in this REA setup.
- Conclusion: REA connected but cannot analyze this PS2 MIPS ELF with current providers; fallback evidence used (strings/xxd/hdiutil).
- Later probe: REA `inspect_with_objdump disassemble` on `SLUS_217.61` exits 1 with `can't find target: unable to get target for 'mipsel--'` (no MIPS objdump target; `capstone` not installed, `llvm-objdump` absent).

## 9) `.SET` header/offset-table scan (2026-12-28)

```python
import struct, glob, os
for f in sorted(glob.glob('/Volumes/Untitled/MOVESETS/*.SET')):
    b = open(f, 'rb').read(0x24)
    n, f8, f0c, z1, z2, f18, f1c = struct.unpack_from('<7I', b, 4)
    print(os.path.basename(f), os.path.getsize(f), n, f8, f0c, z1, z2, f18, f1c)
# all 30: magic SET\0, then n, 24, 4n+24, 0, 0, 12n+24, metaOff

b = open('/Volumes/Untitled/MOVESETS/BENNYB.SET', 'rb').read()
n = struct.unpack_from('<I', b, 4)[0]
offs = struct.unpack_from(f'<{n}I', b, 0x20)
# BENNYB: n=401, first offsets 104388,112172,120004,150476,177652...
# each positive offset starts with chunk header 0x0F59, size, version 0
# tail strings: st_r1_rightfoot, fsg_game_05, rws_files, fsgdata,
# characteranims, animations, graph, idle, movesets, bennyA..H.set, pos, keys
```

## 10) `.RWS` music container scan (2026-12-28)

```python
import glob, os, re
rws = sorted(glob.glob('/Volumes/Untitled/SOUND/MUSIC/PS2/*/*.RWS'))
print(len(rws))  # 43: ATOG 18, HTOM 6, NTOT 12, UTOZ 7
b = open(rws[0], 'rb').read(0x400)
print(b[:48].hex(' '))  # 0d080000 ... 3700021c ... chunk type,size,version 0x1c020037
print(re.findall(rb'[A-Za-z0-9_]{4,}', b)[:8])
# *_PS2_stream, Segment0, Segment1, Segment0_SS (not WAV/RIFF)
```

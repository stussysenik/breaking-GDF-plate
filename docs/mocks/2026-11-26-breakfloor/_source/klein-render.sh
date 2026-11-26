#!/bin/sh
# International Klein Blue set — #002fa7 field, white linework.
# Part 1 exports the standalone ASSEMBLED frame at 1x and 2x into story/.
# Part 2 exports all fifteen Story frames into the blue section story/blue/.
# Run from anywhere: sh klein-render.sh
set -e
DIR=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$DIR/.." && pwd)
OUT="$ROOT/story/blue"
mkdir -p "$OUT"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

# Part 1 — standalone ASSEMBLED export, parallel to the blueprint pair.
URL="file://$DIR/BF-STORY.html?v=final&p=13&theme=klein"
"$CHROME" --headless=new --disable-gpu --hide-scrollbars \
  --force-device-scale-factor=1 --window-size=1080,1920 \
  --screenshot="$ROOT/story/BF-STORY-13-klein.png" "$URL" >/dev/null 2>&1
"$CHROME" --headless=new --disable-gpu --hide-scrollbars \
  --force-device-scale-factor=2 --window-size=1080,1920 \
  --screenshot="$ROOT/story/BF-STORY-13-klein@2x.png" "$URL" >/dev/null 2>&1

# Part 2 — the full blue set, kept separate from the paper originals.
BASE="file://$DIR/BF-STORY.html?v=final&theme=klein"
for p in 01 02 03 04 05 06 07 08 09 10 11 12 13 14 15; do
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars \
    --force-device-scale-factor=1 --window-size=1080,1920 \
    --screenshot="$OUT/BF-STORY-$p.png" "$BASE&p=$((10#$p))" >/dev/null 2>&1
done

echo "outputs: story/BF-STORY-13-klein.png (1080x1920), BF-STORY-13-klein@2x.png (2160x3840)"
echo "outputs: story/blue/BF-STORY-01.png .. BF-STORY-15.png (1080x1920)"

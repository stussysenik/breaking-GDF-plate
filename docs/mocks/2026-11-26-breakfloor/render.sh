#!/bin/sh
# Reproduce every committed raster from the same A1 sheets / deck source.
# Run from anywhere: sh render.sh
set -e
DIR=$(cd "$(dirname "$0")" && pwd)
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
BASE="file://$DIR"

shot() { # out  width  height  url
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars \
    --force-device-scale-factor=1 --window-size="$2,$3" \
    --screenshot="$DIR/$1" "$BASE/$4" >/dev/null 2>&1
}

for n in 01 02 03 04; do
  shot "sheet-a$n-2400.png" 2400 1695 "BF-A-$n.html?v=final"
done
shot "sheet-2000.png" 2000 1413 "BF-A-01.html?v=final"

for p in 01 02 03 04 05 06 07 08 09 10 11 12; do
  shot "deck-$p.png" 1920 1080 "BF-DECK.html?v=final&p=$((10#$p))"
  shot "deck-$p-4k.png" 3840 2160 "BF-DECK.html?v=final&p=$((10#$p))&scale=2"
done

shot "sheet-16x9-1920.png" 1920 1080 "BF-A-01.html?v=final&fit=16x9"
shot "sheet-16x9-3840.png" 3840 2160 "BF-A-01.html?v=final&fit=16x9"

echo "rendered 4 A1 sheets, 12 deck pages at 1920 and 3840, 2 letterboxed A1 exports"

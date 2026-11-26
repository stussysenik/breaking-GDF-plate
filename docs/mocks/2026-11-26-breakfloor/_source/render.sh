#!/bin/sh
# Reproduce every committed raster from the same sources. Run from anywhere:
#   sh render.sh
# Sources live in _source/; outputs land in the sibling folders named below.
set -e
DIR=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$DIR/.." && pwd)
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
BASE="file://$DIR"

shot() { # destination  width  height  source
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars \
    --force-device-scale-factor=1 --window-size="$2,$3" \
    --screenshot="$ROOT/$1" "$BASE/$4" >/dev/null 2>&1
}

# Consolidated views sheet
shot "views/views-2400.png" 2400 1695 "BF-VIEWS.html"
shot "views/views-16x9.png" 1920 1080 "BF-VIEWS.html?fit=16x9"

# Detail A1 sheets
for n in 01 02 03 04; do
  shot "sheets/BF-A-$n-2400.png" 2400 1695 "BF-A-$n.html?v=final"
done
shot "sheets/BF-A-01-2000.png" 2000 1413 "BF-A-01.html?v=final"
shot "sheets/BF-A-01-16x9-1920.png" 1920 1080 "BF-A-01.html?v=final&fit=16x9"
shot "sheets/BF-A-01-16x9-3840.png" 3840 2160 "BF-A-01.html?v=final&fit=16x9"

# 16:9 deck
for p in 01 02 03 04 05 06 07 08 09 10 11 12; do
  shot "deck/BF-DECK-$p.png" 1920 1080 "BF-DECK.html?v=final&p=$((10#$p))"
  shot "deck/BF-DECK-$p-4k.png" 3840 2160 "BF-DECK.html?v=final&p=$((10#$p))&scale=2"
done

echo "outputs: views/ 2, sheets/ 7, deck/ 24 — source: _source/"

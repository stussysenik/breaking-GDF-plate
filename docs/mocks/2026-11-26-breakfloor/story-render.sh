#!/bin/sh
# Reproduce the ten Instagram Story frames at the exact destination size.
# Run from anywhere: sh story-render.sh
set -e
DIR=$(cd "$(dirname "$0")" && pwd)
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
BASE="file://$DIR/BF-STORY.html?v=final"
for p in 01 02 03 04 05 06 07 08 09 10; do
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars \
    --force-device-scale-factor=1 --window-size=1080,1920 \
    --screenshot="$DIR/story-$p.png" "$BASE&p=$((10#$p))" >/dev/null 2>&1
done
echo "rendered 10 frames at 1080x1920"

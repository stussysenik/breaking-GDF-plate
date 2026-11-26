#!/bin/sh
# Export the ASSEMBLY frame at 2x for review and pitch use.
# Run from anywhere: sh hero-render.sh
set -e
DIR=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$DIR/.." && pwd)
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

"$CHROME" --headless=new --disable-gpu --hide-scrollbars \
  --force-device-scale-factor=2 --window-size=1080,1920 \
  --screenshot="$ROOT/story/BF-STORY-15@2x.png" \
  "file://$DIR/BF-STORY.html?v=final&p=15" >/dev/null 2>&1
echo "output: story/BF-STORY-15@2x.png — 2160x3840"

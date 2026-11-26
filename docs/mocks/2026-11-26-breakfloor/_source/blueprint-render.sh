#!/bin/sh
# Export the clean ASSEMBLED frame in classic cyanotype blue and white.
# The field colour is sampled from the high-contrast reference (#00419f).
# Run from anywhere: sh blueprint-render.sh
set -e
DIR=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$DIR/.." && pwd)
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
URL="file://$DIR/BF-STORY.html?v=final&p=13&theme=blueprint"

"$CHROME" --headless=new --disable-gpu --hide-scrollbars \
  --force-device-scale-factor=1 --window-size=1080,1920 \
  --screenshot="$ROOT/story/BF-STORY-13-blueprint.png" "$URL" >/dev/null 2>&1

"$CHROME" --headless=new --disable-gpu --hide-scrollbars \
  --force-device-scale-factor=2 --window-size=1080,1920 \
  --screenshot="$ROOT/story/BF-STORY-13-blueprint@2x.png" "$URL" >/dev/null 2>&1

echo "outputs: story/BF-STORY-13-blueprint.png (1080x1920), BF-STORY-13-blueprint@2x.png (2160x3840)"

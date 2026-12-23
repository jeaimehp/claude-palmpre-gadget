#!/bin/bash
# Takes pictures of the demo village in headless Chrome. Usage: tools/shots.sh OUTDIR second [second...]
CH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; R="$(cd "$(dirname "$0")/.." && pwd)"; O="$1"; shift; mkdir -p "$O"
for t in "$@"; do ( D=$(mktemp -d); "$CH" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$D" --allow-file-access-from-files --window-size=500,480 --virtual-time-budget=9000 --screenshot="$O/full$t.png" "file://$R/phone/index.html?demo&at=$t" >/dev/null 2>&1; python3 -c "import sys;from PIL import Image;Image.open(sys.argv[1]).crop((0,0,320,480)).save(sys.argv[2])" "$O/full$t.png" "$O/demo$t.png"; rm -f "$O/full$t.png" ) & done; wait

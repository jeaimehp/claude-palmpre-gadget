#!/bin/bash
# Saves an exact screenshot from the Pre's own screen. Usage: tools/snap.sh picture.png
set -e; source "$(dirname "$0")/env.sh"; F=/media/internal/village-snap.png
echo "rm -f $F; luna-send -n 1 palm://com.palm.systemmanager/takeScreenShot '{\"file\":\"$F\"}' </dev/null 2>&1; sleep 2; ls -l $F" | on_phone
novacom get "file:/$F" > "$1"; echo "rm -f $F" | on_phone; file "$1"

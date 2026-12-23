# Shared settings for the tool scripts. Override any of these in your shell.
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SDK="${PALM_SDK:-$ROOT/../tools/webos-sdk/0.6}"
export PATH="$SDK/bin:/opt/homebrew/opt/openjdk/bin:/usr/local/bin:$PATH"
APP=com.jeaimehp.claudevillage
CONF="$HOME/.config/claude-palmpre-gadget/config.json"
on_phone() { novacom run file://bin/sh; }
wake() { echo "luna-send -n 1 palm://com.palm.display/control/setState '{\"state\":\"on\"}' </dev/null >/dev/null 2>&1" | on_phone; }
tell_app() { printf '%s' "$1" | python3 -c 'import json,sys;p=json.dumps({"id":sys.argv[1],"params":json.loads(sys.stdin.read())}).replace(chr(39),"");print("luna-send -n 1 palm://com.palm.applicationManager/launch "+chr(39)+p+chr(39)+" </dev/null >/dev/null 2>&1")' "$APP" | on_phone; }

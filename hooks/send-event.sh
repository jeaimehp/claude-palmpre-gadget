#!/bin/sh
# Hands one hook event to the village server on this Mac. Always succeeds. The first argument says which agent sent it (none means Claude Code), the second which event.
/usr/bin/curl -s -o /dev/null -m 2 -X POST -H 'X-Gadget: 1' -H 'Content-Type: application/json' --data-binary @- "http://127.0.0.1:${GADGET_PORT:-8787}/event${1:+?who=$1&ev=$2}" 2>/dev/null
[ "$1" = agy ] && echo '{}' # Antigravity expects an answer; an empty one changes nothing
exit 0

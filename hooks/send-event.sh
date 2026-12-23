#!/bin/sh
# Hands one Claude Code hook event to the village server on this Mac. Always succeeds, never prints.
curl -s -o /dev/null -m 2 -X POST -H 'X-Gadget: 1' -H 'Content-Type: application/json' --data-binary @- "http://127.0.0.1:${GADGET_PORT:-8787}/event" 2>/dev/null
exit 0

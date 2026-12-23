#!/bin/sh
# Offers a permission request to the phone and prints its answer, if one comes. No answer means Claude asks on the Mac as usual.
curl -s -m 580 -X POST -H 'X-Gadget: 1' -H 'Content-Type: application/json' --data-binary @- "http://127.0.0.1:${GADGET_PORT:-8787}/ask" 2>/dev/null
exit 0

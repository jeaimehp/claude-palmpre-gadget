#!/bin/bash
# Takes the village off this Mac: hooks and login server. Add --phone to remove the app from the Pre too.
D="$(cd "$(dirname "$0")" && pwd)"; node "$D/../hooks/install.js" --remove; "$D/service.sh" remove
[ "$1" = "--phone" ] && { source "$D/env.sh"; palm-install -r "$APP"; }
echo "Your key is still in ~/.config/claude-palmpre-gadget. Delete that folder if you're done for good."

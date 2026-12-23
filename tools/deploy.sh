#!/bin/bash
# Builds the app with this Mac's address and key, installs it on the Pre over USB and opens it.
set -e; source "$(dirname "$0")/env.sh"
[ -f "$CONF" ] || { echo "Run tools/service.sh install first."; exit 1; }
python3 - "$CONF" "$ROOT/phone/config.js" <<'P'
import json, os, subprocess, sys
c = json.load(open(sys.argv[1])); ips = []
for i in subprocess.run(['ifconfig', '-lu'], capture_output=True, text=True).stdout.split():
    a = subprocess.run(['ipconfig', 'getifaddr', i], capture_output=True, text=True).stdout.strip()
    if a and a not in ips and i.startswith('en'): ips.append(a)
open(sys.argv[2], 'w').write('var VILLAGE_CONFIG = ' + json.dumps({'urls': ['http://%s:%d' % (a, c['port']) for a in ips], 'key': c['key'], 'approveKey': c.get('approveKey')}) + ';\n'); os.chmod(sys.argv[2], 0o600)
P
B=$(mktemp -d); trap 'rm -rf "$B"' EXIT; cd "$B"; palm-package "$ROOT/phone" | tail -1; palm-install "$B"/*.ipk | tail -1; wake; palm-launch "$APP" | tail -1

#!/usr/bin/env python3
"""Join the Pre to a WPA/WPA2 network over USB. The password is typed in a Mac dialog and never printed or saved on the Mac."""
import json, subprocess, sys
ssid = sys.argv[1]
q = ssid.replace('\\', '\\\\').replace('"', '\\"')
r = subprocess.run(['osascript', '-e', f'text returned of (display dialog "Wi-Fi password for {q}\n\nIt is sent to the Palm Pre over USB. Claude will not see it." default answer "" with hidden answer with title "Palm Pre Wi-Fi" giving up after 540)'], capture_output=True, text=True)
pw = r.stdout[:-1] if r.stdout.endswith('\n') else r.stdout
if r.returncode or not pw: sys.exit('Cancelled, timed out or empty: nothing was sent.')
if not 8 <= len(pw) <= 64: sys.exit('Wi-Fi passwords are 8 to 64 characters: nothing was sent.')
payload = json.dumps({'ssid': ssid, 'security': {'securityType': 'wpa-personal', 'simpleSecurity': {'passKey': pw}}})
sh = "luna-send -n 1 palm://com.palm.wifi/connect '" + payload.replace("'", "'\\''") + "' </dev/null 2>&1\n" + r'''
i=0; while [ $i -lt 12 ]; do sleep 2; i=$((i+1)); ifconfig eth0 | grep -q 'inet addr' && break; done
echo "## wifi"; luna-send -n 1 palm://com.palm.wifi/getstatus '{}' </dev/null 2>&1
echo "## address"; ifconfig eth0 | grep 'inet addr'
echo "## connection"; luna-send -n 1 palm://com.palm.connectionmanager/getstatus '{}' </dev/null 2>&1
echo '## done'
'''
o = subprocess.run(['/usr/local/bin/novacom', 'run', 'file://bin/sh'], input=sh, capture_output=True, text=True, timeout=75)
print((o.stdout + o.stderr).replace(json.dumps(pw)[1:-1], '(hidden)').replace(pw, '(hidden)'))

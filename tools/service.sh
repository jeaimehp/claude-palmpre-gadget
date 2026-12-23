#!/bin/bash
# Starts the village server at login. Usage: tools/service.sh install | remove | status
source "$(dirname "$0")/env.sh"; L=com.jeaimehp.claudevillage; PL="$HOME/Library/LaunchAgents/$L.plist"; U="gui/$(id -u)"
case "$1" in
install) mkdir -p "$HOME/Library/LaunchAgents" "$HOME/Library/Logs"
cat > "$PL" <<P
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>Label</key><string>$L</string><key>ProgramArguments</key><array><string>$(command -v node)</string><string>$ROOT/server/server.js</string></array>
<key>RunAtLoad</key><true/><key>KeepAlive</key><true/><key>StandardOutPath</key><string>$HOME/Library/Logs/claude-village.log</string><key>StandardErrorPath</key><string>$HOME/Library/Logs/claude-village.log</string></dict></plist>
P
launchctl bootout "$U/$L" 2>/dev/null; sleep 1; launchctl bootstrap "$U" "$PL"; sleep 1; curl -s -m 3 http://127.0.0.1:8787/health; echo;;
remove) launchctl bootout "$U/$L" 2>/dev/null; rm -f "$PL"; echo "Server removed.";;
status) curl -s -m 3 http://127.0.0.1:8787/health || echo "Not running"; echo;;
*) echo "Usage: $0 install | remove | status";; esac

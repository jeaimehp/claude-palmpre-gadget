#!/usr/bin/env node
'use strict';
// Backup for when Wi-Fi won't play along: feeds the village over the USB cable instead. Ctrl+C to stop.
const { spawnSync } = require('child_process'), { config } = require('../server/server'), c = config();
(async function loop() {
  try {
    const state = await (await fetch(`http://127.0.0.1:${c.port}/state?k=${c.key}`)).json();
    const p = JSON.stringify({ id: 'com.jeaimehp.claudevillage', params: { state } }).replace(/'/g, '');
    const r = spawnSync('/usr/local/bin/novacom', ['run', 'file://bin/sh'], { input: `luna-send -n 1 palm://com.palm.applicationManager/launch '${p}' </dev/null >/dev/null 2>&1\n`, timeout: 8000 });
    if (process.argv.includes('--once')) return console.log(r.status === 0 ? 'Sent' : 'Phone not reachable over USB');
  } catch (e) { console.error(e.message); }
  setTimeout(loop, 2000);
})();

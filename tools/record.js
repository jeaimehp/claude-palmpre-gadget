#!/usr/bin/env node
'use strict';
// Records the browser demo as a GIF. Usage: tools/record.js out.gif [start second] [length]
const { spawn, execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const [out, from = '10', len = '14'] = process.argv.slice(2), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rec-')), FPS = 8, wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const c = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--hide-scrollbars', '--allow-file-access-from-files', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--window-size=500,480', 'about:blank'], { stdio: 'ignore' });
  try {
    const pf = path.join(dir, 'DevToolsActivePort'); for (let i = 0; i < 100 && !fs.existsSync(pf); i++) await wait(100);
    await wait(200); const port = fs.readFileSync(pf, 'utf8').split('\n')[0], tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
    const ws = new WebSocket(tab.webSocketDebuggerUrl), wants = new Map(); let id = 0; await new Promise(r => { ws.onopen = r; });
    ws.onmessage = m => { const d = JSON.parse(m.data); if (wants.has(d.id)) { wants.get(d.id)(d.result); wants.delete(d.id); } };
    const cmd = (method, params) => new Promise(r => { wants.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
    await cmd('Page.navigate', { url: 'file://' + path.resolve(__dirname, '../phone/index.html') + '?demo&from=' + from }); await wait(2500);
    const t0 = Date.now();
    for (let i = 0; i < len * FPS; i++) { const r = await cmd('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 320, height: 480, scale: 1 } }); fs.writeFileSync(path.join(dir, 'f' + String(i).padStart(4, '0') + '.png'), Buffer.from(r.data, 'base64')); await wait(Math.max(0, t0 + (i + 1) * 1000 / FPS - Date.now())); }
    ws.close(); execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(FPS), '-i', path.join(dir, 'f%04d.png'), '-vf', 'split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=none', out]);
  } finally { c.kill(); await wait(500); fs.rmSync(dir, { recursive: true, force: true }); }
})().catch(e => { console.error(e); process.exit(1); });

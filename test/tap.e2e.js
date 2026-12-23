#!/usr/bin/env node
'use strict';
// Opens the real app in Chrome against a throwaway server and taps the buttons on made-up requests. Never touches a real one.
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), http = require('http');
const { create } = require('../server/server'), { World } = require('../server/state'), wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const conf = { key: 'k', approveKey: 'ab'.repeat(32), duetList: [] }, s = create(conf, new World()), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tap-')); await new Promise(r => s.listen(0, '127.0.0.1', r)); const port = s.address().port;
  const web = http.createServer((q, r) => { const p = q.url.split('?')[0]; if (/^\/(state|answer)/.test(p)) { const x = http.request({ port, host: '127.0.0.1', path: q.url, method: q.method }, y => { r.writeHead(y.statusCode, y.headers); y.pipe(r); }); return q.pipe(x); }
    if (p === '/config.js') return r.end(`var VILLAGE_CONFIG={urls:[''],key:'k',approveKey:'${conf.approveKey}'}`); fs.readFile(path.join(__dirname, '../phone', p === '/' ? 'index.html' : p), (e, d) => { if (e) r.statusCode = 404; r.end(d); }); });
  await new Promise(r => web.listen(0, '127.0.0.1', r));
  const c = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--window-size=500,600', 'about:blank'], { stdio: 'ignore' });
  try {
    const pf = path.join(dir, 'DevToolsActivePort'); for (let i = 0; i < 100 && !fs.existsSync(pf); i++) await wait(100); await wait(300);
    const tab = (await (await fetch(`http://127.0.0.1:${fs.readFileSync(pf, 'utf8').split('\n')[0]}/json`)).json()).find(t => t.type === 'page'), ws = new WebSocket(tab.webSocketDebuggerUrl); let id = 0; await new Promise(r => { ws.onopen = r; });
    const cmd = (method, params) => new Promise(r => { const n = ++id; ws.addEventListener('message', function f(m) { const d = JSON.parse(m.data); if (d.id === n) { ws.removeEventListener('message', f); r(d.result); } }); ws.send(JSON.stringify({ id: n, method, params })); });
    const tap = async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await cmd('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); };
    await cmd('Page.navigate', { url: `http://127.0.0.1:${web.address().port}/` }); s.touchPhone();
    const ask = command => { s.touchPhone(); const o = { v: undefined }; fetch(`http://127.0.0.1:${port}/ask`, { method: 'POST', headers: { 'X-Gadget': '1' }, body: JSON.stringify({ session_id: 'a', hook_event_name: 'PermissionRequest', tool_name: 'Bash', tool_input: { command } }) }).then(r => r.json()).then(j => { o.v = j.hookSpecificOutput.decision.behavior; }, e => { o.v = String(e); }); return o; };
    let r = ask('echo one'); for (let i = 0; i < 60; i++) { await tap(230, 440); await wait(50); if ((await cmd('Runtime.evaluate', { expression: "document.getElementById('askp').style.display" })).result.value === 'block') break; }
    await tap(230, 440); await wait(350); await tap(230, 440); await wait(300); assert.equal(r.v, undefined, 'early taps must do nothing');
    await wait(1200); await tap(230, 440); await wait(500); assert.equal(r.v, undefined, 'one tap is not enough'); await tap(230, 440); await wait(700); assert.equal(r.v, 'allow'); console.log('ok - OK takes two taps, after a pause');
    r = ask('echo two'); await wait(3000); await tap(80, 440); await wait(700); assert.equal(r.v, 'deny'); console.log('ok - No takes one');
    r = ask('x'.repeat(4000)); await wait(3000); await tap(230, 440); await wait(500); await tap(230, 440); await wait(700); assert.equal(r.v, undefined); await tap(80, 440); await wait(700); assert.equal(r.v, 'deny'); console.log('ok - too long to show has no OK');
  } finally { c.kill(); web.close(); web.closeAllConnections(); s.close(); s.closeAllConnections(); await wait(500); fs.rmSync(dir, { recursive: true, force: true }); }
})().catch(e => { console.error('not ok', e.message); process.exit(1); });

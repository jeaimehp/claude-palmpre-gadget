'use strict';
const test = require('node:test'), assert = require('node:assert'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const { World, LIMITS } = require('../server/state'), { create } = require('../server/server');
function rig() { let t = 1e6; const w = new World(() => t); return { w, tick: ms => { t += ms; }, ev: (n, x) => w.event(Object.assign({ session_id: 'S1', cwd: '/x/demo-app', hook_event_name: n }, x)), get: () => w.view().agents }; }

test('a turn goes think, tool, done, idle', () => {
  const r = rig(); r.ev('SessionStart', { source: 'startup' }); assert.equal(r.get()[0].s, 'idle');
  r.ev('UserPromptSubmit'); assert.deepEqual([r.get()[0].s, r.get()[0].a], ['work', 'think']);
  for (const [tool, a] of [['Read', 'read'], ['Edit', 'edit'], ['Bash', 'run'], ['WebSearch', 'web'], ['mcp__x__do', 'tool']]) { r.ev('PreToolUse', { tool_name: tool }); assert.equal(r.get()[0].a, a); }
  r.ev('Stop', { last_assistant_message: 'All set.' }); assert.equal(r.get()[0].s, 'done');
  r.tick(LIMITS.doze + 1); assert.equal(r.get()[0].s, 'idle');
});
test('questions and permissions ask for you, then clear', () => {
  const r = rig(); r.ev('PreToolUse', { tool_name: 'AskUserQuestion' }); r.ev('PermissionRequest', { tool_name: 'AskUserQuestion' }); r.ev('Notification', { notification_type: 'permission_prompt' });
  assert.deepEqual([r.get()[0].s, r.get()[0].a], ['ask', 'question']);
  r.ev('PostToolUse', { tool_name: 'AskUserQuestion' }); assert.equal(r.get()[0].s, 'work');
  r.ev('PermissionRequest', { tool_name: 'Bash' }); assert.deepEqual([r.get()[0].s, r.get()[0].a], ['ask', 'permission']);
  r.ev('PostToolUse', { tool_name: 'Bash' }); assert.equal(r.get()[0].s, 'work');
  r.ev('Stop', { last_assistant_message: 'Done.\n\nWant me to push it?' }); assert.equal(r.get()[0].s, 'ask');
});
test('helpers come, work and leave', () => {
  const r = rig(); r.ev('UserPromptSubmit'); r.ev('SubagentStart', { agent_id: 'A', agent_type: 'Explore' }); r.ev('PreToolUse', { agent_id: 'A', agent_type: 'Explore', tool_name: 'Grep' });
  const [s, h] = r.get(); assert.equal(s.a, 'think'); assert.deepEqual([h.k, h.p, h.n, h.a], ['helper', s.id, 'Explore', 'read']);
  r.ev('SubagentStop', { agent_id: 'A' }); assert.equal(r.get().length, 1); r.ev('SessionEnd'); assert.equal(r.get().length, 0);
});
test('old sessions fade instead of looking busy', () => {
  const r = rig(); r.ev('PreToolUse', { tool_name: 'Bash' }); r.tick(LIMITS.quiet + 1); assert.equal(r.get()[0].s, 'quiet'); r.tick(LIMITS.session); assert.equal(r.get().length, 0);
});
test('the public picture never holds private text', () => {
  const r = rig(); const secret = 'TOPSECRET';
  r.ev('UserPromptSubmit', { prompt: secret + ' is what this whole prompt is about' }); r.ev('PreToolUse', { tool_name: 'Bash', tool_input: { command: secret, description: secret } }); r.ev('PostToolUse', { tool_name: 'Bash', tool_response: secret }); r.ev('Stop', { last_assistant_message: secret + '?' });
  assert.ok(!JSON.stringify(r.w.view()).includes(secret)); assert.equal(r.w.view({ hideNames: true }).agents[0].n, 'Session 1');
});
test('a house knows its goal, step and helpers, and hides keys', () => {
  const r = rig(); r.ev('UserPromptSubmit', { prompt: 'Build the site with token=abc123 and sk-ant-REDACTED please' }); r.ev('UserPromptSubmit', { prompt: 'yes' });
  r.ev('PreToolUse', { tool_name: 'Agent', tool_input: { description: 'Find the tests', subagent_type: 'Explore', prompt: 'long private brief' } }); r.ev('SubagentStart', { agent_id: 'A', agent_type: 'Explore' }); r.ev('PreToolUse', { agent_id: 'A', agent_type: 'Explore', tool_name: 'Read', tool_input: { file_path: '/very/private/place/app.js' } });
  const h = r.w.house(r.get()[0].id); assert.equal(h.goal, 'Build the site with token=[hidden] and [hidden] please'); assert.equal(h.in[0].job, 'Find the tests'); assert.equal(h.in[0].now, 'Read app.js'); assert.ok(!/very|brief/.test(JSON.stringify(h))); assert.equal(r.w.house('nope'), null);
});
test('house details travel encrypted', async () => {
  const conf = { key: 'k1', approveKey: 'ab'.repeat(32), duetList: [{ name: 'Trip', state: 'listed', goal: 'See the coast' }] }, w = new World(), s = create(conf, w); await new Promise(r => s.listen(0, '127.0.0.1', r)); const u = 'http://127.0.0.1:' + s.address().port + '/house?k=';
  w.event({ session_id: 'a', hook_event_name: 'UserPromptSubmit', prompt: 'Paint the fence a nice bright blue' }); const id = w.view().agents[0].id, t = await (await fetch(u + 'k1&id=' + id)).text(), ctx2 = {}; require('vm').runInNewContext(fs.readFileSync(path.join(__dirname, '../phone/sign.js'), 'utf8'), ctx2);
  assert.ok(!t.includes('fence')); assert.equal(ctx2.VILLAGE_SIGN.open(conf.approveKey, JSON.parse(t)).goal, 'Paint the fence a nice bright blue'); assert.equal(ctx2.VILLAGE_SIGN.open(conf.approveKey, await (await fetch(u + 'k1&id=duet')).json()).in[0].job, 'See the coast');
  assert.equal((await fetch(u + 'bad&id=' + id)).status, 403); conf.details = false; assert.equal((await fetch(u + 'k1&id=' + id)).status, 403); s.closeAllConnections(); s.close();
});
test('server needs the key and refuses web pages', async () => {
  const s = create({ key: 'k1', duetList: [], signs: { of: () => ({ kind: 'gear', png: null }) } }, new World()); await new Promise(r => s.listen(0, '127.0.0.1', r));
  const go = (m, p, h, b) => new Promise((ok, no) => { const q = http.request({ port: s.address().port, host: '127.0.0.1', method: m, path: p, headers: h }, r => { let d = ''; r.on('data', x => { d += x; }); r.on('end', () => ok([r.statusCode, d])); }); q.on('error', no); q.end(b); });
  const body = JSON.stringify({ session_id: 'a', hook_event_name: 'UserPromptSubmit', cwd: '/p/hello' });
  assert.equal((await go('GET', '/state'))[0], 403); assert.equal((await go('GET', '/state?k=bad'))[0], 403);
  assert.equal((await go('POST', '/event', {}, body))[0], 403); assert.equal((await go('POST', '/event', { 'X-Gadget': '1', Origin: 'http://evil' }, body))[0], 403);
  assert.equal((await go('POST', '/event', { 'X-Gadget': '1' }, 'junk'))[0], 400); assert.equal((await go('POST', '/event', { 'X-Gadget': '1' }, body))[0], 204);
  assert.equal(JSON.parse((await go('GET', '/state?k=k1'))[1]).agents[0].n, 'hello'); s.close();
});
test('hook installer keeps other hooks and undoes itself', () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'v-')), 'settings.json'), before = { theme: 'dark', hooks: { Stop: [{ hooks: [{ type: 'command', command: '/other' }] }] } };
  fs.writeFileSync(f, JSON.stringify(before)); const run = (...a) => execFileSync(process.execPath, [path.join(__dirname, '../hooks/install.js'), ...a], { env: Object.assign({}, process.env, { CLAUDE_SETTINGS: f }) });
  run(); run(); const mid = JSON.parse(fs.readFileSync(f)); assert.equal(mid.hooks.Stop.length, 2); assert.equal(mid.hooks.Stop[0].hooks[0].command, '/other'); assert.equal(mid.hooks.Stop[1].hooks[0].async, true);
  run('--approve'); assert.equal(JSON.parse(fs.readFileSync(f)).hooks.PermissionRequest.length, 2); run('--remove'); assert.deepEqual(JSON.parse(fs.readFileSync(f)), before);
});

const { Desk, describe, mac, keys } = require('../server/approve'), vm = require('vm');
const ctx = {}; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../phone/sign.js'), 'utf8'), ctx); const phone = ctx.VILLAGE_SIGN;
test('phone and server agree on signing, and tampering fails', () => {
  for (const m of ['', 'abc', 'x'.repeat(55), 'y'.repeat(64), 'z'.repeat(500)]) assert.equal(phone.hmac('k'.repeat(64), m), mac('k'.repeat(64), m));
  const d = new Desk('ab'.repeat(32)); let got; d.ask({ tool_name: 'Bash', tool_input: { command: 'echo "hi"\nls caf\u00e9' } }, 'demo', x => { got = x; }); const n = d.next();
  assert.ok(!JSON.stringify(n).includes('echo')); const o = phone.open(d.key, n); assert.equal(o.text, 'command: echo "hi"\nls caf\\u00e9'); assert.equal(o.full, true);
  assert.equal(phone.open(d.key, { id: n.id, box: '00' + n.box.slice(2), mac: n.mac }), null); assert.equal(phone.open('cd'.repeat(32), n), null);
  assert.equal(d.answer(n.id, 'allow', phone.answer(d.key, n.id, 'deny')), false); assert.equal(d.answer(n.id, 'allow', undefined), false); assert.equal(got, undefined);
  assert.equal(d.answer(n.id, 'allow', phone.answer(d.key, n.id, 'allow')), true); assert.equal(got, 'allow'); assert.equal(d.answer(n.id, 'allow', phone.answer(d.key, n.id, 'allow')), false);
});
test('what cannot be shown in full cannot be approved', () => {
  const d = new Desk('ab'.repeat(32)); let got; d.ask({ tool_name: 'Bash', tool_input: { command: 'a'.repeat(3000) } }, 'x', v => { got = v; }); const n = d.next();
  assert.equal(phone.open(d.key, n).full, false); assert.equal(d.answer(n.id, 'allow', phone.answer(d.key, n.id, 'allow')), false); assert.equal(d.answer(n.id, 'deny', phone.answer(d.key, n.id, 'deny')), true); assert.equal(got, 'deny');
  assert.ok(describe({ tool_name: 'T', tool_input: { b: 1, command: 'c', z: { q: 2 } } }).text.startsWith('command: c\nb: 1'));
});
test('a request waits for the phone and gives Claude the answer', async () => {
  const conf = { key: 'k1', approveKey: 'ab'.repeat(32), duetList: [], signs: { of: () => ({ kind: 'gear', png: null }) } }, s = create(conf, new World()); await new Promise(r => s.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + s.address().port, h = { 'X-Gadget': '1' };
  const e = JSON.stringify({ session_id: 'q', hook_event_name: 'PermissionRequest', tool_name: 'Bash', tool_input: { command: 'ls' } }), ask = (b, c) => fetch(base + '/ask', { method: 'POST', headers: h, body: b, signal: c });
  assert.equal((await ask(e)).status, 204); s.touchPhone(); assert.equal((await ask(e.replace('Bash', 'AskUserQuestion'))).status, 204); assert.equal((await fetch(base + '/ask', { method: 'POST', body: e })).status, 403);
  const see = async () => { for (let i = 0; i < 50; i++) { const a = (await (await fetch(base + '/state?k=k1')).json()).ask; if (a) return a; await new Promise(r => setTimeout(r, 10)); } };
  for (const d of ['allow', 'deny']) { const p = ask(e), a = await see(); assert.equal((await fetch(`${base}/answer?k=k1&id=${a.id}&d=${d}&sig=bad`, { method: 'POST' })).status, 409);
    assert.equal((await fetch(`${base}/answer?k=k1&id=${a.id}&d=${d}&sig=${phone.answer(conf.approveKey, a.id, d)}`, { method: 'POST' })).status, 200); assert.equal((await (await p).json()).hookSpecificOutput.decision.behavior, d); }
  const c = new AbortController(), p = ask(e, c.signal).catch(() => 'gone'); await see(); c.abort(); assert.equal(await p, 'gone'); await new Promise(r => setTimeout(r, 50)); assert.equal((await (await fetch(base + '/state?k=k1')).json()).ask, undefined);
  s.closeAllConnections(); s.close();
});

test('Duet projects come only from the list you keep', () => {
  const duet = require('../server/duet'), f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'd-')), 'duet.json'); assert.deepEqual(duet.load(f), []);
  fs.writeFileSync(f, JSON.stringify([{ name: 'Trip plan', state: 'listed' }, { name: 'Taxes', state: 'question', since: 1000 }, { name: 'bad', state: 'hacked' }, 7]));
  const a = duet.agents(duet.load(f), 61000); assert.deepEqual(a.map(x => [x.n, x.k, x.s, x.t]), [['Trip plan', 'duet', 'listed', 0], ['Taxes', 'duet', 'ask', 60]]); assert.equal(duet.agents(duet.load(f), 0, true)[1].n, 'Duet 2');
});

test('house signs fit the project and never visit private addresses', async () => {
  const { kind, privateIp, find, Signs } = require('../server/icons'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'k-')), mk = (n, ...f) => { const p = path.join(d, n); fs.mkdirSync(p); f.forEach(x => fs.writeFileSync(path.join(p, x), x === 'CNAME' ? 'localhost.localdomain.com' : '{}')); return p; };
  assert.deepEqual([mk('garden-site'), mk('thing', 'a.py'), mk('blinky', 'a.ino'), mk('course', 'a.md'), mk('numbers', 'a.csv'), mk('misc')].map(kind), ['web', 'python', 'robot', 'book', 'chart', 'gear']);
  for (const a of ['127.0.0.1', '10.0.0.1', '192.168.0.1', '172.20.1.1', '169.254.169.254', '100.64.0.1', '::1', 'fe80::1', 'fd00::1', '::ffff:10.0.0.1']) assert.equal(privateIp(a), true, a); for (const a of ['140.82.112.3', '2606:4700::1']) assert.equal(privateIp(a), false, a);
  const own = path.join(d, 'own'); fs.mkdirSync(own); fs.copyFileSync(path.join(__dirname, '../phone/icon.png'), path.join(own, 'favicon.png')); const r = await find(own); assert.equal(r.png.readUInt32BE(16), 24);
  const s = new Signs(async () => ({ kind: 'web', png: null })); s.of('/x/y'); await new Promise(z => setTimeout(z, 5)); assert.equal(s.of('/x/y').kind, 'web');
});

test('Codex, Muse Code, Antigravity and OpenCode live in the same village', () => {
  const { translate } = require('../server/others'), r = rig(), go = (who, e) => r.w.event(translate(who, e)), last = () => r.get().slice(-1)[0];
  go('codex', { session_id: 'x', cwd: '/a/budget', hook_event_name: 'UserPromptSubmit', prompt: 'Make the budget app work offline', model: 'some-model' }); go('codex', { session_id: 'x', hook_event_name: 'PreToolUse', tool_name: 'apply_patch', tool_input: { command: '*** Begin Patch\n*** Update File: src/store.js\n+secret' } });
  assert.deepEqual([last().w, last().n, last().a], ['codex', 'budget', 'edit']); let h = r.w.house(last().id); assert.deepEqual([h.now, h.m], ['Edit store.js', 'some-model']); assert.ok(!JSON.stringify(h).includes('secret'));
  go('codex', { session_id: 'x', hook_event_name: 'PermissionRequest', tool_name: 'Bash', tool_input: {} }); assert.equal(last().s, 'ask'); go('codex', { session_id: 'x', hook_event_name: 'Interrupt' }); assert.equal(last().s, 'idle');
  const g = (n, m) => go('agy', Object.assign({ hookEventName: n, conversationId: 'c', rootConversationId: 'c', cwd: '/a/moon', modelName: 'gem', lastUserInput: 'Make the lander easier to land' }, m));
  g('PreInvocation', { invocationNum: 0 }); g('PostToolUse', { toolCall: { name: 'run_command', args: { CommandLine: 'x', toolSummary: 'Run the game' } } }); assert.deepEqual([last().w, last().a, r.w.house(last().id).now, r.w.house(last().id).goal], ['agy', 'run', 'Run the game', 'Make the lander easier to land']);
  g('PreInvocation', { invocationNum: 1 }); assert.equal(last().a, 'run'); g('PostToolUse', { conversationId: 'kid', toolCall: { name: 'read_file', args: { Path: '/z/a.txt' } } }); assert.deepEqual([last().k, last().w, last().a], ['helper', 'agy', 'read']); g('Stop', { conversationId: 'kid', fullyIdle: true }); assert.equal(last().k, 'code');
  g('Stop', { fullyIdle: false }); assert.equal(last().s, 'work'); assert.equal(translate('agy', { conversationId: 'c', toolCall: { name: 'read_file' } }, 'PostToolUse').tool_name, 'Read'); assert.equal(translate('agy', { conversationId: 'c' }, 'PreToolUse'), null); g('Stop', { fullyIdle: true, terminationReason: 'NO_TOOL_CALL' }); assert.equal(last().s, 'done');
  go('muse', { session_id: 'x', cwd: '/a/songs', hook_event_name: 'PreToolUse', tool_name: 'bash', tool_input: { command: 'ls' } }); assert.deepEqual([last().w, last().a], ['muse', 'run']); assert.equal(r.get().filter(a => a.k === 'code').length, 3);
  for (const bad of ['constructor', '__proto__', 'nope']) assert.equal(translate(bad, { session_id: 'x', hook_event_name: 'Stop' }), null); assert.equal(translate('agy', null), null); assert.equal(translate('codex', {}), null);
});
test('the visitors installer adds, repeats and removes cleanly', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'v-')), run = (...a) => require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../hooks/install-others.js'), ...a], { env: { PATH: process.env.PATH, VILLAGE_HOME: d } }), rd = f => JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'));
  fs.mkdirSync(path.join(d, '.codex')); fs.writeFileSync(path.join(d, '.codex/hooks.json'), JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'mine' }] }] } }));
  run('codex', 'agy', 'muse', 'opencode'); run('codex', 'agy', 'muse', 'opencode'); assert.equal(rd('.codex/hooks.json').hooks.Stop.length, 2); assert.equal(rd('.config/muse/settings.json').schema_version, 1); assert.equal(rd('.gemini/config/hooks.json')['claude-village'].Stop.length, 1); assert.ok(!('PreToolUse' in rd('.gemini/config/hooks.json')['claude-village'])); assert.ok(fs.existsSync(path.join(d, '.config/opencode/plugins/claude-village.js')));
  run('--remove', 'codex', 'agy', 'muse', 'opencode'); assert.deepEqual(rd('.codex/hooks.json').hooks, { Stop: [{ hooks: [{ type: 'command', command: 'mine' }] }] }); assert.deepEqual(rd('.gemini/config/hooks.json'), {}); assert.ok(!fs.existsSync(path.join(d, '.config/opencode/plugins/claude-village.js')));
});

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
test('nothing private leaves the server', () => {
  const r = rig(); const secret = 'TOPSECRET';
  r.ev('UserPromptSubmit', { prompt: secret, transcript_path: '/' + secret }); r.ev('PreToolUse', { tool_name: 'Bash', tool_input: { command: secret } }); r.ev('PostToolUse', { tool_name: 'Bash', tool_response: secret }); r.ev('Stop', { last_assistant_message: secret + '?' });
  assert.ok(!JSON.stringify(r.w.view()).includes(secret)); assert.ok(!JSON.stringify([...r.w.sessions]).includes(secret));
  assert.equal(r.w.view({ hideNames: true }).agents[0].n, 'Session 1');
});
test('server needs the key and refuses web pages', async () => {
  const s = create({ key: 'k1' }, new World()); await new Promise(r => s.listen(0, '127.0.0.1', r));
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
  run('--remove'); assert.deepEqual(JSON.parse(fs.readFileSync(f)), before);
});

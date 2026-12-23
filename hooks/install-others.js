#!/usr/bin/env node
'use strict';
// Adds Codex, OpenCode, Antigravity and Muse Code to the village. Only touches the ones named, and backs up any file it changes.
//   node hooks/install-others.js codex opencode agy muse
//   node hooks/install-others.js --remove codex
const fs = require('fs'), os = require('os'), path = require('path'), home = process.env.VILLAGE_HOME || os.homedir(), xdg = process.env.XDG_CONFIG_HOME || path.join(home, '.config');
const remove = process.argv.includes('--remove'), names = process.argv.slice(2).filter(a => a !== '--remove'), sh = "'" + path.join(__dirname, 'send-event.sh') + "' ";
const ours = h => typeof h.command === 'string' && h.command.includes('claude-palmpre-gadget') && h.command.includes('send-event.sh');
function change(file, fn) {
  const there = fs.existsSync(file); if (!there && remove) return console.log('Nothing to remove in ' + file);
  const c = there ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}; fn(c, there);
  if (there) fs.copyFileSync(file, file + '.before-village-' + new Date().toISOString().replace(/[:.]/g, '-')); else fs.mkdirSync(path.dirname(file), { recursive: true });
  const mode = there ? fs.statSync(file).mode & 0o777 : 0o600; fs.writeFileSync(file + '.tmp', JSON.stringify(c, null, 2) + '\n', { mode }); fs.renameSync(file + '.tmp', file); console.log((remove ? 'Removed from ' : 'Added to ') + file);
}
function nested(c, who, events, extra) { // the shape Claude Code, Codex and Muse Code share
  const hooks = c.hooks = c.hooks || {};
  for (const ev of Object.keys(hooks)) { hooks[ev] = hooks[ev].map(g => Object.assign({}, g, { hooks: (g.hooks || []).filter(h => !ours(h)) })).filter(g => g.hooks.length); if (!hooks[ev].length) delete hooks[ev]; }
  if (!remove) for (const ev of events) (hooks[ev] = hooks[ev] || []).push({ hooks: [Object.assign({ type: 'command', command: sh + who, timeout: 3 }, ev === 'SessionEnd' || ev === 'Interrupt' ? {} : extra)] });
}
const DO = {
  codex: () => change(path.join(process.env.CODEX_HOME || path.join(home, '.codex'), 'hooks.json'), c => nested(c, 'codex', ['SessionStart', 'SessionEnd', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PermissionRequest', 'SubagentStart', 'SubagentStop', 'Stop', 'Interrupt'], { async: true })),
  muse: () => change(path.join(xdg, 'muse', 'settings.json'), (c, there) => { if (!there) c.schema_version = 1; nested(c, 'muse', ['SessionStart', 'SessionEnd', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PostToolUseFailure', 'PermissionRequest', 'SubagentStart', 'SubagentStop', 'Stop', 'StopFailure'], {}); }),
  // Antigravity gets no PreToolUse hook: an answer it doesn't like there blocks its tools.
  agy: () => change(path.join(home, '.gemini', 'config', 'hooks.json'), c => { delete c['claude-village']; if (remove) return; const h = ev => [{ type: 'command', command: sh + 'agy ' + ev, timeout: 3 }], v = c['claude-village'] = {}; for (const ev of ['SessionStart', 'PreInvocation', 'Stop']) v[ev] = h(ev); v.PostToolUse = [{ matcher: '*', hooks: h('PostToolUse') }]; }),
  opencode: () => { const f = path.join(xdg, 'opencode', 'plugins', 'claude-village.js'); if (remove) { fs.rmSync(f, { force: true }); return console.log('Removed ' + f); } fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, '// Added by claude-palmpre-gadget. Delete this file to take OpenCode out of the village.\nexport { default } from ' + JSON.stringify(path.join(__dirname, 'opencode-village.js')) + ';\n'); console.log('Added ' + f); }
};
if (!names.length || names.some(n => !DO[n])) { console.log('Name one or more: ' + Object.keys(DO).join(' ')); process.exit(1); }
for (const n of names) DO[n]();
if (!remove && names.includes('codex')) console.log('Codex skips new hooks until you OK them: open codex and type /hooks');

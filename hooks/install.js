#!/usr/bin/env node
'use strict';
// Adds (or with --remove, takes out) the village hooks in ~/.claude/settings.json. Everything else is left alone.
// With --approve, permission requests can also be answered from the phone.
const fs = require('fs'), os = require('os'), path = require('path');
const file = process.env.CLAUDE_SETTINGS || path.join(os.homedir(), '.claude', 'settings.json');
const script = path.join(__dirname, 'send-event.sh');
const EVENTS = ['SessionStart', 'SessionEnd', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PostToolUseFailure', 'PermissionRequest', 'PermissionDenied',
  'Notification', 'Elicitation', 'ElicitationResult', 'SubagentStart', 'SubagentStop', 'Stop', 'StopFailure'];
const remove = process.argv.includes('--remove');
const raw = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '{}';
const conf = JSON.parse(raw), hooks = conf.hooks || {};
const ours = h => typeof h.command === 'string' && h.command.includes('claude-palmpre-gadget') && /(send-event|ask-phone)\.sh/.test(h.command);
for (const ev of Object.keys(hooks)) {
  hooks[ev] = hooks[ev].map(g => (g.hooks || []).some(ours) ? Object.assign({}, g, { hooks: g.hooks.filter(h => !ours(h)) }) : g).filter(g => !g.hooks || g.hooks.length);
  if (!hooks[ev].length) delete hooks[ev];
}
if (!remove) for (const ev of EVENTS) (hooks[ev] = hooks[ev] || []).push({ hooks: [{ type: 'command', command: "'" + script + "'", async: true, timeout: 5 }] });
if (!remove && process.argv.includes('--approve')) hooks.PermissionRequest.push({ hooks: [{ type: 'command', command: "'" + path.join(__dirname, 'ask-phone.sh') + "'", timeout: 600 }] });
conf.hooks = hooks;
const next = JSON.stringify(conf, null, 2) + '\n';
if (fs.existsSync(file)) { const b = file + '.before-village-' + new Date().toISOString().replace(/[:.]/g, '-'); fs.copyFileSync(file, b); console.log('Backup: ' + b); }
const mode = fs.existsSync(file) ? fs.statSync(file).mode & 0o777 : 0o600;
fs.writeFileSync(file + '.tmp', next, { mode }); fs.renameSync(file + '.tmp', file);
console.log((remove ? 'Removed village hooks from ' : 'Added village hooks to ') + file);

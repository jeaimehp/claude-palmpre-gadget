'use strict';
// The inside of a house: goal, current step and helpers. Kept in memory only, and only ever sent encrypted.
const fs = require('fs'), path = require('path');
const MASK = /\b(?:sk|pk|gh[a-z]|xox[a-z]|AKIA|eyJ)[-_A-Za-z0-9.]{8,}|[A-Za-z0-9+/_=-]{32,}|((?:password|passwd|secret|token|api[_ -]?key)\s*[:=]\s*)\S+/gi;
const tidy = (s, n) => { s = String(s || '').replace(/<[^>]{1,60}>/g, ' ').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[^\x20-\x7e]+/g, ' ').replace(MASK, (m, k) => (k || '') + '[hidden]').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 3) + '...' : s; };
const isGoal = p => typeof p === 'string' && !/^\s*[</]/.test(p) && p.trim().length > 24;
function step(e) {
  const i = e.tool_input || {}, f = i.file_path || i.path || i.notebook_path;
  let host = ''; try { host = new URL(i.url).hostname; } catch (x) { /* no address */ }
  return tidy(i.description || (f ? e.tool_name + ' ' + path.basename(String(f)) : '') || (i.query && 'Look up: ' + i.query) || (host && 'Read ' + host) || (i.pattern && 'Search for ' + i.pattern) || (e.tool_name === 'Bash' && 'Run a command') || String(e.tool_name || '').replace(/^mcp__/, '').replace(/_+/g, ' '), 100);
}
// For a session that was open before the village: Claude Code's own log has the last prompt and a title.
function fromLog(file) {
  try {
    const n = fs.statSync(file).size, len = Math.min(n, 400000), b = Buffer.alloc(len), fd = fs.openSync(file, 'r'); fs.readSync(fd, b, 0, len, n - len); fs.closeSync(fd); let last = '', title = '';
    for (const l of b.toString('utf8').split('\n')) if (/"type":"(last-prompt|ai-title)"/.test(l.slice(0, 200))) try { const d = JSON.parse(l); if (d.type === 'last-prompt') last = d.lastPrompt; else title = d.aiTitle; } catch (x) { /* cut line */ }
    return tidy(isGoal(last) ? last : title, 200);
  } catch (x) { return ''; }
}
module.exports = { tidy, isGoal, step, fromLog };

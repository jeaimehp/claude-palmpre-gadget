'use strict';
// Claude Duet has no official status feed, so its projects come from a short list you keep with tools/duet.js.
const fs = require('fs'), os = require('os'), path = require('path'), { hash } = require('./state');
const FILE = path.join(process.env.GADGET_HOME || path.join(os.homedir(), '.config', 'claude-palmpre-gadget'), 'duet.json');
const STATES = { listed: 'listed', working: 'work', question: 'ask', done: 'done' };
function load(f) { try { const l = JSON.parse(fs.readFileSync(f || FILE, 'utf8')); return Array.isArray(l) ? l.filter(p => p && typeof p.name === 'string' && STATES[p.state]).slice(0, 6) : []; } catch (e) { return []; } }
function agents(list, now, hide) { return list.map((p, i) => ({ id: 'duet' + hash(p.name), k: 'duet', i: 'note', n: hide ? 'Duet ' + (i + 1) : p.name.replace(/[^\x20-\x7e]/g, '').slice(0, 24), s: STATES[p.state], a: p.state === 'question' ? 'question' : 'think', t: Math.max(0, Math.round((now - (p.since || now)) / 1000)) })); }
function house(list, id, now) {
  const all = agents(list, now), i = all.findIndex(a => a.id === id), tidy = require('./details').tidy;
  if (id === 'duet') return { n: 'Claude Duet', goal: 'Works for you in the cloud', now: 'No live status. You keep this list.', s: 'listed', a: 'think', t: 0, in: all.map((a, j) => Object.assign(a, { job: tidy(list[j].goal, 80), now: '', duet: 1 })) };
  return i < 0 ? null : Object.assign(all[i], { goal: tidy(list[i].goal, 200), now: 'Not live. You set this status.', in: [] });
}
module.exports = { house, load, agents, FILE, STATES };

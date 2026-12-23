#!/usr/bin/env node
'use strict';
// Keeps the list of Claude Duet projects shown in the village. You set the status, because Duet can't report its own.
//   tools/duet.js "Trip plan"            add it (shown as not live)
//   tools/duet.js "Trip plan" working    or question, done, listed
//   tools/duet.js "Trip plan" --goal "Plan the June trip"
//   tools/duet.js "Trip plan" remove
//   tools/duet.js                        show the list
const fs = require('fs'), path = require('path'), { load, FILE, STATES } = require('../server/duet');
const av = process.argv.slice(2), gi = av.indexOf('--goal'), goal = gi >= 0 ? av.splice(gi, 2)[1] : undefined; let l = load();
const name = av[0], old = l.find(p => p.name === name) || {}, state = av[1] || old.state || 'listed', row = { name, state, since: av[1] || !old.since ? Date.now() : old.since, goal: goal === undefined ? old.goal : goal };
if (name) {
  if (state !== 'remove' && !STATES[state]) { console.error('Use: ' + Object.keys(STATES).join(', ') + ' or remove'); process.exit(1); }
  const i = l.findIndex(p => p.name === name); if (state === 'remove') l = l.filter(p => p.name !== name);
  else if (i >= 0) l[i] = row; else if (l.length >= 6) { console.error('The village has room for 6 Duet projects.'); process.exit(1); } else l.push(row);
  fs.mkdirSync(path.dirname(FILE), { recursive: true, mode: 0o700 }); fs.writeFileSync(FILE, JSON.stringify(l, null, 2) + '\n', { mode: 0o600 });
}
console.log(l.length ? l.map(p => `${p.name}: ${p.state}`).join('\n') : 'No Duet projects listed yet.');

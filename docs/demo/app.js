// Claude Village for webOS 1.4.5. Plain old JavaScript on purpose: the Pre's browser engine is from 2010.
(function () {
  var P = window.PalmSystem, C = window.VILLAGE_CONFIG || {}, q = location.search || '';
  var demo = /demo/.test(q), demoAt = (/at=(\d+)/.exec(q) || [])[1], t00 = +new Date() - ((/from=(\d+)/.exec(q) || [])[1] || 0) * 1000;
  function $(i) { return document.getElementById(i); }
  var g = $('view').getContext('2d'), art = new Image(), chars = {}, order = [], huts = {}, camX = 0, camGoal = 0, handUntil = 0, lastOk = 0, everOk = false, duet = 'unavailable', cardId = null, cardUntil = 0, frame = 0;
  var fpsN = 0, fpsT = +new Date();
  art.src = 'img/sprites.png';
  var abc = new Image(), said = {}; abc.src = 'img/letters.png'; abc.onload = function () { said = {}; };
  // color: 0 dark, 1 white, 2 soft blue. align: -1 left, 0 center.
  function text(c, t, x, y, big, color, align) {
    var z = big ? 16 : 8, i, k; t = String(t); if (!align) x -= Math.floor(t.length * z / 2);
    for (i = 0; i < t.length; i++) { k = t.charCodeAt(i) - 32; if (k > 0 && k < 95) c.drawImage(abc, k * z, big ? 24 + color * 16 : color * 8, z, z, x + i * z, y, z, z); }
  }
  var signs = new Image(), KIND = ['gear', 'web', 'python', 'phone', 'robot', 'book', 'chart', 'term', 'app', 'game', 'note']; signs.src = 'img/signs.png';
  function sign(c, who, x, y) { // a white plate with the project's favicon, or a drawing of what it is
    c.fillStyle = '#2b1f26'; c.fillRect(x - 15, y, 30, 28); c.fillStyle = '#f8f8f8'; c.fillRect(x - 13, y + 2, 26, 24);
    if (who.pic && who.pic.complete && who.pic.width) c.drawImage(who.pic, x - 11, y + 3, 22, 22); else { var k = 0, i; for (i = 0; i < KIND.length; i++) if (KIND[i] == who.i) k = i; c.drawImage(signs, k * 24, 0, 24, 24, x - 12, y + 2, 24, 24); }
  }
  function cut(t, n) { return t.length > n ? t.slice(0, n - 1) + '.' : t; }
  function write(id, lines) { // redraw a text box only when its words change: [text, x, y, big, color, align]
    var k = lines.join('|'), e = $(id), c, i; if (said[id] == k || !abc.complete) return; said[id] = k; c = e.getContext('2d'); c.clearRect(0, 0, e.width, e.height);
    for (i = 0; i < lines.length; i++) text(c, lines[i][0], lines[i][1], lines[i][2], lines[i][3], lines[i][4], lines[i][5]);
  }
  var ST = { stand: 0, walk: [1, 2], work: [3, 4], wave: [5, 6], sleep: [7, 8], dizzy: 9, jump: 10 };
  // Places: x is the middle, y is where feet go (one of three roads: 72, 136, 208), in half-size pixels.
  var PLACE = { read: [26, 72], web: [80, 72], run: [130, 72], tool: [146, 72], edit: [25, 136], plan: [38, 136] };
  var HUT = [[25, 208], [77, 208], [129, 208], [191, 136], [243, 136], [295, 136], [191, 208], [243, 208], [295, 208]];
  var FIRE = [[62, 124], [98, 124], [66, 136], [94, 136], [80, 138], [54, 134], [106, 134]], CROSS = [54, 104, 164, 216, 268];
  var DOING = { think: 'thinking', read: 'reading', edit: 'editing files', plan: 'planning', run: 'running stuff', web: 'on the web', team: 'leading a team', tool: 'using a tool' };

  var GUEST = { opencode: [9, 'OpenCode'], codex: [10, 'Codex'], muse: [11, 'Muse Code'], agy: [12, 'Antigravity'] };
  function helperRow(n, w) { return GUEST[w] ? GUEST[w][0] + 4 : /explor/i.test(n) ? 4 : /plan/i.test(n) ? 5 : /web|fetch|search|guide|docs/i.test(n) ? 6 : 7; }
  function hutFor(id) { var used = {}, k, i; if (huts[id] !== undefined) return huts[id]; for (k in huts) used[huts[k]] = 1; for (i = 0; i < 9; i++) if (!used[i]) return (huts[id] = i); return (huts[id] = 8); }
  function lane(y) { return y < 100 ? 72 : y < 170 ? 136 : 208; }
  function route(c, x, y) {
    var a = lane(c.y), b = lane(y), p = [], i, best = CROSS[0], d, m = 1e9;
    if (a != b) { for (i = 0; i < CROSS.length; i++) { d = Math.abs(c.x - CROSS[i]) + Math.abs(x - CROSS[i]); if (d < m) { m = d; best = CROSS[i]; } } p.push([c.x, a], [best, a], [best, b]); }
    else if (Math.abs(c.x - x) > 8) p.push([c.x, a], [x, a]);
    if (a != b) p.push([x, b]);
    p.push([x, y]); return p;
  }
  function spot(c, taken) {
    var k, i, h, x, y, base;
    if (c.s == 'done' || c.s == 'idle' || c.s == 'quiet' || c.s == 'error') { i = taken.fire || 0; taken.fire = i + 1; return FIRE[i % FIRE.length]; }
    if (c.s == 'listed') { h = HUT[hutFor(c.id)]; return [h[0], h[1]]; }
    k = PLACE[c.a] ? c.a : 'hut';
    if (k == 'hut') { h = HUT[hutFor(c.p || c.id)]; base = h; k = 'h' + (c.p || c.id); } else base = PLACE[k];
    i = taken[k] || 0; taken[k] = i + 1;
    x = base[0] + [0, 15, -15, 8, -8, 22, -22][i % 7]; y = base[1] + (i > 2 ? 5 : 0);
    return [Math.max(10, Math.min(310, x)), y];
  }
  function urgent(a) { return { ask: 5, error: 4, work: 3, done: 2, quiet: 1, idle: 0 }[a.s] || 0; }

  function apply(d) {
    var i, a, c, seen = {}, taken = {}, now = +new Date(), s, codes = 0;
    lastOk = now; everOk = true; duet = d.duet;
    for (i = 0; i < d.agents.length; i++) seen[d.agents[i].id] = 1; for (i in huts) if (!seen[i]) delete huts[i]; seen = {};
    for (i = 0; i < d.agents.length; i++) {
      a = d.agents[i]; seen[a.id] = 1; if (a.k == 'code' || a.s != 'listed') codes++;
      c = chars[a.id];
      if (!c) {
        s = HUT[hutFor(a.p || a.id)];
        c = chars[a.id] = { id: a.id, x: s[0], y: s[1], path: [], born: now, moved: 0, dir: 1 };
        c.row = a.k == 'duet' ? 8 : a.k == 'helper' ? helperRow(a.n, a.w) : GUEST[a.w] ? GUEST[a.w][0] : hutFor(a.id) % 4;
        if (a.p && chars[a.p]) { c.x = chars[a.p].x; c.y = lane(chars[a.p].y); }
      }
      c.i = a.i; if (a.pic && !c.pic && C.urls) { c.pic = new Image(); c.pic.src = C.urls[which % C.urls.length] + '/icon?k=' + C.key + '&id=' + a.id; }
      c.p = a.p; c.w = a.w; c.k = a.k; c.n = a.n; if (c.s != a.s) c.changed = now; c.s = a.s; c.a = a.a; c.t = a.t; c.at = now;
    }
    if (!codes) { seen.home = 1; if (!chars.home) chars.home = { id: 'home', x: 80, y: 138, path: [], row: 0, dir: 1, k: 'home' }; c = chars.home; c.s = 'idle'; c.n = 'Nobody working'; c.a = 'rest'; c.t = 0; c.at = now; }
    order = [];
    for (i in chars) if (seen[i]) order.push(chars[i]); else { delete chars[i]; delete huts[i]; }
    for (i = 0; i < order.length; i++) {
      c = order[i];
      if (c.s == 'ask') { c.path = c.path.slice(0, 0); continue; }       // stop right there and wave
      s = spot(c, taken);
      if (c.gx === s[0] && c.gy === s[1]) continue;
      if (c.gx !== undefined && now - c.moved < 3000 && c.s == 'work') continue; // finish the trip before changing plans
      c.gx = s[0]; c.gy = s[1]; c.moved = now; c.path = route(c, s[0], s[1]);
    }
    caption(); incoming(d);
  }
  function ago(s) { return s < 60 ? s + 's' : s < 3600 ? Math.floor(s / 60) + 'm' : Math.floor(s / 3600) + 'h ' + Math.floor(s % 3600 / 60) + 'm'; }
  function does(c) {
    if (c.k == 'home') return 'All is quiet';
    if (c.s == 'ask') return c.a == 'permission' ? 'needs your OK!' : 'has a question!';
    if (c.s == 'error') return 'hit an error!'; if (c.s == 'done') return 'is all done!'; if (c.s == 'quiet') return 'went quiet';
    if (c.s == 'idle') return 'is resting'; if (c.s == 'listed') return 'Duet: not live'; return DOING[c.a] || 'working';
  }
  function caption() {
    if (room) return;
    var i, c, top = null, n = { work: 0, ask: 0, rest: 0 };
    for (i = 0; i < order.length; i++) { c = order[i]; if (c.k == 'home') continue; if (c.s == 'work') n.work++; else if (c.s == 'ask') n.ask++; else n.rest++;
      if (!top || urgent(c) > urgent(top) || (urgent(c) == urgent(top) && c.k == 'code' && top.k != 'code')) top = c; }
    if (top) write('say', [[cut(top.n, 18), 2, 0, 1, 0, -1], [cut(does(top), 18), 2, 18, 1, 0, -1], [n.work + ' busy  ' + n.ask + ' need you  ' + n.rest + ' resting', 2, 37, 0, 2, -1]]);
    else write('say', [['Claude Village', 2, 0, 1, 0, -1], ['All is quiet', 2, 18, 1, 0, -1], ['Start Claude to wake it up', 2, 37, 0, 2, -1]]);
    $('bar').className = top && (top.s == 'ask' || top.s == 'error') ? top.s : '';
    if (+new Date() > handUntil && top) {
      if (top.s == 'ask' || top.s == 'error') camGoal = top.x > 160 ? 160 : 0;
      else { camGoal = 160; for (i = 0; i < order.length; i++) if ((order[i].gx || order[i].x) <= 160) camGoal = 0; }
    } else if (!top) camGoal = 0;
  }

  function bubble(x, y, txt, bg) {
    x = Math.round(x); y = Math.round(y);
    g.fillStyle = '#2b1f26'; g.fillRect(x - 15, y - 34, 30, 32); g.fillRect(x - 4, y - 3, 8, 7);
    g.fillStyle = bg; g.fillRect(x - 13, y - 32, 26, 28); g.fillRect(x - 2, y - 5, 4, 6);
    text(g, txt, x + 1, y - 26, 1, 0);
  }
  function fire() {
    var x = 160 - camX * 2, h = [22, 28, 24, 30][(frame >> 1) % 4]; if (x < -30) return;
    g.fillStyle = '#e8662c'; g.fillRect(x - 10, 216 - h + 8, 20, h - 8); g.fillRect(x - 5, 216 - h, 10, 10);
    g.fillStyle = '#ffd65c'; g.fillRect(x - 5, 216 - (h >> 1), 10, h >> 1);
  }
  function step(c, now) {
    var d, dx, dy, v = 2.6, f, moving = c.path.length > 0;
    if (moving) {
      d = c.path[0]; dx = d[0] - c.x; dy = d[1] - c.y; if (dx) c.dir = dx > 0 ? 1 : -1;
      if (Math.abs(dx) <= v && Math.abs(dy) <= v) { c.x = d[0]; c.y = d[1]; c.path.shift(); }
      else { if (Math.abs(dx) > v) c.x += dx > 0 ? v : -v; else c.x = d[0]; if (Math.abs(dy) > v) c.y += dy > 0 ? v : -v; else c.y = d[1]; }
      return ST.walk[(frame >> 1) & 1];
    }
    f = (frame >> 2) & 1;
    if (c.s == 'ask') return ST.wave[f]; if (c.s == 'error') return ST.dizzy;
    if (c.s == 'done') return now - (c.changed || 0) < 8000 && f ? ST.jump : ST.stand;
    if (c.s == 'idle' || c.s == 'quiet' || c.s == 'listed') return ST.sleep[(frame >> 3) & 1];
    if (c.a == 'think') return ST.stand; return ST.work[f];
  }
  // ---------- inside a house ----------
  var room = null, roomArt = new Image(), SPOT = [[160, 296], [62, 336], [258, 336], [112, 376], [208, 376], [62, 402], [258, 402]]; roomArt.src = 'img/room.png';
  function wrap(t, n, max) { var o = [], w = String(t).split(' '), l = '', i; for (i = 0; i < w.length; i++) { while (w[i].length > n) { if (l) { o.push(l); l = ''; } o.push(w[i].slice(0, n)); w[i] = w[i].slice(n); } if ((l + ' ' + w[i]).length > n && l) { o.push(l); l = w[i]; } else l = l ? l + ' ' + w[i] : w[i]; } if (l) o.push(l); if (o.length > max) { o = o.slice(0, max); o[max - 1] = o[max - 1].slice(0, n - 3) + '...'; } return o; }
  function enter(id) { room = { id: id, at: +new Date(), pick: null, d: null, tries: 0 }; cardId = null; $('card').style.display = 'none'; said.room = ''; look(); }
  function leave() { room = null; $('room').style.display = 'none'; $('world').style.display = 'block'; caption(); }
  function furnish(r, d) { if (room !== r) return; if (d) { r.d = d; r.tries = 0; } else if (++r.tries > 2) return leave(); board(); }
  function look() {
    var r = room, x, done = false; if (!r) return; function next() { setTimeout(function () { if (room === r) look(); }, 2000); }
    if (demo) { furnish(r, VILLAGE_DEMO.house(r.id, VILLAGE_DEMO(demoAt ? +demoAt : (+new Date() - t00) / 1000))); return next(); }
    if (!C.urls || !C.approveKey) return leave();
    x = new XMLHttpRequest(); function end(d) { if (done) return; done = true; furnish(r, d); next(); } setTimeout(function () { end(null); }, 4000);
    x.onreadystatechange = function () { if (x.readyState != 4 || done) return; var d = null; if (x.status == 200) try { d = VILLAGE_SIGN.open(C.approveKey, JSON.parse(x.responseText)); } catch (e) {} end(d); };
    try { x.open('GET', C.urls[which % C.urls.length] + '/house?k=' + C.key + '&id=' + r.id + '&_=' + (+new Date()), true); x.send(null); } catch (e) { end(null); }
  }
  function board() { // the notice at the top: who, goal, status
    var d = room.d, e = $('room'), c, i, g1, n1, k; e.style.display = 'block'; if (!d) return; k = JSON.stringify([d.n, d.goal, d.now, d.s, d.a, Math.floor(d.t / 60), chars[room.id] && chars[room.id].pic && chars[room.id].pic.complete]);
    if (said.room != k) { said.room = k; c = e.getContext('2d'); c.fillStyle = '#5078b8'; c.fillRect(0, 0, 320, 140); c.fillStyle = '#f8f8f8'; c.fillRect(4, 4, 312, 132);
      if (chars[room.id]) sign(c, chars[room.id], 268, 8); text(c, cut(d.n, 15), 12, 10, 1, 0, -1); text(c, 'x', 292, 10, 1, 2, -1); text(c, 'GOAL', 12, 34, 0, 2, -1); g1 = wrap(d.goal || 'I will know at your next message.', 36, 3); for (i = 0; i < g1.length; i++) text(c, g1[i], 12, 47 + i * 11, 0, 0, -1);
      text(c, 'STATUS', 12, 85, 0, 2, -1); text(c, cut(does(d).replace('!', '') + (d.s == 'listed' ? '' : ', ' + ago(d.t < 60 ? d.t : Math.floor(d.t / 60) * 60)), 36), 12, 98, 0, 0, -1); n1 = d.now ? wrap(d.now, 36, 2) : []; for (i = 0; i < n1.length; i++) text(c, n1[i], 12, 109 + i * 11, 0, 0, -1); }
    var p = null, l = d['in']; for (i = 0; i < l.length; i++) if (l[i].id == room.pick) p = l[i];
    if (p) { g1 = wrap(p.job || p.now || 'No details yet', 36, 2); write('say', [[cut(p.n, 18), 2, 0, 1, 0, -1], [p.duet && p.s == 'listed' ? 'Not live' : cut(does(p).replace('!', '') + ', ' + ago(p.t), 36), 2, 18, 0, 0, -1], [g1[0], 2, 28, 0, 2, -1], [g1[1] || '', 2, 38, 0, 2, -1]]); }
    else write('say', [[cut(d.n, 18), 2, 0, 1, 0, -1], [(GUEST[d.w] ? GUEST[d.w][1] : room.id.indexOf('duet') ? 'Claude Code' : 'Claude Duet') + (d.m ? ': ' + cut(d.m, 18) : '') + (d.local ? ' at home' : ''), 2, 18, 0, 2, -1], [l.length ? l.length + (l.length == 1 ? ' helper here. Tap to ask.' : ' helpers here. Tap one.') : 'No helpers here right now', 2, 28, 0, 0, -1], ['Tap the door to go back out', 2, 38, 0, 2, -1]]);
    $('bar').className = d.s == 'ask' || d.s == 'error' ? d.s : '';
  }
  function person(row, a, p, now) {
    var f = (frame >> 2) & 1, h = a.s == 'ask' ? ST.wave[f] : a.s == 'error' ? ST.dizzy : a.s == 'done' ? ST.stand : a.s == 'work' ? (a.a == 'think' ? ST.stand : ST.work[f]) : ST.sleep[(frame >> 3) & 1];
    if (room.pick == a.id && a.id) { g.fillStyle = '#f8d058'; g.fillRect(p[0] - 5, p[1] - 52 + f * 3, 10, 6); g.fillRect(p[0] - 2, p[1] - 46 + f * 3, 4, 4); }
    g.drawImage(art, h * 40, row * 40, 40, 40, p[0] - 20, p[1] - 36, 40, 40); if (a.s == 'ask') bubble(p[0], p[1] - 36, a.a == 'permission' ? '!' : '?', '#fff');
  }
  function drawRoom(now) {
    var d = room.d, i, k = chars[room.id]; $('world').style.display = 'none'; g.fillStyle = '#2b1f26'; g.fillRect(0, 0, 320, 440); g.drawImage(roomArt, 0, 140); if (!d) return text(g, 'Knocking...', 160, 300, 1, 1);
    person(k ? k.row : GUEST[d.w] ? GUEST[d.w][0] : 8, d, SPOT[0], now); for (i = 0; i < d['in'].length; i++) person(d['in'][i].duet ? 8 : helperRow(d['in'][i].n, d.w), d['in'][i], SPOT[i + 1], now);
    if (now - room.at > 90000) leave();
  }
  function tapRoom(p) {
    var i, l = room.d ? room.d['in'] : [], s; room.at = +new Date(); if ((p.y < 40 && p.x > 270) || (p.y > 384 && p.y < 424 && p.x > 130 && p.x < 190) || !room.d) return leave();
    room.pick = null; for (i = 0; i < l.length; i++) { s = SPOT[i + 1]; if (Math.abs(p.x - s[0]) < 26 && p.y > s[1] - 44 && p.y < s[1] + 10) room.pick = l[i].id; } board();
  }

  function draw() {
    var now = +new Date(), i, c, f, x, y, s, k, crowd = 0, labels = [];
    frame++; fpsN++; if (!(frame % 6)) $('tri').style.visibility = frame % 12 ? 'hidden' : 'visible';
    if (room) { if (!demo && now - lastOk > 10000) leave(); else { drawRoom(now); return setTimeout(draw, Math.max(10, 83 - (+new Date() - now))); } }
    if (camX != camGoal && !drag) { camX += (camGoal - camX) * 0.35; if (Math.abs(camGoal - camX) < 1) camX = camGoal; }
    $('world').style.webkitTransform = $('world').style.transform = 'translate(' + Math.round(-camX * 2) + 'px,0px)';
    g.clearRect(0, 0, 320, 440); fire();
    order.sort(function (a, b) { return a.y - b.y; });
        for (k in huts) if (chars[k]) { s = HUT[huts[k]]; x = Math.round((s[0] - camX) * 2); y = s[1] * 2 - 118; if (x < -60 || x > 380) continue;
      f = cut(chars[k].n, 11);
      g.fillStyle = '#2b1f26'; g.fillRect(x - 48, y - 5, 96, 18); g.fillStyle = '#f8f8f8'; g.fillRect(x - 46, y - 3, 92, 14); text(g, f, x, y, 0, 0); sign(g, chars[k], x, y + 14); }
    x = Math.round((135 - camX) * 2);
    if (x > -40) { g.globalAlpha = .55; g.drawImage(art, ST.sleep[(frame >> 3) & 1] * 40, 320, 40, 40, x - 20, 232, 40, 40); g.globalAlpha = 1; text(g, 'no status', x, 274, 0, 0); }
    for (i = 0; i < order.length; i++) {
      c = order[i];
      if (i >= 14 && c.s != 'ask' && c.s != 'error') { crowd++; continue; }
      f = step(c, now); x = Math.round((c.x - camX) * 2); y = Math.round(c.y * 2); if (x < -30 || x > 350) continue;
      g.drawImage(art, f * 40, c.row * 40, 40, 40, x - 20, y - 36, 40, 40);
      if (c.s == 'done' && now - c.changed < 8000) for (s = 0; s < 10; s++) { g.fillStyle = ['#f86058', '#58a8f0', '#f8d058', '#60b860', '#b070d8'][s % 5]; g.fillRect(x - 28 + (s * 23) % 56, y - 62 + (s * 17 + frame * 4) % 56, 4, 4); } // confetti
      if (c.s == 'ask' || c.s == 'error') labels.push(c);
      else if (!c.path.length && (c.s == 'idle' || c.s == 'quiet' || c.s == 'listed')) { text(g, 'z', x + 16 + ((frame >> 3) & 1) * 3, y - 36 - ((frame >> 3) & 1) * 5, 0, 1); }
      else if (!c.path.length && c.s == 'work' && (c.a == 'think' || c.a == 'team')) { g.fillStyle = '#fff'; for (s = 0; s <= ((frame >> 2) % 3); s++) g.fillRect(x - 9 + s * 8, y - 48, 5, 5); }
    }
    for (i = 0; i < labels.length; i++) { c = labels[i]; bubble((c.x - camX) * 2, c.y * 2 - 36 - ((frame >> 1) & 1) * 4, c.s == 'error' ? 'x' : c.a == 'permission' ? '!' : '?', c.s == 'error' ? '#f0a59c' : c.a == 'permission' ? '#ffd65c' : '#fff'); }
    if (labels.length && labels[0].s == 'ask' && (frame >> 3) & 1) { g.strokeStyle = '#f2b632'; g.lineWidth = 8; g.strokeRect(4, 4, 312, 412); }
    if (crowd) { g.fillStyle = '#2b1f26'; g.fillRect(250, 6, 64, 20); text(g, '+' + crowd + ' more', 282, 12, 0, 1); }
    if (!demo) { i = now - lastOk > 10000; $('off').style.display = i ? 'block' : 'none'; if (i) { $('bar').className = ''; write('say', [['Mac offline', 2, 0, 1, 0, -1]]); write('offc', [[everOk ? 'Lost your Mac' : 'Finding your Mac', 156, 4, 1, 1], [C.urls ? 'Is it awake and on this network?' : 'No address yet: run deploy.sh', 156, 34, 0, 1]]); } }
    if (cardId && (now > cardUntil || !chars[cardId])) { cardId = null; $('card').style.display = 'none'; }
    if (now - fpsT > 60000) { if (P) console.error('VILLAGE fps=' + Math.round(fpsN * 10000 / (now - fpsT)) / 10 + ' agents=' + order.length + ' online=' + (now - lastOk < 10000)); fpsN = 0; fpsT = now; }
    setTimeout(draw, Math.max(10, 83 - (+new Date() - now)));   // about 12 pictures a second: right for pixel art, easy on the battery
  }

  var which = 0;
  function poll() {
    if (demo) { apply(VILLAGE_DEMO(demoAt ? +demoAt : (+new Date() - t00) / 1000)); return setTimeout(poll, 500); }
    if (!C.urls || !C.urls.length) return setTimeout(poll, 2000);
    var x = new XMLHttpRequest(), done = false, u = C.urls[which % C.urls.length];
    function end(ok) { if (done) return; done = true; clearTimeout(timer); if (!ok) which++; setTimeout(poll, 1000); }
    var timer = setTimeout(function () { end(false); try { x.abort(); } catch (e) {} }, 4000);
    x.onreadystatechange = function () { if (x.readyState != 4 || done) return; var ok = false; if (x.status == 200) try { apply(JSON.parse(x.responseText)); ok = true; } catch (e) { console.error('VILLAGE ' + e); } end(ok); };
    try { x.open('GET', u + '/state?k=' + C.key + '&_=' + (+new Date()), true); x.send(null); } catch (e) { end(false); }
  }

  // ---------- answering permission requests ----------
  var ask = null, hidden = {}, armed = 0, note = '';
  function incoming(d) {
    var a = d.demoAsk || null, s = d.ask, now = +new Date();
    if (s && C.approveKey) { if (ask && ask.id == s.id) return; if (!hidden[s.id]) { a = VILLAGE_SIGN.open(C.approveKey, s); if (a) a.id = s.id; else hidden[s.id] = 1; } }
    if (a && hidden[a.id]) a = null;
    if (a && ask && a.id == ask.id) return;
    if (!a && !ask) return;
    ask = a; armed = 0; note = ''; if (ask) ask.at = now; panel();
    if (ask) setTimeout(panel, 1300);
  }
  function button(c, x, color, label) { c.fillStyle = '#2b1f26'; c.fillRect(x, 412, 146, 60); c.fillStyle = color; c.fillRect(x + 4, 416, 138, 52); text(c, label, x + 73, 434, 1, 1); }
  function panel() {
    var e = $('askp'), c = e.getContext('2d'), i, y = 74, l, r; e.style.display = ask ? 'block' : 'none'; if (!ask) return;
    c.fillStyle = '#e89018'; c.fillRect(0, 0, 320, 480); c.fillStyle = '#f8f8f8'; c.fillRect(5, 5, 310, 470);
    text(c, cut(ask.n, 16), 14, 14, 1, 0, -1); text(c, 'x', 292, 14, 1, 2, -1); text(c, 'wants to use ' + cut(ask.tool, 22), 14, 38, 0, 0, -1);
    c.fillStyle = '#b8d0f0'; c.fillRect(14, 54, 292, 2);
    l = ask.text.split('\n');
    for (i = 0; i < l.length; i++) { r = l[i]; do { text(c, r.slice(0, 36), 16, y - 10, 0, 0, -1); r = r.slice(36); y += 11; } while (r.length); }
    if (note) text(c, note, 160, 396, 0, 2);
    else if (!ask.full) text(c, 'Too long to show. OK it on your Mac.', 160, 396, 0, 2);
    var on = +new Date() - ask.at > 1200 && !ask.sent;
    button(c, 10, on ? '#d04838' : '#b8b8c0', 'No');
    if (ask.full) button(c, 164, !on ? '#b8b8c0' : armed ? '#e89018' : '#48a058', armed ? 'Sure?' : 'OK');
  }
  function answer(d) {
    var id = ask.id, x, over = false; ask.sent = 1; note = 'Sending...'; panel();
    if (demo) { hidden[id] = 1; ask = null; return panel(); }
    function fail(t) { if (over) return; over = true; if (ask && ask.id == id) { ask.sent = 0; armed = 0; note = t; panel(); } }
    x = new XMLHttpRequest(); x.onreadystatechange = function () { if (x.readyState != 4 || over) return; if (x.status == 200) { over = true; hidden[id] = 1; if (ask && ask.id == id) ask = null; panel(); } else fail(x.status == 409 ? 'Already answered' : 'Did not get through. Try again.'); };
    setTimeout(function () { fail('Did not get through. Try again.'); }, 5000);
    try { x.open('POST', C.urls[which % C.urls.length] + '/answer?k=' + C.key + '&id=' + id + '&d=' + d + '&sig=' + VILLAGE_SIGN.answer(C.approveKey, id, d), true); x.send(''); } catch (e) { fail('Did not get through. Try again.'); }
  }
  function tapAsk(p) {
    if (p.y < 40 && p.x > 270) { hidden[ask.id] = 1; ask = null; return panel(); }   // put it away, answer on the Mac
    if (p.y < 408 || ask.sent || +new Date() - ask.at < 1200) return;
    if (p.x < 160) return answer('deny');
    if (!ask.full) return;
    if (armed && +new Date() - armed > 300) return answer('allow');
    if (!armed) { armed = +new Date(); panel(); setTimeout(function () { if (ask && armed && +new Date() - armed > 3900 && !ask.sent) { armed = 0; panel(); } }, 4000); }
  }

  // Swipe to look around, tap a character to read its card.
  var drag = null;
  function pt(e) { var t = e.touches && e.touches[0] || e.changedTouches && e.changedTouches[0] || e, r = $('stage').getBoundingClientRect ? $('stage').getBoundingClientRect() : { left: 0, top: 0, width: 320 }; var z = 320 / (r.width || 320); return { x: (t.clientX - r.left) * z, y: (t.clientY - r.top) * z }; }
  function down(e) { var p = pt(e); if (ask) { tapAsk(p); return; } if (room) { tapRoom(p); return; } drag = { x: p.x, y: p.y, cam: camX, moved: false }; }
  function move(e) { if (!drag) return; var p = pt(e), d = p.x - drag.x; if (Math.abs(d) > 10) drag.moved = true; if (drag.moved) { camX = Math.max(0, Math.min(160, drag.cam - d / 2)); handUntil = +new Date() + 20000; } if (e.preventDefault) e.preventDefault(); }
  function lift(e) {
    if (!drag) return; var d = drag, i, c, best = null, m = 34, r; drag = null;
    if (d.moved) { camGoal = camX > d.cam ? (camX - d.cam > 25 ? 160 : 0) : (d.cam - camX > 25 ? 0 : 160); return; }
    if (cardId) { cardId = null; $('card').style.display = 'none'; return; }
    for (i = 0; i < order.length; i++) { c = order[i]; r = Math.abs((c.x - camX) * 2 - d.x) + Math.abs(c.y * 2 - 16 - d.y); if (r < m) { m = r; best = c; } }
    if (!best || m > 22) { // no character right there: is it a house?
      if (Math.abs((135 - camX) * 2 - d.x) < 46 && d.y > 154 && d.y < 256) return enter('duet');
      for (i in huts) if (chars[i] && chars[i].k != 'helper' && Math.abs((HUT[huts[i]][0] - camX) * 2 - d.x) < 48 && d.y > HUT[huts[i]][1] * 2 - 124 && d.y < HUT[huts[i]][1] * 2 - 18) return enter(i);
    }
    if (!best) return;
    cardId = best.id; cardUntil = +new Date() + 10000; var k = $('card'), l = [[cut(best.n, 15), 0, 0, 1, 0, -1], [cut(does(best), 15), 0, 22, 1, 0, -1]], n = 0;
    if (GUEST[best.w] && !best.p) l.push([GUEST[best.w][1], 0, 66, 0, 2, -1]);
    if (best.k == 'duet') l.push(['Claude Duet. You set this.', 0, 66, 0, 2, -1]);
    if (best.k != 'home' && best.s != 'listed') l.push(['For ' + ago(best.t), 0, 50, 0, 2, -1]); if (best.p && chars[best.p]) l.push([cut('Helping ' + chars[best.p].n, 31), 0, 66, 0, 2, -1]);
    for (i = 0; i < order.length; i++) if (order[i].p == best.id) n++; if (n) l.push([n + (n == 1 ? ' helper' : ' helpers') + ' out working', 0, 66, 0, 2, -1]);
    write('cardc', l); k.style.display = 'block';
  }
  var S = $('stage'), touch = !P && 'ontouchstart' in window;
  S.addEventListener(touch ? 'touchstart' : 'mousedown', down, false); S.addEventListener(touch ? 'touchmove' : 'mousemove', move, false); S.addEventListener(touch ? 'touchend' : 'mouseup', lift, false);

  // The Mac can hand messages straight to the running app over USB.
  function usb(raw) { try { var m = typeof raw == 'string' ? JSON.parse(raw || '{}') : raw || {}; if (m.demo !== undefined) { demo = !!m.demo; demoAt = m.at; t00 = +new Date(); } if (m.urls) C.urls = m.urls; if (m.state) apply(m.state); if (m.enter) enter(m.enter); if (m.pick && room) { room.pick = m.pick; board(); } if (m.cam !== undefined) { camGoal = m.cam; handUntil = +new Date() + 20000; } } catch (e) { console.error('VILLAGE usb ' + e); } }
  window.Mojo = { relaunch: function () { usb(P && P.launchParams); return true; } };
  function start() {
    if (P) { P.stageReady(); try { P.enableFullScreenMode(true); } catch (e) {} try { P.setWindowProperties({ blockScreenTimeout: true }); } catch (e) {} usb(P.launchParams); }
    lastOk = +new Date() - 7000; draw(); poll();
  }
  window.onload = start;
})();

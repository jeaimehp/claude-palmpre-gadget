// A made-up day in the village, used for the website and for photos. No real project names.
var VILLAGE_DEMO = (function () {
  var kinds = { a: 'robot', b: 'web', c: 'gear' }, day = 64, sess = [['a', 'weather-bot'], ['b', 'garden-site'], ['c', 'robot-arm']];
  // [from second, to second, id, parent, name, state, activity]
  var plan = [
    [0, 6, 'a', '', '', 'work', 'think'], [6, 14, 'a', '', '', 'work', 'read'], [14, 26, 'a', '', '', 'work', 'team'], [26, 36, 'a', '', '', 'work', 'edit'], [36, 46, 'a', '', '', 'work', 'run'], [46, 54, 'a', '', '', 'done', 'rest'], [54, 64, 'a', '', '', 'idle', 'rest'],
    [0, 12, 'b', '', '', 'work', 'edit'], [12, 20, 'b', '', '', 'work', 'run'], [20, 34, 'b', '', '', 'ask', 'question'], [34, 48, 'b', '', '', 'work', 'web'], [48, 64, 'b', '', '', 'ask', 'permission'],
    [0, 24, 'c', '', '', 'idle', 'rest'], [24, 40, 'c', '', '', 'work', 'read'], [40, 52, 'c', '', '', 'work', 'edit'], [52, 58, 'c', '', '', 'error', 'rest'], [58, 64, 'c', '', '', 'done', 'rest'],
    [15, 38, 'h1', 'a', 'Explore', 'work', 'read'], [16, 42, 'h2', 'a', 'web-fetch', 'work', 'web'], [17, 34, 'h3', 'a', 'Plan', 'work', 'edit'], [18, 44, 'h4', 'a', 'general-purpose', 'work', 'run']];
  var about = { a: ['Build a bot that texts me the weather every morning', 'Compare weather services'], b: ['Give the garden site a new spring page', 'Check the page on a small screen'], c: ['Teach the robot arm to stack blocks', 'Read the servo notes'] };
  var jobs = { h1: 'Find where forecasts are parsed', h2: 'Read the weather service docs', h3: 'Plan the morning schedule', h4: 'Run the message tests' };
  function house(id, d) { var i, a, me = null, l = []; for (i = 0; i < d.agents.length; i++) { a = d.agents[i]; if (a.id == id) me = a; if (a.p == id) l.push({ id: a.id, n: a.n, job: jobs[a.id], now: '', s: a.s, a: a.a, t: a.t }); }
    if (id == 'duet' || id == 'duet1') return { n: id == 'duet' ? 'Claude Duet' : 'trip-plan', goal: 'Plan the June road trip', now: 'Not live. You set this status.', s: 'listed', a: 'think', t: 0, 'in': [] };
    return me && about[id] ? { n: me.n, goal: about[id][0], now: about[id][1], s: me.s, a: me.a, t: me.t, 'in': l } : null; }
  function day_(sec) {
    var t = sec % day, out = [], i, j, p, n;
    for (i = 0; i < plan.length; i++) { p = plan[i]; if (t < p[0] || t >= p[1]) continue; n = p[4]; for (j = 0; j < 3; j++) if (sess[j][0] == p[2]) n = sess[j][1];
      out.push({ id: p[2], p: p[3], i: kinds[p[2]], k: p[3] ? 'helper' : 'code', n: n, s: p[5], a: p[6], t: Math.floor(t - p[0]) }); }
    out.push({ id: 'duet1', k: 'duet', i: 'note', n: 'trip-plan', s: 'listed', a: 'think', t: 0 });
    return { v: 1, agents: out, duet: 'unavailable', demoAsk: t >= 50 && t < 64 ? { id: 'd' + Math.floor(sec / day), n: 'garden-site', tool: 'Bash', text: 'command: npm run publish-site\ndescription: Put the new garden page online', full: true } : null };
  }
  day_.house = house; return day_;
})();

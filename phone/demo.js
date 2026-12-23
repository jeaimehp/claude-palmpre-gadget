// A made-up day in the village, used for the website and for photos. No real project names.
var VILLAGE_DEMO = (function () {
  var day = 64, sess = [['a', 'weather-bot'], ['b', 'garden-site'], ['c', 'robot-arm']];
  // [from second, to second, id, parent, name, state, activity]
  var plan = [
    [0, 6, 'a', '', '', 'work', 'think'], [6, 14, 'a', '', '', 'work', 'read'], [14, 26, 'a', '', '', 'work', 'team'], [26, 36, 'a', '', '', 'work', 'edit'], [36, 46, 'a', '', '', 'work', 'run'], [46, 54, 'a', '', '', 'done', 'rest'], [54, 64, 'a', '', '', 'idle', 'rest'],
    [0, 12, 'b', '', '', 'work', 'edit'], [12, 20, 'b', '', '', 'work', 'run'], [20, 34, 'b', '', '', 'ask', 'question'], [34, 48, 'b', '', '', 'work', 'web'], [48, 64, 'b', '', '', 'ask', 'permission'],
    [0, 24, 'c', '', '', 'idle', 'rest'], [24, 40, 'c', '', '', 'work', 'read'], [40, 52, 'c', '', '', 'work', 'edit'], [52, 58, 'c', '', '', 'error', 'rest'], [58, 64, 'c', '', '', 'done', 'rest'],
    [15, 38, 'h1', 'a', 'Explore', 'work', 'read'], [16, 42, 'h2', 'a', 'web-fetch', 'work', 'web'], [17, 34, 'h3', 'a', 'Plan', 'work', 'edit'], [18, 44, 'h4', 'a', 'general-purpose', 'work', 'run']];
  return function (sec) {
    var t = sec % day, out = [], i, j, p, n;
    for (i = 0; i < plan.length; i++) { p = plan[i]; if (t < p[0] || t >= p[1]) continue; n = p[4]; for (j = 0; j < 3; j++) if (sess[j][0] == p[2]) n = sess[j][1];
      out.push({ id: p[2], p: p[3], k: p[3] ? 'helper' : 'code', n: n, s: p[5], a: p[6], t: Math.floor(t - p[0]) }); }
    return { v: 1, agents: out, duet: 'unavailable' };
  };
})();

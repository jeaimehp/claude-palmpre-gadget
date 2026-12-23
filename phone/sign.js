// SHA-256 signing for a browser with no crypto of its own. Matches server/approve.js.
var VILLAGE_SIGN = (function () {
  var K = [], H0 = [], n = 2, i, p; function frac(x) { return ((x - Math.floor(x)) * 4294967296) | 0; }
  while (K.length < 64) { for (p = true, i = 2; i * i <= n; i++) if (n % i == 0) { p = false; break; } if (p) { if (H0.length < 8) H0.push(frac(Math.pow(n, 1 / 2))); K.push(frac(Math.pow(n, 1 / 3))); } n++; }
  function hex(s) { var o = '', i, h; for (i = 0; i < s.length; i++) { h = s.charCodeAt(i).toString(16); o += h.length < 2 ? '0' + h : h; } return o; }
  function raw(h) { var o = '', i; for (i = 0; i < h.length; i += 2) o += String.fromCharCode(parseInt(h.substr(i, 2), 16)); return o; }
  function sha(s) { // binary string in, binary string out
    var w = [], h = H0.slice(0), l = s.length, i, j, a, t1, t2, x, y, W = []; for (i = 0; i < l; i++) w[i >> 2] |= s.charCodeAt(i) << (24 - (i % 4) * 8);
    w[l >> 2] |= 0x80 << (24 - (l % 4) * 8); j = ((l + 8 >> 6) << 4) + 15; for (i = 0; i <= j; i++) w[i] = w[i] | 0; w[j] = l * 8;
    function r(v, k) { return (v >>> k) | (v << (32 - k)); }
    for (i = 0; i < w.length; i += 16) { a = h.slice(0);
      for (j = 0; j < 64; j++) { if (j < 16) W[j] = w[i + j]; else { x = W[j - 15]; y = W[j - 2]; W[j] = (W[j - 16] + (r(x, 7) ^ r(x, 18) ^ (x >>> 3)) + W[j - 7] + (r(y, 17) ^ r(y, 19) ^ (y >>> 10))) | 0; }
        t1 = (a[7] + (r(a[4], 6) ^ r(a[4], 11) ^ r(a[4], 25)) + ((a[4] & a[5]) ^ (~a[4] & a[6])) + K[j] + W[j]) | 0; t2 = ((r(a[0], 2) ^ r(a[0], 13) ^ r(a[0], 22)) + ((a[0] & a[1]) ^ (a[0] & a[2]) ^ (a[1] & a[2]))) | 0;
        a = [(t1 + t2) | 0, a[0], a[1], a[2], (a[3] + t1) | 0, a[4], a[5], a[6]]; }
      for (j = 0; j < 8; j++) h[j] = (h[j] + a[j]) | 0; }
    var o = ''; for (i = 0; i < 8; i++) for (j = 24; j >= 0; j -= 8) o += String.fromCharCode((h[i] >>> j) & 255); return o;
  }
  function hmac(k, m) { var a = '', b = '', i, c; if (k.length > 64) k = sha(k); for (i = 0; i < 64; i++) { c = i < k.length ? k.charCodeAt(i) : 0; a += String.fromCharCode(c ^ 54); b += String.fromCharCode(c ^ 92); } return hex(sha(b + sha(a + m))); }
  return { hmac: hmac,
    open: function (key, s) { // check the signature first, then unscramble
      if (!s || hmac(hmac(key, 'mac'), s.id + '|' + s.box) !== s.mac) return null; var k = hmac(key, 'enc'), b = raw(s.box), o = '', i, z = ''; for (i = 0; i < b.length; i++) { if (i % 32 == 0) z = raw(hmac(k, s.id + '|' + i / 32)); o += String.fromCharCode(b.charCodeAt(i) ^ z.charCodeAt(i % 32)); } return JSON.parse(o); },
    answer: function (key, id, d) { return hmac(hmac(key, 'answer'), id + '|' + d); } };
})();

'use strict';
// Lets the phone answer Claude Code permission requests. The approve key reaches the phone over USB and is never sent
// on the network. Requests are encrypted (HMAC-SHA256 in counter mode) then signed; answers are signed for one request only.
const crypto = require('crypto');
const COLS = 36, ROWS = 28;
const mac = (k, s) => crypto.createHmac('sha256', k).update(s).digest('hex');
const keys = k => ({ enc: mac(k, 'enc'), mac: mac(k, 'mac'), ans: mac(k, 'answer') });
const plain = s => String(s).replace(/\r?\n/g, '\n').replace(/[^\n\x20-\x7e]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const rows = t => t.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / COLS)), 0);

function seal(k, id, obj) {
  const ks = keys(k), p = Buffer.from(JSON.stringify(obj), 'ascii'), out = Buffer.alloc(p.length);
  for (let i = 0; i < p.length; i += 32) { const s = Buffer.from(mac(ks.enc, id + '|' + i / 32), 'hex'); for (let j = 0; j < 32 && i + j < p.length; j++) out[i + j] = p[i + j] ^ s[j]; }
  const box = out.toString('hex'); return { id, box, mac: mac(ks.mac, id + '|' + box) };
}
function describe(e) {
  const i = e.tool_input && typeof e.tool_input === 'object' ? e.tool_input : {}, shown = [];
  // Every input is listed, the command first, so nothing about the request is hidden.
  for (const k of Object.keys(i).sort((a, b) => (b === 'command') - (a === 'command'))) shown.push(plain(k) + ': ' + plain(typeof i[k] === 'string' ? i[k] : JSON.stringify(i[k])));
  let text = shown.join('\n'); const full = rows(text) <= ROWS;
  if (!full) text = text.slice(0, COLS * ROWS);
  return { tool: plain(e.tool_name).slice(0, 60), text, full };
}
class Desk {
  constructor(key) { this.key = key; this.waiting = new Map(); }
  ask(e, name, done) {
    const id = crypto.randomBytes(16).toString('hex'), d = describe(e);
    this.waiting.set(id, { done, full: d.full, sealed: seal(this.key, id, Object.assign({ n: name }, d)) });
    return () => this.waiting.delete(id);
  }
  next() { const w = this.waiting.values().next().value; return w ? w.sealed : undefined; }
  answer(id, d, sig) {
    const w = this.waiting.get(id), good = mac(keys(this.key).ans, id + '|' + d);
    if (!w || !/^(allow|deny)$/.test(d) || typeof sig !== 'string' || sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return false;
    if (d === 'allow' && !w.full) return false;
    this.waiting.delete(id); w.done(d); return true;
  }
}
module.exports = { Desk, seal, describe, mac, keys };

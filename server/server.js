#!/usr/bin/env node
'use strict';
// Status server. Hooks post to it from this Mac only; the phone reads /state with a secret key.
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const { World } = require('./state');
const DIR = process.env.GADGET_HOME || path.join(os.homedir(), '.config', 'claude-palmpre-gadget');
const CONF = path.join(DIR, 'config.json');

function config() {
  try { return JSON.parse(fs.readFileSync(CONF, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const c = { port: 8787, key: crypto.randomBytes(18).toString('hex'), hideNames: false };
  fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
  fs.writeFileSync(CONF, JSON.stringify(c, null, 2) + '\n', { mode: 0o600 });
  return c;
}
const bare = a => String(a || '').replace(/^::ffff:/, '');
const isLocal = a => a === '127.0.0.1' || a === '::1';
const isHome = a => isLocal(a) || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(a);
const same = (a, b) => { const h = x => crypto.createHash('sha256').update(String(x)).digest(); return crypto.timingSafeEqual(h(a), h(b)); };

function create(conf, world) {
  let lastPhone = 0;
  const server = http.createServer((req, res) => {
    const from = bare(req.socket.remoteAddress), url = new URL(req.url, 'http://x');
    const send = (code, body) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(body === undefined ? '' : JSON.stringify(body)); };
    if (!isHome(from)) return req.socket.destroy();
    if (req.method === 'POST' && url.pathname === '/event') {
      // The custom header can't be sent by a web page without a CORS check, which this server never approves.
      if (!isLocal(from) || req.headers['x-gadget'] !== '1' || req.headers.origin) return send(403);
      let size = 0; const parts = [];
      req.on('data', d => { size += d.length; if (size <= 8e6) parts.push(d); });
      req.on('end', () => { if (size > 8e6) return send(413); let ok = false; try { ok = world.event(JSON.parse(Buffer.concat(parts))); } catch (e) { /* bad JSON */ } send(ok ? 204 : 400); });
      return;
    }
    if (req.method === 'GET' && url.pathname === '/state') {
      if (!same(url.searchParams.get('k') || '', conf.key)) return send(403);
      if (!isLocal(from)) lastPhone = Date.now();
      return send(200, world.view(conf));
    }
    if (req.method === 'GET' && url.pathname === '/health' && isLocal(from))
      return send(200, { ok: true, sessions: world.sessions.size, phoneSeenSecondsAgo: lastPhone ? Math.round((Date.now() - lastPhone) / 1000) : null });
    send(404);
  });
  server.requestTimeout = 10000;
  return server;
}
module.exports = { create, config };
if (require.main === module) {
  const c = config(), s = create(c, new World());
  s.on('error', e => { console.error(e.message); process.exit(1); });
  s.listen(c.port, '0.0.0.0', () => console.log('Village server on port ' + c.port));
}

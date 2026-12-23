#!/usr/bin/env node
'use strict';
// Status server. Hooks post to it from this Mac only; the phone reads /state with a secret key.
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const { World } = require('./state'), { Desk, seal } = require('./approve'), duet = require('./duet'), { Signs } = require('./icons'), { translate } = require('./others');
const DIR = process.env.GADGET_HOME || path.join(os.homedir(), '.config', 'claude-palmpre-gadget');
const CONF = path.join(DIR, 'config.json');

function config() {
  let c = { port: 8787, key: crypto.randomBytes(18).toString('hex'), hideNames: false };
  try { c = JSON.parse(fs.readFileSync(CONF, 'utf8')); if (c.approveKey) return c; } catch (e) { if (e.code !== 'ENOENT') throw e; }
  c.approveKey = crypto.randomBytes(32).toString('hex');
  fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
  fs.writeFileSync(CONF, JSON.stringify(c, null, 2) + '\n', { mode: 0o600 });
  return c;
}
const bare = a => String(a || '').replace(/^::ffff:/, '');
const isLocal = a => a === '127.0.0.1' || a === '::1';
const isHome = a => isLocal(a) || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(a);
const same = (a, b) => { const h = x => crypto.createHash('sha256').update(String(x)).digest(); return crypto.timingSafeEqual(h(a), h(b)); };

function create(conf, world) {
  let lastPhone = 0; const signs = conf.signs || new Signs(); const desk = conf.approveKey ? new Desk(conf.approveKey) : null;
  const server = http.createServer((req, res) => {
    const from = bare(req.socket.remoteAddress), url = new URL(req.url, 'http://x');
    const send = (code, body) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(body === undefined ? '' : JSON.stringify(body)); };
    if (!isHome(from)) return req.socket.destroy();
    if (req.method === 'POST' && url.pathname === '/event') {
      // The custom header can't be sent by a web page without a CORS check, which this server never approves.
      if (!isLocal(from) || req.headers['x-gadget'] !== '1' || req.headers.origin) return send(403);
      let size = 0; const parts = [];
      req.on('data', d => { size += d.length; if (size <= 8e6) parts.push(d); });
      req.on('end', () => { if (size > 8e6) return send(413); let ok = false; try { const e = JSON.parse(Buffer.concat(parts)), who = url.searchParams.get('who'); ok = world.event(who ? translate(who, e, url.searchParams.get('ev')) : e); } catch (e) { /* bad JSON */ } send(ok ? 204 : 400); });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/ask') {
      if (!isLocal(from) || req.headers['x-gadget'] !== '1' || req.headers.origin) return send(403);
      let raw = ''; req.setEncoding('utf8'); req.on('data', d => { if (raw.length < 8e6) raw += d; });
      req.on('end', () => {
        let e; try { e = JSON.parse(raw); } catch (x) { return send(400); }
        // Questions and plans need real answers, and a phone that isn't there can't give any.
        if (!desk || !e || e.hook_event_name !== 'PermissionRequest' || /^(AskUserQuestion|ExitPlanMode)$/.test(e.tool_name) || Date.now() - lastPhone > 8000) return send(204);
        const drop = desk.ask(e, world.nameOf(e.session_id), d => { world.answered(e); send(200, { hookSpecificOutput: { hookEventName: 'PermissionRequest', decision: d === 'allow' ? { behavior: 'allow' } : { behavior: 'deny', message: 'The user said no from their phone.' } } }); });
        res.on('close', drop);
      });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/answer') {
      const q = url.searchParams; if (!same(q.get('k') || '', conf.key) || !desk) return send(403);
      return send(desk.answer(q.get('id'), q.get('d'), q.get('sig')) ? 200 : 409, {});
    }
    if (req.method === 'GET' && url.pathname === '/icon') {
      if (!same(url.searchParams.get('k') || '', conf.key)) return send(403);
      const s = world.sessions.get(url.searchParams.get('id') || ''), png = s && signs.of(s.dir).png; if (!png) return send(404);
      res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'max-age=3600' }); return res.end(png);
    }
    if (req.method === 'GET' && url.pathname === '/house') {
      if (!same(url.searchParams.get('k') || '', conf.key) || !conf.approveKey || conf.details === false) return send(403);
      const id = url.searchParams.get('id') || '', h = id.startsWith('duet') ? duet.house(conf.duetList || duet.load(), id, Date.now()) : world.house(id);
      return h ? send(200, seal(conf.approveKey, 'house' + crypto.randomBytes(12).toString('hex'), h)) : send(404);
    }
    if (req.method === 'GET' && url.pathname === '/state') {
      if (!same(url.searchParams.get('k') || '', conf.key)) return send(403);
      if (!isLocal(from)) lastPhone = Date.now();
      const v = world.view({ hideNames: conf.hideNames, signs }); v.agents = v.agents.concat(duet.agents(conf.duetList || duet.load(), Date.now(), conf.hideNames));
      return send(200, Object.assign(v, { ask: desk ? desk.next() : undefined }));
    }
    if (req.method === 'GET' && url.pathname === '/health' && isLocal(from))
      return send(200, { ok: true, sessions: world.sessions.size, phoneSeenSecondsAgo: lastPhone ? Math.round((Date.now() - lastPhone) / 1000) : null });
    send(404);
  });
  server.requestTimeout = 10000; server.touchPhone = () => { lastPhone = Date.now(); };
  return server;
}
module.exports = { create, config };
if (require.main === module) {
  const c = config(), s = create(c, new World());
  s.on('error', e => { console.error(e.message); process.exit(1); });
  s.listen(c.port, '0.0.0.0', () => console.log('Village server on port ' + c.port));
}

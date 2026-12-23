'use strict';
// Picks a sign for each house: the project's favicon if there is one, otherwise a drawing for the kind of project.
const fs = require('fs'), os = require('os'), path = require('path'), dns = require('dns').promises, net = require('net'), { execFile } = require('child_process');
const LOCAL = ['', 'docs', 'public', 'static', 'src', 'app', 'src/app', 'assets', 'phone', 'site', 'www'].flatMap(d => ['favicon.png', 'favicon.ico', 'apple-touch-icon.png', 'icon.png', 'favicon.svg', 'icon.svg'].map(f => path.join(d, f)));
const has = (d, f) => fs.existsSync(path.join(d, f));
const text = f => { try { return fs.statSync(f).size < 1e6 ? fs.readFileSync(f, 'utf8') : ''; } catch (e) { return ''; } };
const json = f => { try { return JSON.parse(text(f)) || {}; } catch (e) { return {}; } };

function kind(dir) {
  let ls = []; try { ls = fs.readdirSync(dir).slice(0, 400); } catch (e) { /* unreadable */ }
  const ext = x => ls.some(f => f.toLowerCase().endsWith(x)), n = path.basename(dir).toLowerCase(), p = json(path.join(dir, 'package.json')), deps = Object.keys(Object.assign({}, p.dependencies, p.devDependencies)).join(' ');
  if (/game|arcade|patrol/.test(n) || /phaser|three|pixi/.test(deps) || ext('.godot')) return 'game';
  if (ext('.ino') || has(dir, 'platformio.ini') || /arduino|robot|esp32|sensor|rpi|particle/.test(n)) return 'robot';
  if (/palm|phone|mobile|android|ios/.test(n) || has(dir, 'android') || /react-native|expo/.test(deps)) return 'phone';
  if (has(dir, 'Package.swift') || ext('.xcodeproj')) return 'app';
  if (ext('.ipynb') || ext('.csv') || /data|analysis|stats|dashboard/.test(n)) return 'chart';
  if (ext('.html') || has(dir, '_config.yml') || /site|web|page|blog/.test(n) || /react|vue|next|svelte|astro|vite/.test(deps)) return 'web';
  if (ext('.py') || has(dir, 'pyproject.toml') || has(dir, 'requirements.txt')) return 'python';
  if (has(dir, 'package.json') || has(dir, 'Cargo.toml') || has(dir, 'go.mod') || has(dir, 'Makefile')) return 'gear';
  if (ext('.sh')) return 'term';
  if (ext('.md') || ext('.tex') || ext('.docx') || /doc|book|notes|course|paper/.test(n)) return 'book';
  return 'gear';
}
function privateIp(a) { if (net.isIPv6(a)) { const m = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(a); return m ? privateIp(m[1]) : !/^[23]/.test(a); } return /^(0|10|127|169\.254|192\.168|192\.0\.0|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])|2(2[4-9]|[3-5]\d))\./.test(a); }
// A project file could point anywhere, so only public websites are visited, checked again after every redirect.
async function get(url, max, hops) {
  const u = new URL(url); if (!/^https?:$/.test(u.protocol) || (u.port && !/^(80|443)$/.test(u.port)) || u.username) throw new Error('not a website');
  const ips = await dns.lookup(u.hostname.replace(/^\[|\]$/g, ''), { all: true }); if (!ips.length || ips.some(i => privateIp(i.address))) throw new Error('not public');
  const r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'village-icon' } });
  if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { if (!hops) throw new Error('too many hops'); return get(new URL(r.headers.get('location'), u).href, max, hops - 1); }
  if (!r.ok) throw new Error('HTTP ' + r.status); const parts = []; let n = 0; for await (const c of r.body) { n += c.length; if (n > max) throw new Error('too big'); parts.push(c); } return { body: Buffer.concat(parts), url: u.href };
}
async function website(dir) {
  const p = json(path.join(dir, 'package.json')).homepage; if (typeof p === 'string' && /^https?:/.test(p) && !/github\.com/.test(p)) return p;
  for (const f of ['CNAME', 'docs/CNAME', 'public/CNAME']) { const c = text(path.join(dir, f)).trim(); if (/^[\w.-]+\.[a-z]{2,}$/i.test(c)) return 'https://' + c + '/'; }
  const m = /url = .*github\.com[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?\s*$/m.exec(text(path.join(dir, '.git', 'config')));
  if (m) try { const h = JSON.parse((await get('https://api.github.com/repos/' + m[1], 1e6, 2)).body).homepage; if (/^https?:/.test(h || '')) return h; } catch (e) { /* private repo or offline */ }
  return null;
}
async function favicon(site) {
  const page = await get(site, 2e6, 4), html = page.body.toString('utf8'), tags = html.match(/<link\b[^>]*>/gi) || [], found = [];
  for (const t of tags) { const rel = (/rel\s*=\s*["']?([^"'>]+)/i.exec(t) || [])[1] || '', h = (/href\s*=\s*["']?([^"'\s>]+)/i.exec(t) || [])[1]; if (/icon/i.test(rel) && !/mask/i.test(rel) && h && !/^data:/.test(h)) found.push(new URL(h.replace(/&amp;/g, '&'), page.url).href); }
  found.sort((a, b) => /\.svg/.test(a) - /\.svg/.test(b)); found.push(new URL('/favicon.ico', page.url).href);
  for (const f of found.slice(0, 4)) try { return (await get(f, 2e6, 3)).body; } catch (e) { /* try the next one */ } return null;
}
const run = (c, a) => new Promise(r => execFile(c, a, { timeout: 8000 }, e => r(!e)));
async function shrink(buf) { // to a 24 pixel PNG, with the Mac's own converter
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'icon-')), i = path.join(d, 'in'), o = path.join(d, 'out.png');
  try { fs.writeFileSync(i, buf); if (!await run('/usr/bin/sips', ['-s', 'format', 'png', '-z', '24', '24', i, '--out', o])) return null; const b = fs.readFileSync(o); return b.length < 20000 && b.readUInt32BE(0) === 0x89504e47 ? b : null; } catch (e) { return null; } finally { fs.rmSync(d, { recursive: true, force: true }); }
}
async function find(dir) {
  const r = { kind: kind(dir), png: null };
  for (const f of LOCAL) { const p = path.join(dir, f); try { const st = fs.lstatSync(p); if (st.isFile() && st.size < 2e6 && (r.png = await shrink(fs.readFileSync(p)))) return r; } catch (e) { /* not there */ } }
  try { const s = await website(dir), b = s && await favicon(s); if (b) r.png = await shrink(b); } catch (e) { /* no site, no problem */ }
  return r;
}
class Signs {
  constructor(finder) { this.finder = finder || find; this.all = new Map(); }
  of(dir) { if (!dir || dir === os.homedir() || dir === '/') return { kind: 'gear', png: null }; let s = this.all.get(dir); if (!s || Date.now() - s.at > 6 * 3600e3) { const old = s; s = { kind: old ? old.kind : 'gear', png: old ? old.png : null, at: Date.now() }; this.all.set(dir, s); this.finder(dir).then(r => Object.assign(s, r), () => {}); if (this.all.size > 60) this.all.delete(this.all.keys().next().value); } return s; }
}
module.exports = { Signs, kind, privateIp, find };

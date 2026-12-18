// Entorn de proves e2e de GESTIO: Chromium (Playwright) amb la pàgina /gestio/ i el servidor (/api/gestio/*) simulat en memòria
// amb dades inventades (dades.cjs). No toca cap full real ni fa cap crida fora.
// Fitxers estàtics: es busquen, per ordre, a les carpetes de PROVES_ARRELS (separades per «;» a Windows i per «:» a Linux) o, si no, a src/ i _site/
// del repositori (cal haver fet «npx @11ty/eleventy» un cop perquè hi hagi _site/gestio/index.html).
'use strict';
/* global document, localStorage */   // dins de page.evaluate / addInitScript (s'executen al navegador)
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const D = require('./dades.cjs');
const ARREL = path.resolve(__dirname, '..', '..');
const ARRELS = (process.env.PROVES_ARRELS || '').split(path.delimiter).filter(Boolean).concat([path.join(ARREL, 'src'), path.join(ARREL, '_site')]);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
function troba(rel) { for (const a of ARRELS) { const f = path.join(a, rel); if (fs.existsSync(f) && fs.statSync(f).isFile()) return f; } return null; }
function tabulatorLocal(ext) { try { return require.resolve('tabulator-tables/dist/' + (ext === 'css' ? 'css/tabulator.min.css' : 'js/tabulator.min.js')); } catch (e) { return null; } }

// Servidor simulat: estat de la configuració del Planificador 2 i registre de crides
function servidor() {
  const C2 = D.c2(), H = D.horaris(), conf = { h2: {} }, crides = [];
  const resposta = (req) => {
    const a = req.accio; crides.push({ accio: a, cos: req, t: Date.now() });
    if (a === 'inici') return D.INICI;
    if (a === 'c2_dades') return Object.assign({}, JSON.parse(JSON.stringify(C2)), { h2: JSON.parse(JSON.stringify(conf.h2)) },
      ...['marc', 'aules', 'prof', 'guardies', 'mat', 'dist'].map((k) => ({ ['h2_' + k]: conf['h2_' + k] ? JSON.parse(JSON.stringify(conf['h2_' + k])) : null })));
    if (a === 'horaris_dades') return JSON.parse(JSON.stringify(H));
    if (a === 'h2_dades') { if (process.env.PROVES_SENSE_H2DADES) return { ok: false, error: 'accio_desconeguda' }; const c = resposta(Object.assign({}, req, { accio: 'c2_dades' })); crides.pop(); return Object.assign(c, { hor: JSON.parse(JSON.stringify(H)), hor_error: '' }); }
    if (a === 'h2_desa') {   // com Code.gs (PAS 159)
      for (const k of ['prof', 'guardies', 'mat', 'dist']) if (req[k]) { conf['h2_' + k] = req[k]; return { ok: true, ['h2_' + k]: req[k] }; }
      if (req.marc) { conf.h2_marc = { dies: req.marc.dies, franges: req.marc.franges, no_lectives: {}, reunions: [] }; return { ok: true, h2_marc: conf.h2_marc }; }
      if (req.aules) { conf.h2_aules = { aules: req.aules.aules, conjunts: req.aules.conjunts || [] }; return { ok: true, h2_aules: conf.h2_aules }; }
      if (!req.nivell || !req.estat) return { ok: false, error: 'peticio_invalida' };
      conf.h2[req.nivell] = typeof req.estat === 'string' ? JSON.parse(req.estat) : req.estat; if (Array.isArray(req.inter)) conf.h2._inter = req.inter;
      return { ok: true, h2: JSON.parse(JSON.stringify(conf.h2)) };
    }
    if (a === 'dades' && req.modul === 'pas') return D.graella();
    if (a === 'destacats_desa') return { ok: true, destacats: req.destacats || [] };
    return { ok: false, error: 'accio_desconeguda', detall: 'simulador: ' + a };
  };
  return { C2, H, conf, crides, resposta };
}

async function obre(op) {
  op = op || {};
  const browser = await chromium.launch(), srv = servidor(); OBERTS.push(browser);
  const ctx = await browser.newContext({ viewport: { width: op.amplada || 1600, height: op.alcada || 900 }, acceptDownloads: true });
  if (op.max !== undefined) await ctx.addInitScript((on) => { try { localStorage.setItem('gs_max_horaris2', on ? '1' : ''); } catch (e) { /* res */ } }, !!op.max);
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(op.timeout || 6000);   // una prova que s'encalla falla de pressa
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === 'cdnjs.cloudflare.com' && /tabulator/.test(u.pathname)) { const f = tabulatorLocal(/\.css$/.test(u.pathname) ? 'css' : 'js'); return f ? route.fulfill({ path: f }) : route.continue(); }
    if (u.hostname !== 'gestio.prova') return route.fulfill({ status: 204, body: '' });   // res de fora
    if (u.pathname === '/api/gestio/api') { const req = JSON.parse(route.request().postData() || '{}'); const r = srv.resposta(req); if (op.retard) await new Promise((z) => setTimeout(z, op.retard)); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(r) }); }
    if (u.pathname.startsWith('/api/gestio/')) return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    const rel = u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname, f = troba(rel.replace(/^\//, ''));
    if (!f) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ status: 200, headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }, body: fs.readFileSync(f) });
  });
  if (!troba('gestio/index.html')) throw new Error('No trobo gestio/index.html: feu «npx @11ty/eleventy» al repositori (o poseu-ne la carpeta a PROVES_ARRELS).');
  await page.goto('http://gestio.prova/gestio/#' + (op.modul || 'horaris2'));
  return { browser, page, srv, errors, tanca: () => browser.close() };
}
// petit marc de proves: prova('nom', async () => {...}); ok(condició, text)
const RES = { ok: 0, ko: 0, fallades: [] }, OBERTS = [];
function ok(c, t) { if (c) { RES.ok++; console.log('  ✓ ' + t); } else { RES.ko++; RES.fallades.push(t); console.log('  ✗ ' + t); } }
async function prova(nom, fn) { console.log('• ' + nom); try { await fn(); } catch (e) { RES.ko++; RES.fallades.push(nom + ': ' + e.message); console.log('  ✗ ERROR ' + e.message.split('\n')[0]); }
  while (OBERTS.length) { const b = OBERTS.pop(); await b.close().catch(() => {}); } }
function resum() { console.log('\n' + RES.ok + ' correctes, ' + RES.ko + ' errors'); if (RES.ko) { RES.fallades.forEach((f) => console.log('  - ' + f)); process.exitCode = 1; } }
module.exports = { obre, ok, prova, resum, SORTIDA: path.join(__dirname, 'sortida') };

// Entorn de proves e2e de GESTIO: Chromium (Playwright) amb la pàgina /gestio/ i el servidor (/api/gestio/*) simulat en memòria
// amb dades inventades (dades.cjs). No toca cap full real ni fa cap crida fora.
// Fitxers estàtics: es busquen, per ordre, a les carpetes de PROVES_ARRELS (separades per «;» a Windows i per «:» a Linux) o, si no, a src/ i _site/
// del repositori (cal haver fet «npx @11ty/eleventy» un cop perquè hi hagi _site/gestio/index.html).
'use strict';
/* global document, localStorage */   // dins de page.evaluate / addInitScript (s'executen al navegador)
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const D = require('./dades.cjs');
const { carrega: carregaGas } = require('../gas/gas.cjs');   // PAS 169: les funcions REALS del Code.gs (Avisos i Butlletins) amb fulls en memòria
const ARREL = path.resolve(__dirname, '..', '..');
const ARRELS = (process.env.PROVES_ARRELS || '').split(path.delimiter).filter(Boolean).concat([path.join(ARREL, 'src'), path.join(ARREL, '_site')]);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
function troba(rel) { for (const a of ARRELS) { const f = path.join(a, rel); if (fs.existsSync(f) && fs.statSync(f).isFile()) return f; } return null; }
// PAS 177: jsPDF i autoTable locals (si hi són), per provar els PDF
function pdfLocal(p) {
  const rel = /autotable/.test(p) ? 'jspdf-autotable/dist/jspdf.plugin.autotable.min.js' : /jspdf/.test(p) ? 'jspdf/dist/jspdf.umd.min.js' : null;
  if (!rel) return null;
  const dirs = (process.env.NODE_PATH || '').split(path.delimiter).concat([path.join(__dirname, '..', '..', 'node_modules')]);
  for (const d of dirs) { const f = d && path.join(d, rel); if (f && fs.existsSync(f)) return f; }
  return null;
}
function tabulatorLocal(ext) { try { return require.resolve('tabulator-tables/dist/' + (ext === 'css' ? 'css/tabulator.min.css' : 'js/tabulator.min.js')); } catch (e) { return null; } }

// Servidor simulat: estat de la configuració del Planificador 2 i registre de crides
function servidor() {
  // PAS 165: cursos escolars dels mòduls de planificació (com Code.gs): cada curs, les seves dades (C2 i config h2_*)
  const H = D.horaris(), crides = [], cp = (x) => JSON.parse(JSON.stringify(x));
  // PAS 169: Avisos i Butlletins els respon el Code.gs real (simulador gas.cjs); srv.usuari = qui ha entrat (correu i nivells)
  const G = carregaGas({ ara: '2026-12-21 09:00:00' });
  { const sm = G.f.fullText_('moduls', G.f.CAP.moduls); G.f.MODULS_PER_DEFECTE.forEach((r) => sm.appendRow(r)); }   // PAS 169d: Mòduls ocults
  const usuari = { email: 'prova@exemple.cat', nivells: { avisos: 'admin', butlletins: 'admin', horaris_editor: 'admin', amonestacions: 'admin', revista: 'admin', destacats: 'admin', fotos: 'admin', noticies: 'admin' }, comA: null };
  const ctxGas = () => G.ctx(usuari.email, usuari.nivells, { comA: usuari.comA, cfg: { curs: srv.actual, estat: 'obert' } });
  const ctxAmon = () => G.ctx(usuari.email, usuari.nivells, { comA: null, persona: { id: 'PRO-0001' }, cfg: { curs: srv.actual, estat: 'obert' } });
  const srv = { G, usuari, H, crides, actual: '2026-2027', cursos: { '2026-2027': { C2: D.c2(), conf: { h2: {} }, heretada: true, origen: '', creat: '' } } };
  const seg = (c) => (Number(c.slice(0, 4)) + 1) + '-' + (Number(c.slice(5)) + 1);
  const estat = (c) => (c === srv.actual ? 'actual' : c > srv.actual ? 'preparacio' : 'arxivat');
  const llista = () => Object.keys(srv.cursos).sort().map((c) => ({ curs: c, estat: estat(c), heretada: !!srv.cursos[c].heretada, url: srv.cursos[c].heretada ? '' : 'https://docs.google.com/spreadsheets/d/prova-' + c, creat: srv.cursos[c].creat, origen: srv.cursos[c].origen, per: '', sense_full: false }));
  const resposta = (req) => {
    const a = req.accio; crides.push({ accio: a, cos: req, t: Date.now() });
    if (req.curs_pla && !srv.cursos[req.curs_pla]) return { ok: false, error: 'curs_desconegut' };
    const curs = req.curs_pla || srv.actual, K = srv.cursos[curs], C2 = K.C2, conf = K.conf;
    if (req.curs_pla && estat(curs) === 'arxivat' && /^(c2_|d2_|h2_)|^horari_editor_(desa|importa)$/.test(a) && !/_dades$/.test(a)) return { ok: false, error: 'curs_arxivat' };
    if (a === 'inici') { const I = cp(D.INICI); I.email = usuari.email;
      I.moduls = I.moduls.map((m) => (m.id in usuari.nivells ? Object.assign(m, { nivell: usuari.nivells[m.id] }) : m)).filter((m) => m.nivell);
      return Object.assign(I, { avisos_gs: G.f.avisosPersona_(ctxGas()), cursos_pla: llista().map((c) => ({ curs: c.curs, estat: c.estat, sense_full: false })) }); }
    if (/^avisos_(dades)$/.test(a)) return G.f.avisosDades_(ctxGas());
    if (/^avisos_(desa|esborra)$/.test(a)) return G.f.avisosAccio_(ctxGas(), Object.assign({}, req, { action: a }));
    if (a === 'avisos_vist') return G.f.avisosVist_(ctxGas(), req);
    if (a === 'butlletins_dades') return G.f.butllDades_(ctxGas(), req);
    if (a === 'moduls_ocults') return G.f.modulsOcults_(Object.assign(ctxGas(), { dev: true }), req);
    if (/^butlletins_(desa|publica|esborra|avis)$/.test(a)) return G.f.butllAccio_(ctxGas(), Object.assign({}, req, { action: a }));
    // PAS 181: Revista i Amonestacions, amb el Code.gs real (dades inventades: srv.amonestacions())
    if (a === 'destacatsweb_dades' || a === 'noticiesweb_dades') return G.f.webDades_(ctxGas(), G.f.webQ_(a));   // PAS 186 · 186b
    if (/^(destacats|noticies)web_(desa|esborra)$/.test(a)) return G.f.webAccio_(ctxGas(), Object.assign({}, req, { action: a }));
    if (a === 'fotos_dades') return G.f.fotosDades_(ctxGas());   // PAS 193
    if (a === 'fotos_album') return G.f.fotosAlbum_(ctxGas(), req);
    if (/^fotos_(album_desa|album_esborra|puja|foto_esborra|ordre|portada|importa)$/.test(a)) return G.f.fotosAccio_(ctxGas(), Object.assign({}, req, { action: a }));
    if (a === 'revista_dades') return G.f.revistaDades_(ctxGas());
    if (/^revista_(text_desa|desa|esborra)$/.test(a)) return G.f.revistaAccio_(ctxGas(), Object.assign({}, req, { action: a }));
    if (a === 'dades' && req.modul === 'amonestacions') { srv.amonestacions(); return G.f.dades_(ctxAmon(), 'amonestacions'); }
    if (a === 'amonestacio_form') { srv.amonestacions(); return G.f.amonestacioForm_(ctxAmon()); }
    if (a === 'amonestacio_nova') { srv.amonestacions(); return G.f.amonestacioNova_(ctxAmon(), req); }
    if (a === 'amonestacio_pdf') return { ok: true, pdf: 'https://exemple.cat/amonestacio-' + req.id + '.pdf' };
    if (a === 'horari_editor_desa') { srv.desatsHE = (srv.desatsHE || 0) + 1; return { ok: true, lleuger: true, meta: Object.assign({}, (srv.horariEditor || {}).meta || {}, { editat: new Date().toISOString() }) }; }   // PAS 180
    if (a === 'horari_editor_dades') return srv.horariEditor ? cp(srv.horariEditor) : { ok: true, esquema: 80, nivell: 'admin', obert: true, meta: null, docents: [], sessions: [], aules: [], marc_horari: cp(D.MARC) };
    if (a === 'equips') return { ok: true, equips: [], moduls: D.INICI.moduls.map((m) => ({ id: m.id, nom: m.nom })), grups: [] };
    if (a === 'cursos_dades') { const L = Object.keys(srv.cursos).sort(); return { ok: true, cursos: llista(), actual: srv.actual, seguent: seg(L[L.length - 1]), mode_base: 'copia' }; }
    if (a === 'cursos_prepara') {   // traspàs: es conserva el disseny i el Taulell; EC4, Desiderata i graelles del professorat, de zero
      const L = Object.keys(srv.cursos).sort(), ori = L[L.length - 1]; if (req.curs !== seg(ori)) return { ok: false, error: 'curs_invalid' };
      const O = srv.cursos[ori], C = cp(O.C2); C.ec4 = []; C.d2 = {}; C.oferides = []; const cf = cp(O.conf); delete cf.h2_prof;
      srv.cursos[req.curs] = { C2: C, conf: cf, origen: ori, creat: '2026-12-18 10:00:00' }; return { ok: true, curs: req.curs, cursos: llista() };
    }
    if (a === 'cursos_treu') { if (estat(req.curs) !== 'preparacio') return { ok: false, error: 'curs_no_es_pot_treure' }; delete srv.cursos[req.curs]; return { ok: true, cursos: llista() }; }
    if (a === 'c2_dades') return Object.assign({}, cp(C2), { h2: cp(conf.h2) },
      ...['marc', 'aules', 'prof', 'guardies', 'mat', 'dist', 'regles', 'reunions'].map((k) => ({ ['h2_' + k]: conf['h2_' + k] ? cp(conf['h2_' + k]) : null })));
    if (a === 'horaris_dades') return cp(H);
    // PAS 170 · Desiderata 2 (com Code.gs): estat per especialitat; sense fases tancades (només la desiderata sencera, tancada3)
    if (a === 'd2_dades') { const c = resposta(Object.assign({}, req, { accio: 'c2_dades' })); crides.pop(); return Object.assign(c, { d2: cp(K.d2 || (K.d2 = {})), d2_admin: true }); }
    if (a === 'd2_fase' || a === 'd2_desa') {
      const M = K.d2 || (K.d2 = {}), e = String(req.especialitat || ''), X = M[e] || (M[e] = { especialitat: e, estat: { visible: true, obert: true }, assignacions: [], observacions: '' }), E = X.estat;
      if (a === 'd2_fase') { if (req.pas === 'revisat') E.revisat = true; else if (req.pas === 'tanca3') E.tancada3 = true; else if (req.pas === 'obre3') E.tancada3 = false; else return { ok: false, error: 'peticio_invalida' }; }
      else { if (E.tancada3) return { ok: false, error: 'd2_ordre' }; if (req.assignacions) X.assignacions = req.assignacions; if (req.observacions !== undefined) X.observacions = req.observacions; }
      return resposta({ accio: 'd2_dades' });
    }
    if (a === 'h2_dades') { if (process.env.PROVES_SENSE_H2DADES) return { ok: false, error: 'accio_desconeguda' }; const c = resposta(Object.assign({}, req, { accio: 'c2_dades' })); crides.pop(); return Object.assign(c, { hor: cp(H), hor_error: '' }); }
    if (a === 'h2_desa') {   // com Code.gs (PAS 159)
      for (const k of ['prof', 'guardies', 'mat', 'dist', 'regles', 'reunions']) if (req[k]) { conf['h2_' + k] = req[k]; return { ok: true, ['h2_' + k]: req[k] }; }
      if (req.marc) { conf.h2_marc = { dies: req.marc.dies, franges: req.marc.franges, no_lectives: {}, reunions: [] }; return { ok: true, h2_marc: conf.h2_marc }; }
      if (req.aules) { conf.h2_aules = { aules: req.aules.aules, conjunts: req.aules.conjunts || [] }; return { ok: true, h2_aules: conf.h2_aules }; }
      if (!req.nivell || !req.estat) return { ok: false, error: 'peticio_invalida' };
      conf.h2[req.nivell] = typeof req.estat === 'string' ? JSON.parse(req.estat) : req.estat; if (Array.isArray(req.inter)) conf.h2._inter = req.inter;
      return { ok: true, h2: cp(conf.h2) };
    }
    if (a === 'dades' && req.modul === 'pas') return D.graella();
    if (a === 'destacats_desa') return { ok: true, destacats: req.destacats || [] };
    return { ok: false, error: 'accio_desconeguda', detall: 'simulador: ' + a };
  };
  // tancament de curs de l'ESO: el curs actual avança (i, si no s'havia preparat, es fa el traspàs)
  srv.tancaCurs = () => { const n = seg(srv.actual); if (!srv.cursos[n]) resposta({ accio: 'cursos_prepara', curs: n }); srv.actual = n; };
  srv.resposta = resposta;
  // PAS 181 · Amonestacions (inventades): 4 alumnes, 1 docent i 6 amonestacions (Anna 3, Biel 1, Carla 2, una d'elles del curs passat)
  srv.amonestacions = () => {
    if (srv.amonFet) return; srv.amonFet = true; const F = G.f;
    F.fullText_('historial', ['data', 'usuari', 'accio', 'taula', 'id', 'detall']);
    F.fullText_('config', ['clau', 'valor', 'descripcio']).appendRow(['db_alumnat', 'alumnat-prova-0123456789abcdefghij', '']);
    const camps = F.fullText_('camps', F.CAP.camps);
    F.CAMPS_AMONESTACIONS.forEach((c, i) => camps.appendRow(['amonestacions', c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], i + 1, 'si']));
    const alu = F.fullText_('alumnes', ['id_alumne', 'nom', 'cognom1', 'cognom2', 'nivell', 'grup_actual', 'estat']);
    [['ALU-00001', 'Anna', 'Inventada', '', '2n ESO', '2n ESO A', ''], ['ALU-00002', 'Biel', 'Suposat', '', '2n ESO', '2n ESO B', ''], ['ALU-00003', 'Carla', 'Fictícia', '', '3r ESO', '3r ESO A', ''],
      ['ALU-00004', 'Dídac', 'Imaginari', '', '3r ESO', '3r ESO B', '']].forEach((x) => alu.appendRow(x));
    F.fullText_('professorat', ['id_professor', 'nom', 'cognom1', 'cognom2', 'estat']).appendRow(['PRO-0001', 'Pere', 'Docent', 'Exemple', 'actiu']);
    const ctx = ctxAmon(), fets = (n) => 'Fets inventats de la prova número ' + n + ' durant la classe.';
    [['ALU-00001', '2026-10-05'], ['ALU-00001', '2026-11-12'], ['ALU-00001', '2026-12-01'], ['ALU-00002', '2026-11-20'], ['ALU-00003', '2026-12-10']]
      .forEach((x, i) => { const r = F.amonestacioNova_(ctx, { id_alumne: x[0], id_professor: 'PRO-0001', data_fets: x[1], fets: fets(i), pdf_despres: true }); if (!r.ok) throw new Error('amonestació de prova: ' + r.error); });
    const sh = G.fulls.amonestacions, cap = sh.v[0].map(String);   // una del curs passat (no compta amb el període «Curs actual»)
    sh.appendRow(cap.map((k) => ({ id_amonestacio: 'AMO-00006', data_fets: '2026-05-04', alumne: 'Fictícia, Carla', nivell: '2n ESO', grup: '2n ESO A', professor: 'Docent Exemple, Pere', fets: fets(6), curs: '2025-2026', redactat_el: '2026-05-04 10:00:00', id_alumne: 'ALU-00003', id_professor: 'PRO-0001' })[k] || ''));
  };
  Object.defineProperty(srv, 'conf', { get: () => srv.cursos[srv.actual].conf }); Object.defineProperty(srv, 'C2', { get: () => srv.cursos[srv.actual].C2 });
  return srv;
}

async function obre(op) {
  op = op || {};
  const browser = await chromium.launch(), srv = op.srv || servidor(); OBERTS.push(browser);
  const ctx = await browser.newContext({ viewport: { width: op.amplada || 1600, height: op.alcada || 900 }, acceptDownloads: true });
  if (op.max !== undefined) await ctx.addInitScript((on) => { try { localStorage.setItem('gs_max_horaris2', on ? '1' : ''); } catch (e) { /* res */ } }, !!op.max);
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(op.timeout || 6000);   // una prova que s'encalla falla de pressa
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === 'cdnjs.cloudflare.com' && /tabulator/.test(u.pathname)) { const f = tabulatorLocal(/\.css$/.test(u.pathname) ? 'css' : 'js'); return f ? route.fulfill({ path: f }) : route.continue(); }
    if (u.hostname === 'cdnjs.cloudflare.com' && /jspdf/.test(u.pathname)) { const f = pdfLocal(u.pathname); if (f) return route.fulfill({ path: f, headers: { 'content-type': 'application/javascript' } }); }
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
module.exports = { obre, ok, prova, resum, servidor, SORTIDA: path.join(__dirname, "sortida") };

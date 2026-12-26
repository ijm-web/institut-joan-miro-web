// Simulador mínim de l'Apps Script per provar funcions REALS del Code.gs a Node (PAS 169): fulls de càlcul en memòria
// (SpreadsheetApp), Utilities, LockService, CacheService i PropertiesService. Només el que fan servir les funcions provades.
// Ús: const G = carrega({ ara: '2026-12-21 09:00:00' }); G.ctx('a@x.cat', { avisos: 'admin' }); G.f.avisosDades_(ctx)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const CODE = path.resolve(__dirname, '..', '..', 'apps-script', 'gestio_db', 'Code.gs');

function full(nom) {
  const v = [];   // files de valors (text)
  const amp = () => v.reduce((m, r) => Math.max(m, r.length), 0);
  const sh = {
    nom, v, formats: {},
    getName: () => nom, getParent: () => ({ getId: () => 'ss-prova' }),
    getLastRow: () => { let n = v.length; while (n > 0 && v[n - 1].every((x) => x === '' || x == null)) n--; return n; },
    getLastColumn: () => amp(), getMaxRows: () => Math.max(1000, v.length), getMaxColumns: () => Math.max(26, amp()),
    setFrozenRows: () => sh,
    appendRow: (r) => { v.splice(sh.getLastRow(), 0, r.map((x) => (x == null ? '' : x))); return sh; },
    deleteRow: (i) => { v.splice(i - 1, 1); return sh; },
    getDataRange: () => sh.getRange(1, 1, Math.max(1, sh.getLastRow()), Math.max(1, amp())),
    getRange: (f, c, nf, nc) => {
      if (typeof f === 'string') { f = 1; c = 1; nf = 1; nc = 1; }
      nf = nf || 1; nc = nc || 1;
      const rg = {
        getValues: () => Array.from({ length: nf }, (_, i) => Array.from({ length: nc }, (_, j) => ((v[f - 1 + i] || [])[c - 1 + j] ?? ''))),
        getDisplayValues: () => rg.getValues().map((r) => r.map((x) => String(x))),
        setValues: (m) => { m.forEach((r, i) => { while (v.length < f + i) v.push([]); const row = v[f - 1 + i]; r.forEach((x, j) => { while (row.length < c - 1 + j) row.push(''); row[c - 1 + j] = x == null ? '' : x; }); }); return rg; },
        setValue: (x) => rg.setValues([[x]]), setFontWeight: () => rg, setNumberFormat: () => rg,
        clearContent: () => rg.setValues(Array.from({ length: nf }, () => Array.from({ length: nc }, () => ''))),   // PAS 202
      };
      return rg;
    },
  };
  return sh;
}
function carrega(op) {
  op = op || {};
  const fulls = {}, cache = {}, props = Object.assign({}, op.props || {});
  const ss = { getSheetByName: (n) => fulls[n] || null, insertSheet: (n) => (fulls[n] = full(n)), getId: () => 'ss-prova', getSheets: () => Object.values(fulls) };
  const rellotge = { ara: op.ara || '2026-12-21 09:00:00' };
  // PAS 193: Drive (fitxers en memòria), blobs i UrlFetchApp (op.fetch(url) → { codi, text, bytes }) per al mòdul Fotos
  const drive = { fitxers: {}, n: 0 };
  const blob = (bytes, tipus, nom) => ({ bytes: Buffer.from(bytes || []), tipus: tipus || '', nom: nom || '', getBytes() { return this.bytes; }, getContentType() { return this.tipus; }, setName(n) { this.nom = n; return this; }, getName() { return this.nom; } });
  const carpeta = (nom) => ({ nom, getName: () => nom, createFile: (b) => { const id = 'drv' + String(++drive.n).padStart(26, '0'); drive.fitxers[id] = { id, nom: b.nom, bytes: b.bytes, paperera: false };
    return { getId: () => id, getUrl: () => 'https://drive.prova/' + id }; } });
  const resposta = (r) => ({ getResponseCode: () => r.codi || 200, getContentText: () => r.text || '', getBlob: () => blob(r.bytes || Buffer.from(r.text || ''), 'image/jpeg', '') });
  const ctxVm = {
    console, JSON, Math, Date, String, Number, Array, Object, RegExp, Error, Set, Map, parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    SpreadsheetApp: { getActive: () => ss, openById: () => ss },
    Utilities: { base64Encode: (b) => Buffer.from(b).toString('base64'), base64Decode: (t) => Buffer.from(String(t), 'base64'), newBlob: blob, formatDate: (d, tz, f) => (f === 'yyyy-MM-dd HH:mm:ss' ? rellotge.ara : f === 'yyyy-MM-dd' ? rellotge.ara.slice(0, 10) : rellotge.ara), getUuid: () => 'uuid-' + Math.random().toString(16).slice(2) },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, tryLock: () => true, releaseLock: () => {} }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache[k] ?? null, put: (k, x) => { cache[k] = x; }, remove: (k) => { delete cache[k]; }, removeAll: (ks) => ks.forEach((k) => delete cache[k]) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = String(v); } }) },
    DriveApp: { getFolderById: (id) => carpeta('carpeta ' + id), getFoldersByName: () => ({ hasNext: () => false }), createFolder: (n) => carpeta(n),
      getFileById: (id) => { const f = drive.fitxers[id]; if (!f) throw new Error('No existeix'); return { getId: () => id, getName: () => f.nom, getBlob: () => blob(f.bytes, 'image/jpeg', f.nom), setTrashed: (v) => { f.paperera = !!v; } }; } },
    UrlFetchApp: { fetch: (u) => resposta(op.fetch ? op.fetch(u) : { codi: 404 }), fetchAll: (L) => L.map((q) => resposta(op.fetch ? op.fetch(q.url) : { codi: 404 })) },
    Buffer,
    ContentService: { createTextOutput: (t) => ({ setMimeType: () => t }), MimeType: { JSON: 'json' } },
  };
  vm.createContext(ctxVm);
  // les funcions i constants del Code.gs, accessibles des de fora (const/let no queden al context: es reexporten)
  const src = fs.readFileSync(CODE, 'utf8');
  const noms = [...src.matchAll(/^(?:function|const|let)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
  vm.runInContext(src + '\n;this.__f = {' + noms.filter((n, i, a) => a.indexOf(n) === i).map((n) => n + ': typeof ' + n + ' !== "undefined" ? ' + n + ' : undefined').join(',') + '};', ctxVm, { filename: 'Code.gs' });
  const f = ctxVm.__f;
  // full config amb els mòduls ocults que es mostren (PAS 169c: Avisos i Butlletins són amagats; per a les proves, es mostren)
  const cf = f.fullText_('config', ['clau', 'valor', 'descripcio']);
  cf.appendRow(['moduls_visibles', op.visibles !== undefined ? op.visibles : 'desiderata2,avisos,butlletins', '']);
  const G = {
    f, fulls, cache, rellotge, ss, drive, op, vm: ctxVm,   // PAS 206: + vm (per substituir una funció del Code.gs en una prova)   // PAS 193: + drive i op (op.fetch: UrlFetchApp)   // PAS 191: + ss (per crear fulls des de les proves)
    // un context com el de context_(): nivell de cada mòdul (o '' si no en té), configuració i correu
    ctx: (email, nivells, extra) => Object.assign({ email, global: false, comA: null, cfg: { curs: '2026-2027', estat: 'obert' }, nivell: (m) => (nivells || {})[m] || '' }, extra || {}),
    files: (nom) => { const sh = fulls[nom]; if (!sh) return []; const [cap, ...r] = sh.v; return r.map((x) => Object.fromEntries(cap.map((k, i) => [k, x[i] ?? '']))); },
  };
  return G;
}
module.exports = { carrega };

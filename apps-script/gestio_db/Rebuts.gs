// PAS 97 · REBUTS dins de GESTIO (opció B). Aquest fitxer va al mateix projecte d'Apps Script que Code.gs (GESTIO), com a
// fitxer a part: Apps Script › Fitxers › + › Script › «Rebuts». No es toca res del full rebuts_db: GESTIO l'obre amb l'ID de
// config › db_rebuts i hi llegeix i escriu amb el mateix codi que l'aplicació de rebuts (versió 8), copiat tal qual dins d'una
// funció perquè els noms no xoquin amb els de GESTIO. L'únic canvi: el full actiu → ssRebuts_() (rebuts_db per ID).
// Si es canvia el codi de l'aplicació de rebuts, s'ha de tornar a generar aquest fitxer (lib/gestio/rebuts_gs.py).
function idRebuts_() {
  const id = (String(llegeixConfig_().db_rebuts || '').match(/[-\w]{25,}/) || [''])[0];
  if (!id) throw new Error('db_rebuts_no_configurat');
  return id;
}
let SS_REBUTS_ = null;
function ssRebuts_() { return SS_REBUTS_ || (SS_REBUTS_ = SpreadsheetApp.openById(idRebuts_())); }
// PAS 98 · GESTIO escriu la seva fase de Rebuts a rebuts_db › config › gestio_fase. L'aplicació antiga (versió 8 o més) la llegeix:
// des de la fase 2 ja no fa, edita ni anul·la rebuts, i des de la 3 tampoc l'administració. Només s'escriu si ha canviat.
function sincronitzaFaseRebuts_(fase) {
  const sh = ssRebuts_().getSheetByName('config'); if (!sh) return;
  const v = sh.getDataRange().getValues(), cap = v[0].map((x) => String(x).trim().toLowerCase());
  const ic = cap.indexOf('clau'), iv = cap.indexOf('valor'), id = cap.indexOf('detall');
  if (ic < 0 || iv < 0) return;
  for (let i = 1; i < v.length; i++) if (String(v[i][ic]).trim().toLowerCase() === 'gestio_fase') {
    if (String(v[i][iv]) !== String(fase)) sh.getRange(i + 1, iv + 1).setValue(String(fase));
    return;
  }
  const fila = cap.map(() => ''); fila[ic] = 'gestio_fase'; fila[iv] = String(fase);
  if (id >= 0) fila[id] = 'La posa GESTIO (no la toqueu): 2 o més = l\'aplicació antiga ja no fa rebuts; 3 = tampoc l\'administració.';
  sh.appendRow(fila);
}
// PAS 99 · L'ALUMNAT DE REBUTS SURT DE GESTIO (sense duplicats). La pestanya «alumnat» de rebuts_db passa a ser la taula
// d'enllaç entre el número d'alumne dels rebuts (id_alumne, el que porten els rebuts antics) i el codi de GESTIO (id_gestio,
// columna nova). El nom, el nivell i si és actiu es copien sempre de GESTIO (Alumnat ESO i Batxillerat): no s'editen aquí.
// PAS 100: és automàtic des de la fase 2 (Nou rebut a GESTIO): cada vegada que s'obre Nou rebut (o el resum, o el curs nou),
// GESTIO enllaça pel nom els que encara no ho estan, hi afegeix l'alumnat nou i actualitza noms, nivells i baixes. Només
// s'escriuen les cel·les que canvien. config › rebuts_alumnat = propi ho desactiva (l'alumnat propi de rebuts_db, com abans).
//  · vinculaAlumnatRebuts()       → simulació (no escriu res): quants s'enllacen pel nom, quins no tenen parella i quins són ambigus.
//  · vinculaAlumnatRebutsAplica() → còpia de seguretat + el mateix enllaç ara mateix (opcional).
// Les files de rebuts_db sense parella a GESTIO (antics alumnes) es queden tal qual: els seus rebuts es continuen consultant,
// però no se'ls poden fer rebuts nous. Si una parella no s'ha trobat pel nom, escriviu el codi de GESTIO (ALU-…) a id_gestio.
const clauNomRebuts_ = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\s,.]+/g, ' ').trim().toLowerCase();
function alumnatGestioPerRebuts_() {
  const o = [];
  ['alumnat', 'batxillerat'].forEach((modul) => {
    const M = MODULS[modul], sh = M.ss().getSheetByName(M.full);
    if (!sh) return;
    llegeixFull_(sh).forEach((r) => {
      if (!r[M.id]) return;
      const cog = [r.cognom1, r.cognom2].map((x) => String(x || '').trim()).filter(Boolean).join(' ');
      o.push({ id: String(r[M.id]).trim(), nom: cog + ', ' + String(r.nom || '').trim(), nivell: r.nivell || nivellDeGrup_(r.grup_actual), baixa: deBaixa_(r) });
    });
  });
  return o;
}
function vinculaAlumnatRebuts_(aplica) {
  const sh = ssRebuts_().getSheetByName('alumnat');
  if (!sh) throw new Error('rebuts_db no té la pestanya alumnat');
  const v = sh.getDataRange().getValues(), cap = v[0].map((c) => String(c).trim().toLowerCase()), ample0 = cap.length;
  const col = (k) => { let i = cap.indexOf(k); if (i < 0) { cap.push(k); i = cap.length - 1; } return i; };
  const iId = cap.indexOf('id_alumne'), iNom = cap.indexOf('nom_complet'), iN = cap.indexOf('nivell'), iA = cap.indexOf('actiu');
  if ([iId, iNom, iN, iA].some((x) => x < 0)) throw new Error('Falten columnes a rebuts_db › alumnat');
  const iG = col('id_gestio'), iAnt = col('nom_abans_gestio');
  const files = v.slice(1).map((f) => { const g = f.slice(); while (g.length < cap.length) g.push(''); return g; });
  const n0 = files.length, abans = files.map((f) => f.map(String)), ambId = (f) => f[iId] !== '' && f[iId] != null;   // PAS 100: només s'escriuen les cel·les que canvien
  const gest = alumnatGestioPerRebuts_(), perId = {}, perClauG = {}, perClauR = {};
  gest.forEach((a) => { perId[a.id] = a; const k = clauNomRebuts_(a.nom); (perClauG[k] = perClauG[k] || []).push(a); });
  files.filter(ambId).forEach((f) => { if (!String(f[iG] || '').trim()) { const k = clauNomRebuts_(f[iNom]); (perClauR[k] = perClauR[k] || []).push(f); } });
  const enllac = {}, inf = { ja_enllacats: 0, enllacats_ara: 0, nous: 0, actualitzats: 0, sense_parella: [], ambigus: [], codi_desconegut: [] };
  inf.duplicats = 0;
  files.filter(ambId).forEach((f) => { const g = String(f[iG] || '').trim(); if (!g) return;
    if (enllac[g]) { if (String(f[iA]) !== 'no') f[iA] = 'no'; inf.duplicats++; return; }   // dues files amb el mateix codi: val la primera (la més antiga)
    if (perId[g]) { enllac[g] = f; inf.ja_enllacats++; } else inf.codi_desconegut.push(f[iId] + ' · ' + g); });
  files.filter(ambId).forEach((f) => {
    if (String(f[iG] || '').trim()) return;
    const k = clauNomRebuts_(f[iNom]), cands = (perClauG[k] || []).filter((a) => !enllac[a.id]);
    if (cands.length === 1 && (perClauR[k] || []).length === 1) { f[iG] = cands[0].id; enllac[cands[0].id] = f; inf.enllacats_ara++; }
    else if (cands.length > 1 || (perClauR[k] || []).length > 1) inf.ambigus.push(String(f[iNom]));
    else inf.sense_parella.push(String(f[iNom]));
  });
  let max = files.reduce((m, f) => Math.max(m, Number(f[iId]) || 0), 0);
  gest.forEach((a) => { if (enllac[a.id] || a.baixa) return;
    const f = cap.map(() => ''); f[iId] = ++max; f[iG] = a.id; f[iNom] = a.nom; f[iN] = a.nivell; f[iA] = 'si'; files.push(f); enllac[a.id] = f; inf.nous++; });
  Object.keys(enllac).forEach((id) => { const a = perId[id], f = enllac[id], act = a.baixa ? 'no' : 'si';
    if (String(f[iNom]) !== a.nom || String(f[iN]) !== String(a.nivell || f[iN]) || String(f[iA]) !== act) {
      if (String(f[iNom]) !== a.nom && !String(f[iAnt] || '') && String(f[iNom])) f[iAnt] = f[iNom];
      f[iNom] = a.nom; if (a.nivell) f[iN] = a.nivell; f[iA] = act; inf.actualitzats++; } });
  inf.vinculats = Object.keys(enllac).map((id) => Number(enllac[id][iId]));
  if (aplica) {
    if (cap.length !== ample0) sh.getRange(1, ample0 + 1, 1, cap.length - ample0).setValues([cap.slice(ample0)]);
    for (let i = 0; i < n0; i++) {   // files existents: només les que canvien, i només de la primera a l'última cel·la canviada
      let a = -1, b = -1; files[i].forEach((x, j) => { if (String(x) !== (abans[i][j] === undefined ? '' : abans[i][j])) { if (a < 0) a = j; b = j; } });
      if (a >= 0) sh.getRange(i + 2, a + 1, 1, b - a + 1).setValues([files[i].slice(a, b + 1)]);
    }
    if (files.length > n0) sh.getRange(n0 + 2, 1, files.length - n0, cap.length).setValues(files.slice(n0));   // alumnat nou, al final
  }
  return inf;
}
function vinculaAlumnatRebuts() {
  const r = vinculaAlumnatRebuts_(false);
  Logger.log('SIMULACIÓ (no s\'ha escrit res): ja enllaçats ' + r.ja_enllacats + ' · s\'enllaçarien pel nom ' + r.enllacats_ara + ' · alumnes nous de GESTIO ' + r.nous +
    '\nSense parella a GESTIO (' + r.sense_parella.length + '): ' + r.sense_parella.join(' | ') + '\nAmbigus (' + r.ambigus.length + '): ' + r.ambigus.join(' | ') +
    '\nCodi de GESTIO que no existeix (' + r.codi_desconegut.length + '): ' + r.codi_desconegut.join(' | '));
  return r;
}
function vinculaAlumnatRebutsAplica() {
  const cfg = llegeixConfig_();
  if ((Number(cfg.rebuts_fase) || 1) < 2) throw new Error('Primer cal la fase 2 (config › rebuts_fase = 2): Nou rebut es fa a GESTIO.');
  REBUTS_.copiaSeguretat();
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const r = vinculaAlumnatRebuts_(true);
    REBUTS_.registra_(Session.getActiveUser().getEmail() || 'GESTIO', 'alumnat de GESTIO', r.enllacats_ara + ' enllaçats pel nom, ' + r.nous + ' nous, ' + r.sense_parella.length + ' sense parella');
    Logger.log('FET: enllaçats pel nom ' + r.enllacats_ara + ' · nous ' + r.nous + ' · actualitzats ' + r.actualitzats + '\nSense parella (es queden com a antics): ' + r.sense_parella.join(' | ') + '\nAmbigus (enllaceu-los a mà a id_gestio): ' + r.ambigus.join(' | '));
    return r;
  } finally { lock.releaseLock(); }
}
const REBUTS_ = (function () {
// ---- Codi de l'aplicació de rebuts (versió 9) ----
/**
 * Projecte Rebuts · pont entre Netlify i el full de càlcul rebuts_db  (versió 9)
 *
 * On va aquest codi: al full rebuts_db › Extensions › Apps Script (fitxer Code.gs).
 * Aquest fitxer és una còpia de referència: si el canvies aquí, enganxa'l també a l'editor
 * i torna a desplegar (Desplega › Gestiona els desplegaments › ✏️ › Versió nova › Desplega).
 *
 * Seguretat: només respon si la petició porta el secret correcte (propietat BRIDGE_SECRET),
 * que coneixen només aquest script i Netlify (variable APPS_SCRIPT_SECRET).
 * El full NO s'ha de compartir amb ningú: hi accedeix només aquest script.
 *
 * Pestanyes del full (les columnes es llegeixen pel nom de la capçalera):
 *   alumnat   : id_alumne | nom_complet («Cognom1 Cognom2, Nom») | nivell | actiu (si/no) | observacions
 *   conceptes : id_concepte | concepte | import_habitual | actiu (si/no) | observacions | devolucio (si/no)
 *   rebuts    : num_rebut | data | id_alumne | alumne | nivell | mitja_pagament | id_concepte | concepte |
 *               descripcio | import | estat | creat_per | creat_el | curs_escolar |
 *               motiu_anulacio | anulat_per | anulat_el | tipus | rebut_original
 *               (una fila per concepte; un rebut amb 3 conceptes = 3 files amb el mateix num_rebut)
 *               tipus = «ordinari» (cobrament) o «devolució» (es retornen diners: TOTS els imports es desen en negatiu)
 *               rebut_original = (opcional, només devolucions) número del rebut ordinari que es retorna
 *   config    : clau | valor | detall
 *               usuari = correu autoritzat (detall = rol: admin, secretaria o consulta)
 *               domini, curs_escolar, seguent_num_rebut, centre, poblacio, darrera_promocio,
 *               mitja_pagament (una fila per mitjà), descripcio (una fila per descripció)
 *   registre  : data | usuari | accio | detall   (es crea sola)
 *
 * PER PASSAR A LA VERSIÓ 5: executa UNA vegada «actualitzaV5» des de l'editor (es pot repetir sense perill).
 *   - grup → nivell (si encara no s'havia fet amb actualitzaV3)
 *   - afegeix la columna «devolucio» a conceptes (marca «si» els que comencen per «Dev»)
 *   - afegeix les columnes «motiu_anulacio», «anulat_per» i «anulat_el» a rebuts
 * PER PASSAR A LA VERSIÓ 6: executa UNA vegada «actualitzaV6» (inclou la 5; es pot repetir sense perill).
 *   - afegeix les columnes «tipus» i «rebut_original» a rebuts i omple «tipus» dels rebuts que ja hi ha
 *     (devolució si el total és negatiu; si no, ordinari)
 * VERSIÓ 7: editar rebuts (Consulta / Informes › llapis). Les columnes «modificat_per» i «modificat_el» es creen soles.
 * CÒPIA DE SEGURETAT DIÀRIA (només al full real): executa UNA vegada «installaCopiaDiaria».
 */

const FULL = { alu: 'alumnat', conc: 'conceptes', reb: 'rebuts', conf: 'config', reg: 'registre' };
const ROLS = ['admin', 'secretaria', 'consulta'];
const ROLS_ADMINISTRACIO = ['admin', 'secretaria'];
const NIVELLS = ['1r ESO', '2n ESO', '3r ESO', '4t ESO', '1r BAT', '2n BAT'];
const MAX_LINIES = 10;
const MAX_IMPORT_LINIA = 9999.99;
const DATA_MINIMA = '2020-01-01';
const COPIES_A_CONSERVAR = 30;
const ANULAT = 'anul·lat';
// Versió 6: tipus de rebut
const ORDINARI = 'ordinari', DEVOLUCIO = 'devolució';
const TIPUS = [ORDINARI, DEVOLUCIO];
/** Tipus d'un rebut a partir de les seves files: la columna «tipus» o, si és buida (rebuts antics), el signe del total. */
function tipusDe_(valor, total) {
  const t = String(valor || '').trim().toLowerCase();
  if (t === ORDINARI || t === 'devolucio' || t === DEVOLUCIO) return t === ORDINARI ? ORDINARI : DEVOLUCIO;
  return total < 0 ? DEVOLUCIO : ORDINARI;
}

// Lletres (llatines, amb accents), espais, guionet, apòstrof i punt volat
const RE_NOM = /^[A-Za-zÀ-ÖØ-öø-ÿĀ-ſ·'’\- ]+$/;
// Conceptes: lletres, xifres i puntuació habitual
const RE_CONCEPTE = /^[0-9A-Za-zÀ-ÖØ-öø-ÿĀ-ſ·'’\- .,()\/&+ºª:%]+$/;
const PARTICULES = ['de', 'del', 'dels', 'la', 'las', 'les', 'los', 'el', 'i', 'y', 'da', 'das', 'do', 'dos', 'di', 'van', 'von', 'der', 'du'];

// Què es pot gestionar a Administració i amb quins límits
const ESQUEMA = {
  alumnat: {
    full: FULL.alu, id: 'id_alumne', nom: 'nom_complet', etiqueta: 'alumne',
    camps: { nom_complet: { max: 120, obligatori: true, min: 3 }, nivell: { nivell: true }, observacions: { max: 300 } },
  },
  conceptes: {
    full: FULL.conc, id: 'id_concepte', nom: 'concepte', etiqueta: 'concepte',
    camps: {
      concepte: { max: 80, obligatori: true, min: 2, patro: RE_CONCEPTE, lletra: true },
      import_habitual: { diners: true }, observacions: { max: 300 }, devolucio: { boolea: true },
    },
  },
};

// ---------------------------------------------------------------------------------------------
const BLOQ_GESTIO_ = { creaRebut: 2, editaRebut: 2, anulaRebut: 2, desa: 3, preparaCurs: 3, importaAlumnat: 3 };
function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'peticio_invalida' }); }

  const secret = PropertiesService.getScriptProperties().getProperty('BRIDGE_SECRET');
  if (!secret || req.secret !== secret) return json_({ ok: false, error: 'no_autoritzat' });

  // Versió 8 · Rebuts a GESTIO: quan GESTIO arriba a la fase 2 (config › gestio_fase, la posa GESTIO), aquesta aplicació
  // ja no fa, edita ni anul·la rebuts; a la fase 3 tampoc l'administració. Així la numeració només la porta una aplicació.
  // Versió 9 · fase 4: l'aplicació queda desactivada (tot torna «traslladat», també l'entrada i la consulta). Es reactiva
  // tornant GESTIO a la fase 3 o menys (config › rebuts_fase a ijm_nucli_db) i obrint-hi el mòdul Rebuts.
  const fase = req.action === 'ping' ? 0 : Number(llegeixConfig_().gestio_fase) || 0;
  if (fase >= 4) return json_({ ok: false, error: 'traslladat', on: 'https://institutjoanmiro.cat/gestio/' });   // PAS 187: domini propi
  if (BLOQ_GESTIO_[req.action] && fase >= BLOQ_GESTIO_[req.action]) {
    registra_(req.usuari || '', 'bloquejat: es fa a GESTIO', req.action);
    return json_({ ok: false, error: 'fet_a_gestio' });
  }

  try {
    switch (req.action) {
      case 'ping':       return json_({ ok: true, missatge: 'Connexió correcta amb rebuts_db' });
      case 'loginEmail': return json_(loginEmail_(req.email));
      case 'resum':      return json_(resum_());
      case 'llista':     return json_(llista_(req.tipus));
      case 'desa':       return json_(desa_(req.tipus, req.accio, req.dades, req.usuari, req.rol, req.forca));
      case 'generacio':  return json_(generacio_());
      case 'creaRebut':  return json_(creaRebut_(req.rebut, req.usuari, req.rol));
      case 'consulta':   return json_(consulta_(req.curs));
      case 'anulaRebut': return json_(anulaRebut_(req.num, req.motiu, req.usuari, req.rol));
      case 'editaRebut': return json_(editaRebut_(req.num, req.rebut, req.usuari, req.rol));
      case 'preparaCurs': return json_(preparaCurs_(req.curs_nou, req.quart, req.usuari, req.rol));
      case 'importaAlumnat': return json_(importaAlumnat_(req.files, req.baixa_absents, req.usuari, req.rol));
      case 'rebutsAlumne': return json_(rebutsAlumne_(req.id_alumne));
      default:           return json_({ ok: false, error: 'accio_desconeguda' });
    }
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'error_full', detall: String(err && err.message || err) });
  }
}

// ---------------------------------------------------------------------------------------------
// Accés: el correu ha de ser del domini i constar a config com a «usuari».
function loginEmail_(email) {
  const cfg = llegeixConfig_();
  const e = String(email || '').trim().toLowerCase();
  if (!e || !e.endsWith('@' + cfg.domini)) return { ok: false, error: 'usuari_no_autoritzat' };
  const u = cfg.usuaris.find((x) => x.email === e);
  if (!u) {
    registra_(e, 'accés denegat', 'no consta a config › usuari');
    return { ok: false, error: 'usuari_no_autoritzat' };
  }
  registra_(e, 'entrada', u.rol);
  return { ok: true, rol: u.rol };
}

// ---------------------------------------------------------------------------------------------
// Xifres generals (sense dades personals). Els rebuts anul·lats no compten al total.
function resum_() {
  const cfg = llegeixConfig_();
  const alumnat = llegeix_(FULL.alu), conceptes = llegeix_(FULL.conc), rebuts = llegeix_(FULL.reb);
  const nums = {}, revisar = {};
  let total = 0;
  rebuts.forEach((r) => {
    if (r.num_rebut === '' || r.num_rebut == null) return;
    nums[r.num_rebut] = true;
    if (String(r.estat).toLowerCase() === 'revisar') revisar[r.num_rebut] = true;
    if (String(r.estat).toLowerCase() !== ANULAT) total += Number(r.import) || 0;
  });
  return {
    ok: true,
    alumnat: alumnat.filter((a) => a.nom_complet && siNo_(a.actiu, true)).length,
    conceptes: conceptes.filter((c) => c.concepte && siNo_(c.actiu, true)).length,
    rebuts: Object.keys(nums).length, linies: rebuts.length, total: arrodoneix_(total),
    revisar: Object.keys(revisar).length, seguent_num_rebut: cfg.seguent_num_rebut || '',
    curs_escolar: cfg.curs_escolar || '', usuaris: cfg.usuaris.length,
  };
}

// ---------------------------------------------------------------------------------------------
// Administració: llistar
function llista_(tipus) {
  const e = ESQUEMA[tipus];
  if (!e) return { ok: false, error: 'tipus_desconegut' };
  const files = llegeix_(e.full)
    .filter((f) => f[e.id] !== '' && f[e.id] != null)
    .map((f) => fila_(e, f));
  const res = { ok: true, tipus: tipus, files: files };
  if (tipus === 'alumnat') {
    const cfg = llegeixConfig_();
    res.nivells = NIVELLS;
    res.curs_escolar = cfg.curs_escolar || '';
    res.darrera_promocio = cfg.darrera_promocio || '';
  }
  return res;
}

/** Normalitza una fila per enviar-la al navegador. */
function fila_(e, f) {
  const o = { id: Number(f[e.id]), actiu: siNo_(f.actiu, true) };
  Object.keys(e.camps).forEach((c) => {
    const def = e.camps[c], v = f[c] == null ? '' : f[c];
    if (def.diners) o[c] = v === '' ? '' : Number(v);
    else if (def.boolea) o[c] = siNo_(v, false);
    else o[c] = String(v).trim();
  });
  return o;
}

// ---------------------------------------------------------------------------------------------
// Nivells
/** «2n BTX B», «1r d'ESO», «1º ESO A», «ESO 3», «2n Batxillerat»… → «2n BAT», «1r ESO», «3r ESO». Si no s'entén, ''. */
function normalitzaNivell_(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return '';
  if (NIVELLS.indexOf(s) >= 0) return s;
  let m = s.match(/^([1-4])\s*(?:r|n|t|º|ª|o|er|on|rt|ero)?\.?\s*(?:d['’]\s*|de\s+)?(ESO|BTX|BATX?|BACH\w*|BATXILLERAT)/i);
  let n, etapa;
  if (m) { n = Number(m[1]); etapa = m[2]; }
  else {
    m = s.match(/^(ESO|BTX|BATX?|BACH\w*|BATXILLERAT)\s*([1-4])/i);
    if (!m) return '';
    n = Number(m[2]); etapa = m[1];
  }
  const eso = /^ESO$/i.test(etapa);
  if (!eso && n > 2) return '';
  return n + ['', 'r', 'n', 'r', 't'][n] + (eso ? ' ESO' : ' BAT');
}
function nivellSeguent_(n) {
  return { '1r ESO': '2n ESO', '2n ESO': '3r ESO', '3r ESO': '4t ESO', '4t ESO': '1r BAT', '1r BAT': '2n BAT' }[n] || '';
}

// ---------------------------------------------------------------------------------------------
// Noms de persona
/** Majúscula inicial a cada paraula (també després de guionet i apòstrof); partícules (de, la, i…) en minúscula.
 *  Si una paraula ja ve amb majúscules i minúscules barrejades (p. ex. «McDonald»), es respecta. */
function titol_(s, esPrimera) {
  return String(s).split(' ').filter(Boolean).map((w, i) => {
    const nucli = w.replace(/^[dl]['’]/i, '');
    if (nucli !== nucli.toLowerCase() && nucli !== nucli.toUpperCase()) return w;
    const l = w.toLowerCase();
    if (PARTICULES.indexOf(l) >= 0 && !(esPrimera && i === 0)) return l;
    const prefix = (l.match(/^[dl]['’]/) || [''])[0];
    return prefix + l.slice(prefix.length).replace(/(^|[-'’])(\p{L})/gu, (x, a, c) => a + c.toUpperCase());
  }).join(' ');
}
function netejaPart_(v) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
}
/** { nom, cognom1, cognom2 } → «Cognom1 Cognom2, Nom» (o un error) */
function composaNom_(d) {
  const nom = netejaPart_(d.nom), c1 = netejaPart_(d.cognom1), c2 = netejaPart_(d.cognom2);
  if (nom.length < 2) return { error: 'nom_obligatori', camp: 'nom' };
  if (c1.length < 2) return { error: 'cognom_obligatori', camp: 'cognom1' };
  for (const [camp, v] of [['nom', nom], ['cognom1', c1], ['cognom2', c2]]) {
    if (v && (!RE_NOM.test(v) || !/[A-Za-zÀ-ÿĀ-ſ]/.test(v))) return { error: 'caracters_invalids', camp: camp };
    if (v.length > 50) return { error: 'massa_llarg', camp: camp };
  }
  const cognoms = titol_(c1, true) + (c2 ? ' ' + titol_(c2, false) : '');
  return { valor: cognoms + ', ' + titol_(nom, true) };
}

// ---------------------------------------------------------------------------------------------
// Administració: desar (alta, modifica, baixa, reactiva)
function desa_(tipus, accio, dades, usuari, rol, forca) {
  const e = ESQUEMA[tipus];
  if (!e) return { ok: false, error: 'tipus_desconegut' };
  if (ROLS_ADMINISTRACIO.indexOf(rol) < 0) return { ok: false, error: 'sense_permis' };
  if (['alta', 'modifica', 'baixa', 'reactiva'].indexOf(accio) < 0) return { ok: false, error: 'accio_desconeguda' };
  dades = dades || {};

  // Validació (també es fa al navegador i a Netlify; aquí és la definitiva)
  const net = {};
  if (accio === 'alta' || accio === 'modifica') {
    if (tipus === 'alumnat') {
      const n = composaNom_(dades);
      if (n.error) return { ok: false, error: n.error, camp: n.camp };
      dades.nom_complet = n.valor;
    }
    for (const c in e.camps) {
      const r = valida_(e.camps[c], dades[c]);
      if (r.error) return { ok: false, error: r.error, camp: c };
      net[c] = r.valor;
    }
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, error: 'ocupat' };
  try {
    const sh = full_(e.full);
    const valors = sh.getDataRange().getValues();
    const cap = valors[0].map((c) => String(c).trim().toLowerCase());
    const col = (nom) => cap.indexOf(nom);
    [e.id, 'actiu'].concat(Object.keys(e.camps)).forEach((c) => {
      if (col(c) < 0) throw new Error('Falta la columna «' + c + '» a la pestanya ' + e.full + ' (has executat actualitzaV5?)');
    });
    const iId = col(e.id), iNom = col(e.nom), iActiu = col('actiu');

    let fila = -1;
    if (accio !== 'alta') {
      const id = Number(dades.id);
      if (!id) return { ok: false, error: 'id_invalid' };
      for (let i = 1; i < valors.length; i++) if (Number(valors[i][iId]) === id) { fila = i; break; }
      if (fila < 0) return { ok: false, error: 'no_trobat' };
    }

    // Noms repetits (sense comptar la mateixa fila). Es pot forçar si és un cas real (germans amb el mateix nom…).
    if ((accio === 'alta' || accio === 'modifica') && !forca) {
      const clau = clauNom_(net[e.nom]);
      for (let i = 1; i < valors.length; i++) {
        if (i === fila || valors[i][iId] === '') continue;
        if (clauNom_(valors[i][iNom]) === clau) {
          return { ok: false, error: 'duplicat', existent: { id: Number(valors[i][iId]), actiu: siNo_(valors[i][iActiu], true) } };
        }
      }
    }

    const escriu = (c, v) => (e.camps[c] && e.camps[c].boolea ? (v ? 'si' : 'no') : protegeix_(v));
    let nova;
    if (accio === 'alta') {
      let max = 0;
      for (let i = 1; i < valors.length; i++) max = Math.max(max, Number(valors[i][iId]) || 0);
      nova = cap.map(() => '');
      nova[iId] = max + 1;
      nova[iActiu] = 'si';
      for (const c in net) nova[col(c)] = escriu(c, net[c]);
      sh.appendRow(nova);
    } else {
      nova = valors[fila].slice();
      if (accio === 'modifica') for (const c in net) nova[col(c)] = escriu(c, net[c]);
      if (accio === 'baixa') nova[iActiu] = 'no';
      if (accio === 'reactiva') nova[iActiu] = 'si';
      sh.getRange(fila + 1, 1, 1, nova.length).setValues([nova]);
    }
    SpreadsheetApp.flush();

    const obj = {};
    cap.forEach((c, i) => { obj[c] = nova[i]; });
    for (const c in net) obj[c] = e.camps[c].boolea ? (net[c] ? 'si' : 'no') : net[c];
    const res = fila_(e, obj);
    registra_(usuari, accio + ' ' + e.etiqueta, '#' + res.id + ' ' + res[e.nom]);
    return { ok: true, fila: res };
  } finally {
    lock.releaseLock();
  }
}

/** Valida i neteja un valor segons la definició del camp. */
function valida_(def, v) {
  if (def.nivell) {
    const s = String(v == null ? '' : v).trim();
    if (s === '') return { valor: '' };
    const n = normalitzaNivell_(s);
    return n ? { valor: n } : { error: 'nivell_invalid' };
  }
  if (def.diners) {
    const s = String(v == null ? '' : v).trim().replace(',', '.');
    if (s === '') return { valor: '' };
    if (!/^\d{1,4}(\.\d{1,2})?$/.test(s) || Number(s) > MAX_IMPORT_LINIA) return { error: 'import_invalid' };
    return { valor: Number(s) };
  }
  if (def.boolea) return { valor: v === true || siNo_(v, false) };
  let s = String(v == null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').replace(/[ \t]+/g, ' ').trim();
  if (def.obligatori && s.length < (def.min || 1)) return { error: 'camp_obligatori' };
  if (s.length > def.max) return { error: 'massa_llarg' };
  if (s && def.patro && !def.patro.test(s)) return { error: 'caracters_invalids' };
  if (s && def.lletra && !/[A-Za-zÀ-ÿĀ-ſ]/.test(s)) return { error: 'caracters_invalids' };
  if (s && def.lletra) s = s.charAt(0).toUpperCase() + s.slice(1);
  return { valor: s };
}

/** Evita que un text que comença per = + - @ s'interpreti com una fórmula del full. */
function protegeix_(v) {
  return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v;
}

function clauNom_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\s,.]+/g, ' ').trim().toLowerCase();
}

// ---------------------------------------------------------------------------------------------
// Nou rebut: dades per al formulari
function generacio_() {
  const cfg = llegeixConfig_();
  const alumnes = llista_('alumnat').files.filter((a) => a.actiu)
    .map((a) => ({ id: a.id, nom: a.nom_complet, nivell: a.nivell }));
  const conceptes = llista_('conceptes').files.filter((c) => c.actiu)
    .map((c) => ({ id: c.id, concepte: c.concepte, import_habitual: c.import_habitual, devolucio: c.devolucio }));
  return {
    ok: true, alumnes: alumnes, conceptes: conceptes,
    mitjans: cfg.mitjans.length ? cfg.mitjans : ['Targeta', 'Efectiu'],
    descripcions: cfg.descripcions,
    centre: cfg.centre || 'INS JOAN MIRÓ', poblacio: cfg.poblacio || '',
    curs_escolar: cfg.curs_escolar || '',
    seguent_num_rebut: Number(cfg.seguent_num_rebut) || '',
    gestio_fase: Number(cfg.gestio_fase) || 0,
    recents: rebutsRecents_(llegeix_(FULL.reb), 15),
  };
}

/** Agrupa les files de «rebuts» per número i retorna els n darrers (el número més alt primer). */
function rebutsRecents_(files, n) {
  const per = {};
  files.forEach((f) => {
    const num = Number(f.num_rebut);
    if (!num) return;
    if (!per[num]) {
      per[num] = { num: num, data: String(f.data || ''), id_alumne: Number(f.id_alumne) || '', alumne: String(f.alumne || ''),
        nivell: String(f.nivell || ''), mitja: String(f.mitja_pagament || ''), estat: String(f.estat || ''),
        motiu: String(f.motiu_anulacio || ''), creat_per: String(f.creat_per || ''), linies: [], total: 0,
        tipus_col: String(f.tipus || ''), rebut_original: Number(f.rebut_original) || '' };
    }
    if (f.concepte !== '' || Number(f.import)) {
      per[num].linies.push({ concepte: String(f.concepte || ''), descripcio: String(f.descripcio || ''), import: Number(f.import) || 0 });
      per[num].total += Number(f.import) || 0;
    }
  });
  return Object.keys(per).map(Number).sort((a, b) => b - a).slice(0, n).map((k) => {
    per[k].total = arrodoneix_(per[k].total);
    per[k].tipus = tipusDe_(per[k].tipus_col, per[k].total);
    delete per[k].tipus_col;
    return per[k];
  });
}

/** Rebuts ordinaris vàlids d'un alumne, amb el que ja s'ha retornat i el que encara es pot retornar (devolucions). */
function rebutsAlumne_(idAlumne) {
  const id = Number(idAlumne);
  if (!Number.isInteger(id) || id <= 0) return { ok: false, error: 'alumne_invalid' };
  const tots = rebutsRecents_(llegeix_(FULL.reb), 1e9);
  const retornat = {};
  tots.forEach((r) => { if (r.tipus === DEVOLUCIO && r.estat !== ANULAT && r.rebut_original) retornat[r.rebut_original] = (retornat[r.rebut_original] || 0) - r.total; });
  const rebuts = tots.filter((r) => r.id_alumne === id && r.tipus === ORDINARI && r.estat !== ANULAT && r.total > 0)
    .map((r) => ({ num: r.num, data: r.data, total: r.total, conceptes: r.linies.map((l) => l.concepte).join(', '),
      retornat: arrodoneix_(retornat[r.num] || 0), disponible: arrodoneix_(r.total - (retornat[r.num] || 0)) }))
    .slice(0, 50);
  return { ok: true, rebuts: rebuts };
}

// ---------------------------------------------------------------------------------------------
// Nou rebut: crear-ne un
function creaRebut_(rebut, usuari, rol) {
  if (ROLS_ADMINISTRACIO.indexOf(rol) < 0) return { ok: false, error: 'sense_permis' };
  const r = rebut || {};
  const cfg = llegeixConfig_();

  // Data: aaaa-mm-dd vàlida, no anterior a DATA_MINIMA ni posterior a avui
  const data = String(r.data || '');
  const avui = dataIso_(new Date());
  const d = new Date(data + 'T12:00:00');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || isNaN(d.getTime()) || dataIso_(d) !== data) return { ok: false, error: 'data_invalida' };
  if (data > avui) return { ok: false, error: 'data_futura' };
  if (data < DATA_MINIMA) return { ok: false, error: 'data_invalida' };

  const mitjans = cfg.mitjans.length ? cfg.mitjans : ['Targeta', 'Efectiu'];
  if (mitjans.indexOf(r.mitja_pagament) < 0) return { ok: false, error: 'mitja_invalid' };

  const alumne = llista_('alumnat').files.find((a) => a.id === Number(r.id_alumne));
  if (!alumne || !alumne.actiu) return { ok: false, error: 'alumne_invalid' };

  // Versió 6: tipus del rebut (per defecte, ordinari). En una devolució TOTS els imports es desen en negatiu.
  const tipus = String(r.tipus || ORDINARI).toLowerCase() === 'devolucio' ? DEVOLUCIO : String(r.tipus || ORDINARI).toLowerCase();
  if (TIPUS.indexOf(tipus) < 0) return { ok: false, error: 'tipus_invalid' };
  const devol = tipus === DEVOLUCIO;

  const conceptes = llista_('conceptes').files;
  const linies = Array.isArray(r.linies) ? r.linies : [];
  if (!linies.length) return { ok: false, error: 'sense_linies' };
  if (linies.length > MAX_LINIES) return { ok: false, error: 'massa_linies' };
  const net = [];
  for (let i = 0; i < linies.length; i++) {
    const l = linies[i] || {};
    const c = conceptes.find((x) => x.id === Number(l.id_concepte));
    if (!c || !c.actiu) return { ok: false, error: 'concepte_invalid', linia: i };
    // Els conceptes marcats com a devolució (p. ex. «Dev. sortida») només poden anar en un rebut de devolució
    if (c.devolucio && !devol) return { ok: false, error: 'concepte_devolucio', linia: i };
    const desc = String(l.descripcio || '').trim();
    if (desc && cfg.descripcions.indexOf(desc) < 0) return { ok: false, error: 'descripcio_invalida', linia: i };
    // L'import arriba sempre en positiu; en un rebut de devolució es desa en negatiu
    const imp = valida_({ diners: true }, l.import);
    if (imp.error || imp.valor === '' || !(imp.valor > 0)) return { ok: false, error: 'import_invalid', linia: i };
    net.push({ id_concepte: c.id, concepte: c.concepte, descripcio: desc, import: devol ? -imp.valor : imp.valor });
  }
  const total = arrodoneix_(net.reduce((s, l) => s + l.import, 0));
  if (total === 0) return { ok: false, error: 'total_zero' };

  // Rebut original (opcional, només en devolucions): ha de ser un rebut ordinari vàlid del mateix alumne,
  // i el total retornat (amb les devolucions anteriors) no pot superar el que es va cobrar
  let original = '';
  if (devol && r.rebut_original !== '' && r.rebut_original != null) {
    original = Number(r.rebut_original);
    if (!Number.isInteger(original) || original <= 0) return { ok: false, error: 'original_invalid' };
    const ra = rebutsAlumne_(alumne.id);
    const o = rebutsRecents_(llegeix_(FULL.reb), 1e9).find((x) => x.num === original);
    if (!o) return { ok: false, error: 'original_no_trobat' };
    if (o.id_alumne !== alumne.id) return { ok: false, error: 'original_altre_alumne' };
    if (o.tipus !== ORDINARI || o.estat === ANULAT) return { ok: false, error: 'original_invalid' };
    const disp = (ra.rebuts.find((x) => x.num === original) || { disponible: o.total }).disponible;
    if (-total > disp + 0.005) return { ok: false, error: 'supera_original', disponible: disp };
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'ocupat' };
  try {
    const sh = full_(FULL.reb);
    const valors = sh.getDataRange().getValues();
    const cap = valors[0].map((c) => String(c).trim().toLowerCase());
    const col = (n) => cap.indexOf(n);
    ['num_rebut', 'data', 'id_alumne', 'alumne', 'nivell', 'mitja_pagament', 'id_concepte', 'concepte', 'descripcio',
      'import', 'estat', 'creat_per', 'creat_el', 'curs_escolar', 'tipus', 'rebut_original'].forEach((c) => {
      if (col(c) < 0) throw new Error('Falta la columna «' + c + '» a la pestanya rebuts (has executat actualitzaV6?)');
    });

    // Protecció contra un doble clic / reintent: mateix usuari, alumne i total en els darrers 2 minuts
    const ara = new Date();
    const fa2min = Utilities.formatDate(new Date(ara.getTime() - 120000), 'Europe/Madrid', 'yyyy-MM-dd HH:mm:ss');
    for (let i = valors.length - 1; i >= Math.max(1, valors.length - 40); i--) {
      const f = valors[i];
      const ce = f[col('creat_el')];
      const creat = ce instanceof Date ? Utilities.formatDate(ce, 'Europe/Madrid', 'yyyy-MM-dd HH:mm:ss') : String(ce);
      if (String(f[col('creat_per')]) === usuari && Number(f[col('id_alumne')]) === alumne.id && creat >= fa2min
        && String(f[col('estat')]) !== ANULAT) {
        const num = Number(f[col('num_rebut')]);
        const previ = rebutsRecents_(llegeix_(FULL.reb), 40).find((x) => x.num === num);
        if (previ && Math.abs(previ.total - total) < 0.005 && previ.linies.length === net.length) {
          return { ok: true, repetit: true, rebut: previ, seguent_num_rebut: Number(llegeixConfig_().seguent_num_rebut) || '' };
        }
      }
    }

    // Número: el de config, però mai inferior al màxim que ja hi ha + 1
    let max = 0;
    for (let i = 1; i < valors.length; i++) max = Math.max(max, Number(valors[i][col('num_rebut')]) || 0);
    const num = Math.max(Number(cfg.seguent_num_rebut) || 0, max + 1);
    const creatEl = Utilities.formatDate(ara, 'Europe/Madrid', 'yyyy-MM-dd HH:mm:ss');

    const noves = net.map((l) => {
      const f = cap.map(() => '');
      f[col('num_rebut')] = num; f[col('data')] = data; f[col('id_alumne')] = alumne.id;
      f[col('alumne')] = protegeix_(alumne.nom_complet); f[col('nivell')] = alumne.nivell;
      f[col('mitja_pagament')] = r.mitja_pagament; f[col('id_concepte')] = l.id_concepte;
      f[col('concepte')] = protegeix_(l.concepte); f[col('descripcio')] = l.descripcio; f[col('import')] = l.import;
      f[col('estat')] = 'vàlid'; f[col('creat_per')] = usuari; f[col('creat_el')] = creatEl;
      f[col('curs_escolar')] = cfg.curs_escolar || '';
      f[col('tipus')] = tipus; f[col('rebut_original')] = original;
      return f;
    });
    sh.getRange(valors.length + 1, 1, noves.length, cap.length).setValues(noves);
    desaConfig_('seguent_num_rebut', num + 1);
    SpreadsheetApp.flush();

    registra_(usuari, devol ? 'devolució' : 'rebut', '#' + num + ' ' + alumne.nom_complet + ' · ' + total.toFixed(2) + ' €' + (original ? ' · retorn del #' + original : ''));
    return {
      ok: true, seguent_num_rebut: num + 1,
      rebut: { num: num, data: data, id_alumne: alumne.id, alumne: alumne.nom_complet, nivell: alumne.nivell,
        mitja: r.mitja_pagament, estat: 'vàlid', creat_per: usuari, total: total, tipus: tipus, rebut_original: original,
        linies: net.map((l) => ({ concepte: l.concepte, descripcio: l.descripcio, import: l.import })) },
    };
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------------------------------------
// Anul·lar un rebut (només admins). No s'esborra: totes les seves files passen a «anul·lat», amb el motiu.
function anulaRebut_(num, motiu, usuari, rol) {
  if (rol !== 'admin') return { ok: false, error: 'sense_permis' };
  const n = Number(num);
  if (!Number.isInteger(n) || n <= 0) return { ok: false, error: 'num_invalid' };
  const m = String(motiu == null ? '' : motiu).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (m.length < 5) return { ok: false, error: 'motiu_obligatori' };
  if (m.length > 200) return { ok: false, error: 'massa_llarg' };

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, error: 'ocupat' };
  try {
    const sh = full_(FULL.reb);
    const valors = sh.getDataRange().getValues();
    const cap = valors[0].map((c) => String(c).trim().toLowerCase());
    const col = (c) => cap.indexOf(c);
    ['num_rebut', 'estat', 'motiu_anulacio', 'anulat_per', 'anulat_el'].forEach((c) => {
      if (col(c) < 0) throw new Error('Falta la columna «' + c + '» a la pestanya rebuts (has executat actualitzaV5?)');
    });
    const files = [];
    for (let i = 1; i < valors.length; i++) if (Number(valors[i][col('num_rebut')]) === n) files.push(i);
    if (!files.length) return { ok: false, error: 'no_trobat' };
    if (String(valors[files[0]][col('estat')]) === ANULAT) return { ok: false, error: 'ja_anulat' };
    const quan = Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd HH:mm:ss');
    let total = 0;
    files.forEach((i) => {
      const f = valors[i].slice();
      total += Number(f[col('import')]) || 0;
      f[col('estat')] = ANULAT; f[col('motiu_anulacio')] = protegeix_(m); f[col('anulat_per')] = usuari; f[col('anulat_el')] = quan;
      sh.getRange(i + 1, 1, 1, f.length).setValues([f]);
    });
    SpreadsheetApp.flush();
    registra_(usuari, 'anul·la rebut', '#' + n + ' · ' + arrodoneix_(total).toFixed(2) + ' € · ' + m);
    return { ok: true, num: n, estat: ANULAT, motiu: m, anulat_per: usuari, anulat_el: quan };
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------------------------------------
// Versió 7 · Editar un rebut (admin i secretaria). Només es poden canviar la data, el nivell, el mitjà de pagament i
// les línies (concepte, descripció i import). El número, l'alumne, el tipus i el rebut original no canvien. Els rebuts
// anul·lats no es poden editar. Queda al registre (abans → després) i a les columnes «modificat_per» i «modificat_el».
function editaRebut_(num, rebut, usuari, rol) {
  if (ROLS_ADMINISTRACIO.indexOf(rol) < 0) return { ok: false, error: 'sense_permis' };
  const n = Number(num);
  if (!Number.isInteger(n) || n <= 0) return { ok: false, error: 'num_invalid' };
  const r = rebut || {}, cfg = llegeixConfig_();
  const data = String(r.data || '');
  const d = new Date(data + 'T12:00:00');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || isNaN(d.getTime()) || dataIso_(d) !== data || data < DATA_MINIMA) return { ok: false, error: 'data_invalida' };
  if (data > dataIso_(new Date())) return { ok: false, error: 'data_futura' };
  if (NIVELLS.indexOf(String(r.nivell || '')) < 0) return { ok: false, error: 'nivell_invalid' };
  const mitjans = cfg.mitjans.length ? cfg.mitjans : ['Targeta', 'Efectiu'];

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'ocupat' };
  try {
    const sh = full_(FULL.reb);
    const valors = sh.getDataRange().getValues();
    const cap = valors[0].map((c) => String(c).trim().toLowerCase());
    const col = (c) => cap.indexOf(c);
    const files = [];
    for (let i = 1; i < valors.length; i++) if (Number(valors[i][col('num_rebut')]) === n) files.push(i);
    if (!files.length) return { ok: false, error: 'no_trobat' };
    const f0 = valors[files[0]];
    if (String(f0[col('estat')]) === ANULAT) return { ok: false, error: 'ja_anulat' };
    const mitjaAbans = String(f0[col('mitja_pagament')] || '');
    if (mitjans.indexOf(r.mitja_pagament) < 0 && r.mitja_pagament !== mitjaAbans) return { ok: false, error: 'mitja_invalid' };
    const totalAbans = arrodoneix_(files.reduce((t, i) => t + (Number(valors[i][col('import')]) || 0), 0));
    const tipus = tipusDe_(col('tipus') >= 0 ? f0[col('tipus')] : '', totalAbans), devol = tipus === DEVOLUCIO;
    const conceptesAbans = files.map((i) => Number(valors[i][col('id_concepte')]));
    // Línies (l'import arriba en positiu; en una devolució es desa en negatiu)
    const conceptes = llista_('conceptes').files, linies = Array.isArray(r.linies) ? r.linies : [];
    if (!linies.length) return { ok: false, error: 'sense_linies' };
    if (linies.length > MAX_LINIES) return { ok: false, error: 'massa_linies' };
    const net = [];
    for (let i = 0; i < linies.length; i++) {
      const l = linies[i] || {};
      const c = conceptes.find((x) => x.id === Number(l.id_concepte));
      if (!c || (!c.actiu && conceptesAbans.indexOf(c.id) < 0)) return { ok: false, error: 'concepte_invalid', linia: i };
      if (c.devolucio && !devol) return { ok: false, error: 'concepte_devolucio', linia: i };
      const desc = String(l.descripcio || '').trim();
      if (desc && cfg.descripcions.indexOf(desc) < 0 && !files.some((k) => String(valors[k][col('descripcio')]) === desc)) return { ok: false, error: 'descripcio_invalida', linia: i };
      const imp = valida_({ diners: true }, l.import);
      if (imp.error || imp.valor === '' || !(imp.valor > 0)) return { ok: false, error: 'import_invalid', linia: i };
      net.push({ id_concepte: c.id, concepte: c.concepte, descripcio: desc, import: devol ? -imp.valor : imp.valor });
    }
    const total = arrodoneix_(net.reduce((t, l) => t + l.import, 0));
    if (total === 0) return { ok: false, error: 'total_zero' };
    // Una devolució no pot retornar més del que es va cobrar al rebut original (sense comptar-hi aquesta mateixa)
    const original = col('rebut_original') >= 0 ? Number(f0[col('rebut_original')]) || '' : '';
    if (devol && original) {
      const ra = rebutsAlumne_(Number(f0[col('id_alumne')]));
      const o = (ra.rebuts || []).find((x) => x.num === original);
      const disp = o ? o.disponible - totalAbans : null;   // totalAbans és negatiu: es torna a sumar el que ja retornava
      if (disp !== null && -total > disp + 0.005) return { ok: false, error: 'supera_original', disponible: arrodoneix_(disp) };
    }
    const iModPer = afegeixColumna_(sh, 'modificat_per'), iModEl = afegeixColumna_(sh, 'modificat_el');
    const ample = Math.max(cap.length, iModPer + 1, iModEl + 1);
    const quan = Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd HH:mm:ss');
    const abans = '#' + n + ' ' + String(f0[col('data')] instanceof Date ? dataIso_(f0[col('data')]) : f0[col('data')]).slice(0, 10) + ' · ' + f0[col('nivell')] + ' · ' + mitjaAbans + ' · ' +
      files.map((i) => valors[i][col('concepte')] + ' ' + arrodoneix_(Number(valors[i][col('import')]) || 0).toFixed(2)).join(' + ');
    const fila = (base, l) => {
      const f = base.slice(); while (f.length < ample) f.push('');
      f[col('data')] = data; f[col('nivell')] = r.nivell; f[col('mitja_pagament')] = r.mitja_pagament;
      f[col('id_concepte')] = l.id_concepte; f[col('concepte')] = protegeix_(l.concepte); f[col('descripcio')] = l.descripcio; f[col('import')] = l.import;
      f[iModPer] = usuari; f[iModEl] = quan;
      return f;
    };
    // Les files que ja hi ha es reescriuen; si n'hi ha de més, s'afegeixen al final; si en sobren, s'esborren
    net.forEach((l, k) => {
      if (k < files.length) sh.getRange(files[k] + 1, 1, 1, ample).setValues([fila(valors[files[k]], l)]);
      else sh.appendRow(fila(valors[files[0]], l));
    });
    for (let k = files.length - 1; k >= net.length; k--) sh.deleteRow(files[k] + 1);
    SpreadsheetApp.flush();
    registra_(usuari, 'edita rebut', abans + '  →  ' + data + ' · ' + r.nivell + ' · ' + r.mitja_pagament + ' · ' + net.map((l) => l.concepte + ' ' + l.import.toFixed(2)).join(' + '));
    return { ok: true, num: n, total: total, modificat_per: usuari, modificat_el: quan };
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------------------------------------
// Consulta / Informes: les files de «rebuts» d'un curs (o de tots), en format compacte.
// El filtratge, els totals, el PDF i l'xlsx es fan al navegador.
function consulta_(curs) {
  const cfg = llegeixConfig_();
  const actual = cfg.curs_escolar || '';
  const tots = curs === 'tots';
  const triat = tots ? '' : (/^\d{4}-\d{4}$/.test(String(curs || '')) ? curs : actual);
  const totes = llegeix_(FULL.reb).filter((f) => Number(f.num_rebut));
  const cursos = {};
  totes.forEach((f) => { if (f.curs_escolar) cursos[f.curs_escolar] = true; });
  if (actual) cursos[actual] = true;
  // Tipus de cada rebut (la columna o, als rebuts antics, el signe del total)
  const totalPer = {}, tipusCol = {};
  totes.forEach((f) => { const n = Number(f.num_rebut); totalPer[n] = (totalPer[n] || 0) + (Number(f.import) || 0); if (f.tipus) tipusCol[n] = f.tipus; });
  const files = totes
    .filter((f) => tots || !triat || String(f.curs_escolar || '') === triat)
    .map((f) => ({
      tipus: tipusDe_(tipusCol[Number(f.num_rebut)], totalPer[Number(f.num_rebut)]), rebut_original: Number(f.rebut_original) || '',
      num: Number(f.num_rebut), data: String(f.data || '').slice(0, 10), id_alumne: Number(f.id_alumne) || '', id_concepte: Number(f.id_concepte) || '',
      alumne: String(f.alumne || ''), nivell: String(f.nivell || ''), mitja: String(f.mitja_pagament || ''),
      concepte: String(f.concepte || ''), descripcio: String(f.descripcio || ''), import: Number(f.import) || 0,
      estat: String(f.estat || ''), creat_per: String(f.creat_per || ''), curs: String(f.curs_escolar || ''),
      motiu: String(f.motiu_anulacio || ''), anulat_per: String(f.anulat_per || ''),
    }));
  return {
    ok: true, files: files, curs: tots ? 'tots' : triat, curs_actual: actual,
    cursos: Object.keys(cursos).sort().reverse(), nivells: NIVELLS, tipus: TIPUS,
    mitjans: cfg.mitjans.length ? cfg.mitjans : ['Targeta', 'Efectiu'], descripcions: cfg.descripcions,
    conceptes: llista_('conceptes').files.map((c) => c.concepte),
    // Versió 7: per editar un rebut (id, actiu i si és de devolució)
    conceptes_def: llista_('conceptes').files.map((c) => ({ id: c.id, concepte: c.concepte, actiu: c.actiu, devolucio: c.devolucio, import_habitual: c.import_habitual })),
    centre: cfg.centre || 'INS JOAN MIRÓ', poblacio: cfg.poblacio || '',
  };
}

// ---------------------------------------------------------------------------------------------
// Curs nou (només admins)
/** Canvia el curs escolar i fa passar l'alumnat actiu al nivell següent. 2n BAT → baixa; 4t ESO → 1r BAT o baixa. */
function preparaCurs_(cursNou, quart, usuari, rol) {
  if (rol !== 'admin') return { ok: false, error: 'sense_permis' };
  const cfg = llegeixConfig_();
  const m = String(cursNou || '').match(/^(\d{4})-(\d{4})$/);
  if (!m || Number(m[2]) !== Number(m[1]) + 1) return { ok: false, error: 'curs_invalid' };
  if (cfg.curs_escolar && cursNou <= cfg.curs_escolar) return { ok: false, error: 'curs_no_posterior' };
  if (cfg.darrera_promocio === cursNou) return { ok: false, error: 'ja_preparat' };
  if (['bat', 'baixa'].indexOf(quart) < 0) return { ok: false, error: 'peticio_invalida' };

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'ocupat' };
  try {
    const sh = full_(FULL.alu);
    const valors = sh.getDataRange().getValues();
    const cap = valors[0].map((c) => String(c).trim().toLowerCase());
    const iN = cap.indexOf('nivell'), iA = cap.indexOf('actiu'), iNom = cap.indexOf('nom_complet');
    if (iN < 0 || iA < 0) throw new Error('Falten les columnes «nivell» o «actiu» a alumnat');
    const comptes = { promocionats: 0, baixes: 0, sense_nivell: 0 };
    const nivells = [], actius = [];
    for (let i = 1; i < valors.length; i++) {
      let niv = String(valors[i][iN] || ''), act = valors[i][iA];
      if (siNo_(act, true) && String(valors[i][iNom] || '').trim()) {
        if (niv === '2n BAT' || (niv === '4t ESO' && quart === 'baixa')) { act = 'no'; comptes.baixes++; }
        else if (nivellSeguent_(niv)) { niv = nivellSeguent_(niv); comptes.promocionats++; }
        else comptes.sense_nivell++;
      }
      nivells.push([niv]); actius.push([act]);
    }
    if (nivells.length) {
      sh.getRange(2, iN + 1, nivells.length, 1).setValues(nivells);
      sh.getRange(2, iA + 1, actius.length, 1).setValues(actius);
    }
    desaConfig_('curs_escolar', cursNou);
    desaConfig_('darrera_promocio', cursNou);
    SpreadsheetApp.flush();
    registra_(usuari, 'curs nou', cursNou + ' · ' + comptes.promocionats + ' promocionats, ' + comptes.baixes + ' baixes');
    return { ok: true, curs_escolar: cursNou, comptes: comptes };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Importa l'alumnat (p. ex. exportat de Clickedu): [{ nom_complet: «Cognoms, Nom», nivell }].
 * Qui ja hi és (mateix nom) → s'actualitza el nivell i es reactiva. Qui no hi és → alta.
 * baixa_absents: els actius que no surten al fitxer es donen de baixa.
 */
function importaAlumnat_(files, baixaAbsents, usuari, rol) {
  if (rol !== 'admin') return { ok: false, error: 'sense_permis' };
  if (!Array.isArray(files) || !files.length) return { ok: false, error: 'sense_files' };
  if (files.length > 3000) return { ok: false, error: 'massa_files' };

  // Validació de cada fila
  const vistes = {}, bones = [], descartades = [];
  files.forEach((f, i) => {
    const parts = String((f && f.nom_complet) || '').split(',');
    const n = parts.length === 2 ? composaNom_({ cognom1: parts[0], nom: parts[1] }) : { error: 'format_nom' };
    const nivell = normalitzaNivell_(f && f.nivell);
    if (n.error || !nivell) { descartades.push({ fila: i + 1, nom: String((f && f.nom_complet) || '').slice(0, 60), motiu: n.error || 'nivell_invalid' }); return; }
    const clau = clauNom_(n.valor);
    if (vistes[clau]) { descartades.push({ fila: i + 1, nom: n.valor, motiu: 'repetit_al_fitxer' }); return; }
    vistes[clau] = true;
    bones.push({ nom: n.valor, nivell: nivell, clau: clau });
  });
  if (!bones.length) return { ok: false, error: 'cap_fila_valida', descartades: descartades.slice(0, 50) };

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, error: 'ocupat' };
  try {
    const sh = full_(FULL.alu);
    const valors = sh.getDataRange().getValues();
    const cap = valors[0].map((c) => String(c).trim().toLowerCase());
    const iId = cap.indexOf('id_alumne'), iNom = cap.indexOf('nom_complet'), iN = cap.indexOf('nivell'), iA = cap.indexOf('actiu');
    if ([iId, iNom, iN, iA].some((x) => x < 0)) throw new Error('Falten columnes a alumnat');
    const perClau = {};
    let max = 0;
    for (let i = 1; i < valors.length; i++) {
      max = Math.max(max, Number(valors[i][iId]) || 0);
      const k = clauNom_(valors[i][iNom]);
      if (k && perClau[k] === undefined) perClau[k] = i;
    }
    const comptes = { actualitzats: 0, reactivats: 0, sense_canvis: 0, nous: 0, baixes: 0, descartades: descartades.length };
    const trobats = {};
    const noves = [];
    bones.forEach((b) => {
      const i = perClau[b.clau];
      if (i !== undefined) {
        trobats[i] = true;
        const eraActiu = siNo_(valors[i][iA], true);
        if (!eraActiu) { valors[i][iA] = 'si'; comptes.reactivats++; }
        if (String(valors[i][iN]) !== b.nivell) { valors[i][iN] = b.nivell; if (eraActiu) comptes.actualitzats++; }
        else if (eraActiu) comptes.sense_canvis++;
      } else {
        const f = cap.map(() => '');
        f[iId] = ++max; f[iNom] = protegeix_(b.nom); f[iN] = b.nivell; f[iA] = 'si';
        noves.push(f); comptes.nous++;
      }
    });
    if (baixaAbsents) {
      for (let i = 1; i < valors.length; i++) {
        if (!trobats[i] && String(valors[i][iNom] || '').trim() && siNo_(valors[i][iA], true)) { valors[i][iA] = 'no'; comptes.baixes++; }
      }
    }
    if (valors.length > 1) {
      sh.getRange(2, iN + 1, valors.length - 1, 1).setValues(valors.slice(1).map((f) => [f[iN]]));
      sh.getRange(2, iA + 1, valors.length - 1, 1).setValues(valors.slice(1).map((f) => [f[iA]]));
    }
    if (noves.length) sh.getRange(valors.length + 1, 1, noves.length, cap.length).setValues(noves);
    SpreadsheetApp.flush();
    registra_(usuari, 'importa alumnat', JSON.stringify(comptes));
    return { ok: true, comptes: comptes, descartades: descartades.slice(0, 50) };
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------------------------------------
// Configuració
/** Canvia el valor d'una clau de config (la primera fila amb aquesta clau; si no n'hi ha, la crea). */
function desaConfig_(clau, valor) {
  const sh = full_(FULL.conf);
  const valors = sh.getDataRange().getValues();
  const cap = valors[0].map((c) => String(c).trim().toLowerCase());
  const iC = cap.indexOf('clau'), iV = cap.indexOf('valor');
  for (let i = 1; i < valors.length; i++) {
    if (String(valors[i][iC]).trim().toLowerCase() === clau) { sh.getRange(i + 1, iV + 1).setValue(valor); return; }
  }
  const f = cap.map(() => ''); f[iC] = clau; f[iV] = valor; sh.appendRow(f);
}

// ---------------------------------------------------------------------------------------------
// Còpia de seguretat diària a una carpeta de Drive (es conserven les COPIES_A_CONSERVAR darreres)
function copiaSeguretat() {
  const ss = ssRebuts_();
  const fitxer = DriveApp.getFileById(ss.getId());
  const carpeta = carpetaCopies_(fitxer);
  const prefix = ss.getName() + ' · còpia ';
  const nom = prefix + Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd HH.mm');
  fitxer.makeCopy(nom, carpeta);
  const copies = [];
  const it = carpeta.getFiles();
  while (it.hasNext()) { const f = it.next(); if (f.getName().indexOf(prefix) === 0) copies.push(f); }
  copies.sort((a, b) => b.getDateCreated() - a.getDateCreated());
  copies.slice(COPIES_A_CONSERVAR).forEach((f) => f.setTrashed(true));
  registra_('sistema', 'còpia de seguretat', nom + ' (' + Math.min(copies.length, COPIES_A_CONSERVAR) + ' còpies guardades)');
  console.log('Còpia feta: ' + nom + ' a la carpeta «' + carpeta.getName() + '»');
}
function carpetaCopies_(fitxer) {
  const NOM = 'rebuts_db · còpies de seguretat';
  const pares = fitxer.getParents();
  const pare = pares.hasNext() ? pares.next() : DriveApp.getRootFolder();
  const ja = pare.getFoldersByName(NOM);
  return ja.hasNext() ? ja.next() : pare.createFolder(NOM);
}
/** Executa-la UNA vegada (al full real): programa la còpia cada nit entre les 2 i les 3 i en fa una ara. */
function installaCopiaDiaria() {
  ScriptApp.getProjectTriggers().forEach((t) => { if (t.getHandlerFunction() === 'copiaSeguretat') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('copiaSeguretat').timeBased().everyDays(1).atHour(2).inTimezone('Europe/Madrid').create();
  copiaSeguretat();
  console.log('Còpia diària programada (cada nit entre les 2 i les 3).');
}
/** Per aturar les còpies automàtiques. */
function aturaCopiaDiaria() {
  ScriptApp.getProjectTriggers().forEach((t) => { if (t.getHandlerFunction() === 'copiaSeguretat') ScriptApp.deleteTrigger(t); });
  console.log('Còpia diària aturada.');
}

// ---------------------------------------------------------------------------------------------
// Actualitzacions de l'estructura del full (executar des de l'editor; es poden repetir sense perill)
function actualitzaV3() {
  const resultat = [];
  [FULL.alu, FULL.reb].forEach((nom) => {
    const sh = full_(nom);
    const valors = sh.getDataRange().getValues();
    const cap = valors[0].map((c) => String(c).trim().toLowerCase());
    let i = cap.indexOf('nivell');
    if (i < 0) {
      i = cap.indexOf('grup');
      if (i < 0) throw new Error('No hi ha ni «grup» ni «nivell» a ' + nom);
      sh.getRange(1, i + 1).setValue('nivell');
    }
    let canvis = 0, buits = 0;
    const col = valors.slice(1).map((f) => {
      const n = normalitzaNivell_(f[i]);
      if (String(f[i]) !== n) canvis++;
      if (!n && String(f[i]).trim()) buits++;
      return [n];
    });
    if (col.length) sh.getRange(2, i + 1, col.length, 1).setValues(col);
    resultat.push(nom + ': ' + canvis + ' valors canviats' + (buits ? ', ' + buits + ' no reconeguts (queden en blanc)' : ''));
  });
  console.log(resultat.join('\n'));
}

function actualitzaV5() {
  actualitzaV3();
  const res = [];
  // conceptes › devolucio
  const shC = full_(FULL.conc);
  const iDev = afegeixColumna_(shC, 'devolucio');
  const vc = shC.getDataRange().getValues();
  const capC = vc[0].map((c) => String(c).trim().toLowerCase());
  const iCon = capC.indexOf('concepte');
  let marcats = 0;
  const colDev = vc.slice(1).map((f) => {
    let v = String(f[iDev] || '').trim().toLowerCase();
    if (!v) { v = /^dev/i.test(String(f[iCon] || '')) ? 'si' : 'no'; if (v === 'si') marcats++; }
    return [v];
  });
  if (colDev.length) shC.getRange(2, iDev + 1, colDev.length, 1).setValues(colDev);
  res.push('conceptes: columna «devolucio» (' + marcats + ' marcats com a devolució)');
  // rebuts › anul·lació
  const shR = full_(FULL.reb);
  ['motiu_anulacio', 'anulat_per', 'anulat_el'].forEach((c) => afegeixColumna_(shR, c));
  res.push('rebuts: columnes «motiu_anulacio», «anulat_per», «anulat_el»');
  console.log(res.join('\n'));
}

/** Versió 6: rebuts amb tipus (ordinari / devolució) i rebut original. Es pot repetir sense perill. */
function actualitzaV6() {
  actualitzaV5();
  const sh = full_(FULL.reb);
  const iT = afegeixColumna_(sh, 'tipus');
  afegeixColumna_(sh, 'rebut_original');
  const valors = sh.getDataRange().getValues(), cap = valors[0].map((c) => String(c).trim().toLowerCase());
  const iN = cap.indexOf('num_rebut'), iI = cap.indexOf('import');
  const total = {}, pos = {}, neg = {};
  for (let i = 1; i < valors.length; i++) {
    const n = Number(valors[i][iN]), imp = Number(valors[i][iI]) || 0;
    if (!n) continue;
    total[n] = (total[n] || 0) + imp;
    if (imp > 0) pos[n] = true;
    if (imp < 0) neg[n] = true;
  }
  // Rebuts antics que barregen cobraments i devolucions: es classifiquen pel signe del total; es llisten per revisar-los
  const mixtos = Object.keys(total).filter((n) => pos[n] && neg[n]);
  let omplerts = 0, dev = 0;
  const col = valors.slice(1).map((f) => {
    const n = Number(f[iN]);
    if (String(f[iT] || '').trim() || !n) return [f[iT]];
    omplerts++;
    const t = total[n] < 0 ? DEVOLUCIO : ORDINARI; if (t === DEVOLUCIO) dev++;
    return [t];
  });
  if (col.length) sh.getRange(2, iT + 1, col.length, 1).setValues(col);
  console.log('rebuts: columnes «tipus» i «rebut_original» · ' + omplerts + ' files amb el tipus omplert (' + dev + ' de devolució)');
  console.log(mixtos.length ? 'Rebuts que barregen cobraments i devolucions (classificats pel signe del total; reviseu-los): ' + mixtos.map((n) => '#' + n + ' (' + arrodoneix_(total[n]).toFixed(2) + ' €)').join(', ')
    : 'Cap rebut barreja cobraments i devolucions.');
}

/** Afegeix una columna al final de la capçalera si no hi és. Retorna l'índex (0…). */
function afegeixColumna_(sh, nom) {
  const cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map((c) => String(c).trim().toLowerCase());
  const i = cap.indexOf(nom);
  if (i >= 0) return i;
  sh.getRange(1, cap.length + 1).setValue(nom);
  return cap.length;
}

// ---------------------------------------------------------------------------------------------
// Lectura del full
function full_(nom) {
  const sh = ssRebuts_().getSheetByName(nom);
  if (!sh) throw new Error('Falta la pestanya «' + nom + '»');
  return sh;
}

/** Llegeix una pestanya com a llista d'objectes {capçalera: valor}. */
function llegeix_(nom) {
  const valors = full_(nom).getDataRange().getValues();
  if (valors.length < 2) return [];
  const cap = valors[0].map((c) => String(c).trim().toLowerCase());
  return valors.slice(1)
    .filter((f) => f.some((v) => v !== '' && v != null))
    .map((f) => {
      const o = {};
      cap.forEach((c, i) => { if (c) o[c] = f[i] instanceof Date ? dataIso_(f[i]) : f[i]; });
      return o;
    });
}

function llegeixConfig_() {
  const cfg = { domini: 'institutjoanmiro.cat', usuaris: [], mitjans: [], descripcions: [] };
  llegeix_(FULL.conf).forEach((f) => {
    const clau = String(f.clau || '').trim().toLowerCase();
    const valor = String(f.valor == null ? '' : f.valor).trim();
    if (!clau) return;
    if (clau === 'usuari') {
      const email = valor.toLowerCase();
      const rol = String(f.detall || '').trim().toLowerCase();
      if (email) cfg.usuaris.push({ email: email, rol: ROLS.indexOf(rol) >= 0 ? rol : 'consulta' });
    } else if (clau === 'mitja_pagament') { if (valor) cfg.mitjans.push(valor); }
    else if (clau === 'descripcio') { if (valor) cfg.descripcions.push(valor); }
    else cfg[clau] = clau === 'domini' ? valor.toLowerCase() : valor;
  });
  return cfg;
}

// Registre (pestanya «registre», es crea sola)
function registra_(usuari, accio, detall) {
  try {
    const ss = ssRebuts_();
    let sh = ss.getSheetByName(FULL.reg);
    if (!sh) {
      sh = ss.insertSheet(FULL.reg);
      sh.appendRow(['data', 'usuari', 'accio', 'detall']);
      sh.setFrozenRows(1);
    }
    sh.appendRow([Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd HH:mm:ss'), usuari, accio, protegeix_(String(detall || ''))]);
  } catch (err) { console.error('registre', err); }
}

// ---------------------------------------------------------------------------------------------
// Utilitats
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function siNo_(v, perDefecte) {
  if (v === true) return true;
  if (v === false) return false;
  const s = String(v == null ? '' : v).trim().toLowerCase();
  if (!s) return perDefecte;
  return ['si', 'sí', 'true', '1', 'x'].indexOf(s) >= 0;
}
function dataIso_(d) { return Utilities.formatDate(d, 'Europe/Madrid', 'yyyy-MM-dd'); }
function arrodoneix_(n) { return Math.round(n * 100) / 100; }

// ---------------------------------------------------------------------------------------------
// Proves des de l'editor (tria la funció al desplegable i prem ▶ Executa)

/** Comprova que el full té les pestanyes i mostra les xifres generals. */
function comprova() {
  [FULL.alu, FULL.conc, FULL.reb, FULL.conf].forEach((n) => full_(n));
  console.log(JSON.stringify(resum_(), null, 2));
}

/** Comprova que el teu correu té accés (ha de sortir ok: true, rol: admin). */
function provaLogin() {
  const email = Session.getActiveUser().getEmail();
  console.log(email, JSON.stringify(loginEmail_(email)));
}

  return { resum_: resum_, llista_: llista_, desa_: desa_, generacio_: generacio_, rebutsAlumne_: rebutsAlumne_, creaRebut_: creaRebut_,
    anulaRebut_: anulaRebut_, editaRebut_: editaRebut_, consulta_: consulta_, preparaCurs_: preparaCurs_, importaAlumnat_: importaAlumnat_,
    copiaSeguretat: copiaSeguretat, llegeixConfig_: llegeixConfig_, desaConfig_: desaConfig_, registra_: registra_ };
})();
// Executa-la des de l'editor (GESTIO) abans de cada fase: còpia de rebuts_db a la carpeta «rebuts_db · còpies de seguretat»
function copiaRebuts() { REBUTS_.copiaSeguretat(); }

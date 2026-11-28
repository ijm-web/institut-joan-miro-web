// Secció Consulta / Informes: filtres combinats sobre totes les línies de rebuts,
// tres vistes (rebuts, detall per concepte, resums), informe PDF i descàrrega xlsx.
// Les llibreries de PDF (jsPDF) i d'xlsx (SheetJS) es carreguen només quan es fan servir.
(function () {
  const $ = (id) => document.getElementById(id);
  const R = () => window.Rebut;
  const PAS = 50;
  const LLIBRERIES = {
    pdf: ['https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
      'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'],
    xlsx: ['https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'],
  };
  const ANULAT = 'anul·lat';
  const ICONA_ANULA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/></svg>';
  const ICONA_LLAPIS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';
  const ICONA_IMPRESSORA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/></svg>';

  const pla = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[,.]/g, ' ');
  const col = new Intl.Collator('ca', { sensitivity: 'base', numeric: true });
  const euros = (n) => R().euros(n);
  const avuiIso = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
  const numero = (s) => { const t = String(s || '').replace('€', '').replace(/\s/g, '').replace(',', '.'); return t === '' || isNaN(Number(t)) ? null : Number(t); };

  const estat = { dades: null, vista: 'rebuts', limit: PAS, ordre: { rebuts: ['num', -1], linies: ['num', -1] }, iniciat: false, obsolet: false };
  let resultat = { linies: [], rebuts: [] };

  document.addEventListener('rebuts:seccio', (e) => {
    if (e.detail !== 'consulta') return;
    if (!estat.iniciat) { estat.iniciat = true; prepara(); carrega(); }
    else if (estat.obsolet) carrega();
  });
  document.addEventListener('rebuts:nou-rebut', () => { estat.obsolet = true; });
  document.addEventListener('rebuts:dades', () => { estat.obsolet = true; });

  // ------------------------------------------------------------------ càrrega
  // curs: '' = curs actual (config), '2025-2026', o 'tots'. Per anar ràpid, només es baixen les línies d'aquell curs.
  async function carrega(curs) {
    estat.obsolet = false;
    if (curs === undefined) curs = estat.curs || '';
    $('consCarregant').hidden = false; $('consCarregant').textContent = 'Carregant…';
    const r = await window.Rebuts.api('/api/consulta' + (curs ? '?curs=' + encodeURIComponent(curs) : ''));
    if (!r.ok) { $('consCarregant').textContent = 'No s\'han pogut carregar els rebuts (' + (r.error || 'error') + ').'; return; }
    r.files.forEach((f) => { f.clau = pla(f.alumne); f.anulat = f.estat === ANULAT; });
    estat.dades = r;
    estat.curs = r.curs;
    omplirSelects();
    $('consCarregant').hidden = true; $('consCos').hidden = false;
    aplica();
  }

  function omplirSelects() {
    const d = estat.dades, f = $('consFiltres');
    const unics = (k) => [...new Set(d.files.map((x) => x[k]).filter(Boolean))];
    const posa = (nom, valors) => {
      const sel = f.elements[nom], actual = sel.value;
      sel.length = 1;
      valors.forEach((v) => sel.add(new Option(v, v)));
      if ([...sel.options].some((o) => o.value === actual)) sel.value = actual;
    };
    posa('nivell', d.nivells.concat(unics('nivell').filter((n) => !d.nivells.includes(n))));
    posa('mitja', [...new Set(d.mitjans.concat(unics('mitja')))]);
    posa('concepte', [...new Set(d.conceptes.concat(unics('concepte')))].sort(col.compare));
    posa('descripcio', [...new Set(d.descripcions.concat(unics('descripcio')))]);
    posa('estat', [...new Set(['vàlid', ANULAT].concat(unics('estat')))]);
    posa('usuari', unics('creat_per').sort(col.compare));
    // Curs escolar: es baixen les dades del servidor (no és un filtre local)
    const sc = f.elements.curs; sc.length = 0;
    (d.cursos || []).forEach((c) => sc.add(new Option(c + (c === d.curs_actual ? ' (actual)' : ''), c)));
    sc.add(new Option('Tots els cursos', 'tots'));
    sc.value = d.curs || d.curs_actual || 'tots';
  }

  // ------------------------------------------------------------------ preparació
  function prepara() {
    const f = $('consFiltres');
    let t;
    f.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { estat.limit = PAS; aplica(); }, 200); });
    f.addEventListener('change', (e) => {
      if (e.target.name === 'curs') { carrega(e.target.value); return; }
      estat.limit = PAS; aplica();
    });
    f.addEventListener('reset', () => setTimeout(() => {
      f.elements.curs.value = estat.curs || 'tots'; // el curs no es treu amb «Treu els filtres»
      estat.limit = PAS; aplica();
    }, 0));
    f.addEventListener('submit', (e) => e.preventDefault());
    document.querySelectorAll('[data-periode]').forEach((b) => b.addEventListener('click', () => periode(b.dataset.periode)));
    document.querySelectorAll('[data-vista]').forEach((b) => b.addEventListener('click', () => canviaVista(b.dataset.vista)));
    $('consMes').addEventListener('click', () => { estat.limit += PAS * 2; pinta(); });
    $('consCap').addEventListener('click', (e) => {
      const th = e.target.closest('th[data-k]');
      if (!th) return;
      const o = estat.ordre[estat.vista];
      estat.ordre[estat.vista] = [th.dataset.k, o[0] === th.dataset.k ? -o[1] : (th.dataset.k === 'alumne' || th.dataset.k === 'concepte' ? 1 : -1)];
      pinta();
    });
    $('consFiles').addEventListener('click', (e) => {
      const b = e.target.closest('[data-imprimeix]');
      if (b) imprimeixRebut(Number(b.dataset.imprimeix));
      const a = e.target.closest('[data-anula]');
      if (a) obreAnulacio(Number(a.dataset.anula));
      const ed = e.target.closest('[data-edita]');
      if (ed) obreEdicio(Number(ed.dataset.edita));
    });
    $('anulForm').addEventListener('submit', (e) => { e.preventDefault(); anula(); });
    $('editForm').addEventListener('submit', (e) => { e.preventDefault(); desaEdicio(); });
    $('editNo').addEventListener('click', () => $('editDlg').close());
    $('editAfegeix').addEventListener('click', () => { afegeixLinia({}); totalEdicio(); });
    $('editLinies').addEventListener('input', totalEdicio);
    $('editLinies').addEventListener('change', (e) => { if (e.target.dataset.c === 'concepte') { const tr = e.target.closest('tr'), c = conceptesEdicio().find((x) => String(x.id) === e.target.value), imp = tr.querySelector('[data-c="import"]');
      if (c && !imp.value && c.import_habitual) imp.value = String(Math.abs(c.import_habitual)).replace('.', ','); totalEdicio(); } });
    $('editLinies').addEventListener('click', (e) => { const b = e.target.closest('[data-treu]'); if (b && $('editLinies').children.length > 1) { b.closest('tr').remove(); totalEdicio(); } });
    $('anulNo').addEventListener('click', () => $('anulDlg').close());
    $('anulMotiu').addEventListener('input', () => { $('anulMsg').textContent = ''; });
    $('consPdf').addEventListener('click', informePdf);
    $('consXlsx').addEventListener('click', descarregaXlsx);
  }

  function periode(p) {
    const f = $('consFiltres').elements, avui = new Date();
    let des = '', fins = '';
    if (p === 'avui') des = fins = avuiIso();
    if (p === 'setmana') { const d = new Date(avui); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); des = iso(d); fins = avuiIso(); }
    if (p === 'mes') { des = iso(new Date(avui.getFullYear(), avui.getMonth(), 1)); fins = avuiIso(); }
    if (p === 'mesant') { des = iso(new Date(avui.getFullYear(), avui.getMonth() - 1, 1)); fins = iso(new Date(avui.getFullYear(), avui.getMonth(), 0)); }
    f.des.value = des; f.fins.value = fins;
    estat.limit = PAS; aplica();
  }

  function canviaVista(v) {
    estat.vista = v; estat.limit = PAS;
    document.querySelectorAll('[data-vista]').forEach((b) => {
      const a = b.dataset.vista === v; b.classList.toggle('is-active', a); b.setAttribute('aria-pressed', a);
    });
    pinta();
  }

  // ------------------------------------------------------------------ filtres
  function llegeixFiltres() {
    const f = $('consFiltres').elements;
    const num = String(f.num.value || '').replace(/\s/g, '');
    let numDe = null, numA = null;
    const m = num.match(/^(\d+)(?:-(\d+))?$/);
    if (m) { numDe = Number(m[1]); numA = m[2] ? Number(m[2]) : numDe; }
    return {
      des: f.des.value, fins: f.fins.value, alumne: pla(f.alumne.value).split(/\s+/).filter(Boolean),
      alumneText: f.alumne.value.trim(), nivell: f.nivell.value, mitja: f.mitja.value, concepte: f.concepte.value,
      descripcio: f.descripcio.value, min: numero(f.min.value), max: numero(f.max.value),
      numText: num, numDe, numA, numDolent: !!num && !m, estat: f.estat.value, usuari: f.usuari.value, tipus: f.tipus.value,
      curs: f.curs.value === 'tots' ? 'tots els cursos' : f.curs.value,
      minText: f.min.value.trim(), maxText: f.max.value.trim(),
    };
  }

  /** Text llegible dels filtres actius (per a la pantalla i per a l'informe). */
  function textFiltres(F) {
    const t = [];
    if (F.des || F.fins) t.push('Dates: ' + (F.des ? R().dataCurta(F.des) : '…') + ' – ' + (F.fins ? R().dataCurta(F.fins) : '…'));
    if (F.alumneText) t.push('Alumne: «' + F.alumneText + '»');
    if (F.nivell) t.push('Nivell: ' + F.nivell);
    if (F.mitja) t.push('Mitjà: ' + F.mitja);
    if (F.concepte) t.push('Concepte: ' + F.concepte);
    if (F.descripcio) t.push('Descripció: ' + F.descripcio);
    if (F.min !== null) t.push('Import ≥ ' + euros(F.min));
    if (F.max !== null) t.push('Import ≤ ' + euros(F.max));
    if (F.numDe !== null) t.push('Núm.: ' + F.numText);
    if (F.tipus) t.push('Tipus: ' + F.tipus);
    if (F.estat) t.push('Estat: ' + F.estat);
    if (F.usuari) t.push('Fet per: ' + F.usuari);
    if (F.curs) t.push('Curs: ' + F.curs);
    return t;
  }

  /** Comprova que els filtres tinguin sentit. Retorna el missatge d'error o ''. */
  function errorFiltres(F) {
    const f = $('consFiltres').elements;
    const marca = (el, d) => { el.classList.toggle('is-error', d); el.setAttribute('aria-invalid', d ? 'true' : 'false'); };
    const e = [];
    marca(f.des, false); marca(f.fins, false); marca(f.min, false); marca(f.max, false); marca(f.num, false);
    if (F.des && F.fins && F.des > F.fins) { e.push('la data «Des de» és posterior a «Fins a»'); marca(f.des, true); marca(f.fins, true); }
    if (F.minText && F.min === null) { e.push('l\'import mínim no és un número'); marca(f.min, true); }
    if (F.maxText && F.max === null) { e.push('l\'import màxim no és un número'); marca(f.max, true); }
    if (F.min !== null && F.max !== null && F.min > F.max) { e.push('l\'import mínim és més gran que el màxim'); marca(f.min, true); marca(f.max, true); }
    if (F.numDolent) { e.push('el número de rebut ha de ser un número o un interval (p. ex. 21222900-21222950)'); marca(f.num, true); }
    else if (F.numDe !== null && F.numA < F.numDe) { e.push('l\'interval de números està al revés'); marca(f.num, true); }
    return e.length ? 'Revisa els filtres: ' + e.join('; ') + '.' : '';
  }

  function aplica() {
    if (!estat.dades) return;
    const F = llegeixFiltres();
    const err = errorFiltres(F);
    $('consActius').classList.toggle('is-error', !!err);
    if (err) {
      resultat = { filtres: F, linies: [], rebuts: [] };
      $('consActius').textContent = err;
      pintaResum(); pinta();
      return;
    }
    const linies = estat.dades.files.filter((l) => {
      if (F.des && l.data < F.des) return false;
      if (F.fins && l.data > F.fins) return false;
      if (F.alumne.length && !F.alumne.every((p) => l.clau.includes(p))) return false;
      if (F.nivell && l.nivell !== F.nivell) return false;
      if (F.mitja && l.mitja !== F.mitja) return false;
      if (F.concepte && l.concepte !== F.concepte) return false;
      if (F.descripcio && l.descripcio !== F.descripcio) return false;
      if (F.min !== null && l.import < F.min) return false;
      if (F.max !== null && l.import > F.max) return false;
      if (F.numDe !== null && (l.num < F.numDe || l.num > F.numA)) return false;
      if (F.numDolent) return false;
      if (F.estat && l.estat !== F.estat) return false;
      if (F.tipus && l.tipus !== F.tipus) return false;
      if (F.usuari && l.creat_per !== F.usuari) return false;
      return true;
    });
    resultat = { filtres: F, linies, rebuts: agrupa(linies) };
    const t = textFiltres(Object.assign({}, F, { curs: '' })); // el curs no compta com a filtre
    $('consActius').textContent = (t.length ? t.length + (t.length === 1 ? ' filtre actiu' : ' filtres actius') : 'Sense filtres: es mostren tots els rebuts')
      + ' · curs ' + (F.curs || '—') + '.';
    pintaResum();
    pinta();
  }

  function agrupa(linies) {
    const per = new Map();
    linies.forEach((l) => {
      let r = per.get(l.num);
      if (!r) {
        r = { num: l.num, data: l.data, alumne: l.alumne, nivell: l.nivell, mitja: l.mitja, estat: l.estat, creat_per: l.creat_per,
          anulat: l.anulat, motiu: l.motiu, tipus: l.tipus, rebut_original: l.rebut_original, conceptes: [], total: 0 };
        per.set(l.num, r);
      }
      if (l.concepte) r.conceptes.push(l.concepte);
      r.total += l.import;
    });
    return [...per.values()].map((r) => { r.total = Math.round(r.total * 100) / 100; r.conceptesText = r.conceptes.join(', '); return r; });
  }

  // ------------------------------------------------------------------ resum (xifres de dalt)
  // Els rebuts anul·lats es veuen a les llistes, però no compten ni als totals ni als resums
  function totals() {
    const anulats = resultat.rebuts.filter((r) => r.anulat).length;
    const t = { rebuts: resultat.rebuts.length - anulats, anulats, linies: resultat.linies.length, total: 0, mitjans: {}, cobrat: 0, retornat: 0,
      devolucions: resultat.rebuts.filter((r) => !r.anulat && r.tipus === 'devolució').length };
    resultat.linies.forEach((l) => {
      if (l.anulat) return;
      t.total += l.import;
      if (l.tipus === 'devolució') t.retornat -= l.import; else t.cobrat += l.import;
      t.mitjans[l.mitja || '—'] = (t.mitjans[l.mitja || '—'] || 0) + l.import;
    });
    t.total = Math.round(t.total * 100) / 100; t.cobrat = Math.round(t.cobrat * 100) / 100; t.retornat = Math.round(t.retornat * 100) / 100;
    return t;
  }

  function pintaResum() {
    const t = totals();
    const c = $('consResum'); c.innerHTML = '';
    const xifra = (v, s) => { const d = document.createElement('div'); d.className = 'xifra'; const b = document.createElement('b'); b.textContent = v; const sp = document.createElement('span'); sp.textContent = s; d.append(b, sp); c.append(d); };
    xifra(t.rebuts.toLocaleString('ca-ES'), (t.rebuts === 1 ? 'rebut' : 'rebuts') + (t.anulats ? ' (+ ' + t.anulats + ' anul·lat' + (t.anulats > 1 ? 's' : '') + ', no compten)' : ''));
    // Versió 6: si hi ha devolucions, es mostra el que s'ha cobrat, el que s'ha retornat i el net
    if (t.devolucions) { xifra(euros(t.cobrat), 'cobrat'); xifra(euros(t.retornat), 'retornat (' + t.devolucions + (t.devolucions === 1 ? ' devolució)' : ' devolucions)')); xifra(euros(t.total), 'import net'); }
    else xifra(euros(t.total), 'import total');
    Object.keys(t.mitjans).sort(col.compare).forEach((m) => xifra(euros(t.mitjans[m]), m));
  }

  // ------------------------------------------------------------------ taules
  const COLS = {
    rebuts: [['num', 'Núm.', 'c-num2'], ['data', 'Data', 'c-data'], ['alumne', 'Alumne', ''], ['nivell', 'Nivell', 'c-nivell'],
      ['mitja', 'Mitjà', 'c-mitja'], ['conceptesText', 'Conceptes', 'c-obs'], ['total', 'Import', 'c-import'], ['accio', '', 'c-acc']],
    linies: [['num', 'Núm.', 'c-num2'], ['data', 'Data', 'c-data'], ['alumne', 'Alumne', ''], ['nivell', 'Nivell', 'c-nivell'],
      ['mitja', 'Mitjà', 'c-mitja'], ['concepte', 'Concepte', ''], ['descripcio', 'Descripció', 'c-desc'], ['import', 'Import', 'c-import']],
  };

  function ordena(files, [k, dir]) {
    return files.slice().sort((a, b) => {
      const x = a[k], y = b[k];
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : col.compare(String(x || ''), String(y || ''));
      return c * dir || (b.num - a.num);
    });
  }

  function pinta() {
    const resum = estat.vista === 'resum';
    $('consTaulaW').hidden = resum; $('consResums').hidden = !resum;
    if (resum) { pintaResums(); $('consMesP').hidden = true; $('consCompte').textContent = ''; return; }

    const cols = COLS[estat.vista], ordre = estat.ordre[estat.vista];
    const files = ordena(estat.vista === 'rebuts' ? resultat.rebuts : resultat.linies, ordre);
    $('consCompte').textContent = estat.vista === 'rebuts'
      ? files.length + (files.length === 1 ? ' rebut' : ' rebuts')
      : files.length + (files.length === 1 ? ' línia' : ' línies') + ' (una per concepte)';

    const cap = $('consCap'); cap.innerHTML = '';
    cols.forEach(([k, t, c]) => {
      const th = document.createElement('th'); th.scope = 'col'; th.className = c;
      if (k === 'accio') { const s = document.createElement('span'); s.className = 'sr'; s.textContent = 'Imprimeix'; th.append(s); }
      else {
        th.dataset.k = k; th.textContent = t; th.classList.add('ordenable');
        if (ordre[0] === k) { th.classList.add(ordre[1] > 0 ? 'asc' : 'desc'); th.setAttribute('aria-sort', ordre[1] > 0 ? 'ascending' : 'descending'); }
        th.title = 'Ordena per ' + t.toLowerCase();
      }
      cap.append(th);
    });

    const cos = $('consFiles'); cos.innerHTML = '';
    const frag = document.createDocumentFragment();
    files.slice(0, estat.limit).forEach((f) => {
      const tr = document.createElement('tr');
      if (f.anulat) tr.className = 'is-anulat';
      else if (f.estat && f.estat !== 'vàlid') tr.className = 'is-revisar';
      cols.forEach(([k, , c]) => {
        const td = document.createElement('td'); td.className = c;
        if (k === 'accio') {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'ico'; b.dataset.imprimeix = f.num;
          b.title = 'Imprimeix el rebut'; b.setAttribute('aria-label', 'Imprimeix el rebut ' + f.num); b.innerHTML = ICONA_IMPRESSORA;
          td.append(b);
          // Versió 7: editar (admin i secretaria)
          if ((window.Rebuts.rol === 'admin' || window.Rebuts.rol === 'secretaria') && !f.anulat) {
            const e = document.createElement('button'); e.type = 'button'; e.className = 'ico'; e.dataset.edita = f.num;
            e.title = 'Edita el rebut'; e.setAttribute('aria-label', 'Edita el rebut ' + f.num); e.innerHTML = ICONA_LLAPIS;
            td.append(e);
          }
          if (window.Rebuts.rol === 'admin' && !f.anulat) {
            const a = document.createElement('button'); a.type = 'button'; a.className = 'ico ico--perill'; a.dataset.anula = f.num;
            a.title = 'Anul·la el rebut'; a.setAttribute('aria-label', 'Anul·la el rebut ' + f.num); a.innerHTML = ICONA_ANULA;
            td.append(a);
          }
        } else if (k === 'data') td.textContent = R().dataCurta(f.data);
        else if (k === 'total' || k === 'import') td.textContent = euros(f[k]);
        else td.textContent = f[k] == null ? '' : f[k];
        if (k === 'num' && f.tipus === 'devolució') {
          const s = document.createElement('span'); s.className = 'chip chip--dev'; s.textContent = 'devolució';
          if (f.rebut_original) s.title = 'Devolució del rebut núm. ' + f.rebut_original;
          td.append(' ', s);
        }
        if (k === 'num' && f.estat && f.estat !== 'vàlid') {
          const s = document.createElement('span'); s.className = 'chip ' + (f.anulat ? 'chip--perill' : 'chip--avis'); s.textContent = f.estat;
          if (f.motiu) s.title = 'Motiu: ' + f.motiu;
          td.append(' ', s);
        }
        tr.append(td);
      });
      frag.append(tr);
    });
    cos.append(frag);
    if (!files.length) {
      const tr = document.createElement('tr'), td = document.createElement('td');
      td.colSpan = cols.length; td.className = 'buit'; td.textContent = 'Cap rebut compleix aquests filtres.';
      tr.append(td); cos.append(tr);
    }
    // Fila de total
    if (files.length) {
      const tr = document.createElement('tr'); tr.className = 'fila-total';
      const td1 = document.createElement('td'); td1.colSpan = cols.findIndex((c) => c[0] === 'total' || c[0] === 'import'); td1.textContent = 'Total';
      const td2 = document.createElement('td'); td2.className = 'c-import'; td2.textContent = euros(totals().total);
      tr.append(td1, td2);
      if (estat.vista === 'rebuts') tr.append(document.createElement('td'));
      cos.append(tr);
    }
    $('consMesP').hidden = files.length <= estat.limit;
  }

  // ------------------------------------------------------------------ resums
  function resums() {
    const grup = (clau) => {
      const m = new Map();
      resultat.linies.forEach((l) => {
        if (l.anulat) return;
        const k = clau(l) || '—';
        const x = m.get(k) || { k, n: 0, rebuts: new Set(), total: 0 };
        x.n++; x.rebuts.add(l.num); x.total += l.import; m.set(k, x);
      });
      return [...m.values()].map((x) => ({ k: x.k, n: x.n, rebuts: x.rebuts.size, total: Math.round(x.total * 100) / 100 }));
    };
    const perTotal = (a, b) => b.total - a.total;
    const ordreNivell = (estat.dades.nivells || []);
    return [
      { titol: 'Per tipus', cap: ['Tipus', 'Línies', 'Rebuts', 'Import'], files: grup((l) => (l.tipus === 'devolució' ? 'Devolució' : 'Ordinari')).sort(perTotal) },
      { titol: 'Per concepte', cap: ['Concepte', 'Línies', 'Rebuts', 'Import'], files: grup((l) => l.concepte).sort(perTotal) },
      { titol: 'Per mitjà de pagament', cap: ['Mitjà', 'Línies', 'Rebuts', 'Import'], files: grup((l) => l.mitja).sort(perTotal) },
      { titol: 'Per nivell', cap: ['Nivell', 'Línies', 'Rebuts', 'Import'],
        files: grup((l) => l.nivell).sort((a, b) => (ordreNivell.indexOf(a.k) + 99) % 99 - (ordreNivell.indexOf(b.k) + 99) % 99) },
      { titol: 'Per mes', cap: ['Mes', 'Línies', 'Rebuts', 'Import'],
        files: grup((l) => l.data.slice(0, 7)).sort((a, b) => b.k.localeCompare(a.k)).map((x) => ({ ...x, k: nomMes(x.k) })) },
      { titol: 'Per descripció', cap: ['Descripció', 'Línies', 'Rebuts', 'Import'], files: grup((l) => l.descripcio).sort(perTotal) },
    ];
  }
  const MESOS = ['Gener', 'Febrer', 'Març', 'Abril', 'Maig', 'Juny', 'Juliol', 'Agost', 'Setembre', 'Octubre', 'Novembre', 'Desembre'];
  const nomMes = (ym) => (/^\d{4}-\d{2}$/.test(ym) ? MESOS[Number(ym.slice(5)) - 1] + ' ' + ym.slice(0, 4) : ym);

  function pintaResums() {
    const c = $('consResums'); c.innerHTML = '';
    resums().forEach((r) => {
      const box = document.createElement('div'); box.className = 'resum';
      const h = document.createElement('h3'); h.textContent = r.titol;
      const t = document.createElement('table'); t.className = 'taula taula--resum';
      const trh = document.createElement('tr');
      r.cap.forEach((x, i) => { const th = document.createElement('th'); th.textContent = x; if (i) th.className = 'c-import'; trh.append(th); });
      t.createTHead().append(trh);
      const tb = t.createTBody();
      r.files.forEach((f) => {
        const tr = document.createElement('tr');
        [f.k, f.n, f.rebuts, euros(f.total)].forEach((v, i) => { const td = document.createElement('td'); td.textContent = v; if (i) td.className = 'c-import'; tr.append(td); });
        tb.append(tr);
      });
      if (!r.files.length) { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = 4; td.className = 'buit'; td.textContent = 'Sense dades.'; tr.append(td); tb.append(tr); }
      box.append(h, t); c.append(box);
    });
  }

  // ------------------------------------------------------------------ reimpressió
  function imprimeixRebut(num) {
    const ls = estat.dades.files.filter((l) => l.num === num); // el rebut sencer, no només les línies filtrades
    if (!ls.length) return;
    const total = Math.round(ls.reduce((s, l) => s + l.import, 0) * 100) / 100;
    R().imprimeix({ num, data: ls[0].data, alumne: ls[0].alumne, nivell: ls[0].nivell, mitja: ls[0].mitja, total,
      estat: ls[0].estat, motiu: ls[0].motiu, tipus: ls[0].tipus, rebut_original: ls[0].rebut_original,
      linies: ls.filter((l) => l.concepte || l.import).map((l) => ({ concepte: l.concepte, descripcio: l.descripcio, import: l.import })) },
    estat.dades);
  }

  // ------------------------------------------------------------------ anul·lació (només admins)
  let anulant = null;
  function obreAnulacio(num) {
    const r = resultat.rebuts.find((x) => x.num === num) || agrupa(estat.dades.files.filter((l) => l.num === num))[0];
    if (!r) return;
    anulant = num;
    $('anulNum').textContent = 'núm. ' + num;
    $('anulText').textContent = r.alumne + ' · ' + R().dataCurta(r.data) + ' · ' + euros(estat.dades.files.filter((l) => l.num === num).reduce((s, l) => s + l.import, 0)) + ' · ' + r.mitja;
    $('anulMotiu').value = ''; $('anulMsg').textContent = '';
    $('anulSi').disabled = false; $('anulSi').textContent = 'Anul·la el rebut';
    $('anulDlg').showModal();
    $('anulMotiu').focus();
  }
  async function anula() {
    const motiu = $('anulMotiu').value.replace(/\s+/g, ' ').trim();
    if (motiu.length < 5) { $('anulMsg').textContent = 'Escriu el motiu (almenys 5 caràcters).'; $('anulMotiu').focus(); return; }
    if (motiu.length > 200) { $('anulMsg').textContent = 'El motiu és massa llarg (màxim 200 caràcters).'; return; }
    $('anulSi').disabled = true; $('anulSi').textContent = 'Anul·lant…';
    const r = await window.Rebuts.api('/api/consulta', { accio: 'anula', num: anulant, motiu });
    if (!r.ok) {
      $('anulSi').disabled = false; $('anulSi').textContent = 'Anul·la el rebut';
      $('anulMsg').textContent = { ja_anulat: 'Aquest rebut ja estava anul·lat.', no_trobat: 'No s\'ha trobat el rebut.', fet_a_gestio: 'Els rebuts ara es fan a GESTIO (mòdul Rebuts). Aquesta aplicació només serveix per consultar.', sense_permis: 'Només els administradors poden anul·lar rebuts.',
        motiu_obligatori: 'Escriu el motiu (almenys 5 caràcters).' }[r.error] || 'No s\'ha pogut anul·lar (' + (r.error || 'error') + ').';
      return;
    }
    estat.dades.files.forEach((l) => { if (l.num === r.num) { l.estat = ANULAT; l.anulat = true; l.motiu = r.motiu; l.anulat_per = r.anulat_per; } });
    $('anulDlg').close();
    omplirSelects();
    aplica();
    $('consActius').textContent = 'Rebut núm. ' + r.num + ' anul·lat. Continua a la llista, però ja no compta als totals.';
    document.dispatchEvent(new CustomEvent('rebuts:anulat', { detail: r.num }));
  }

  // ------------------------------------------------------------------ edició (versió 7: admin i secretaria)
  let editant = null;
  const conceptesEdicio = () => estat.dades.conceptes_def || [];
  function afegeixLinia(l) {
    const dev = editant && editant.tipus === 'devolució';
    const tr = document.createElement('tr');
    const sc = document.createElement('select'); sc.className = 'inp'; sc.dataset.c = 'concepte';
    const o0 = document.createElement('option'); o0.value = ''; o0.textContent = '— tria —'; sc.append(o0);
    conceptesEdicio().filter((c) => (c.actiu || c.id === l.id_concepte) && (dev || !c.devolucio)).forEach((c) => { const o = document.createElement('option'); o.value = c.id; o.textContent = c.concepte + (c.actiu ? '' : ' (inactiu)'); if (c.id === l.id_concepte) o.selected = true; sc.append(o); });
    const sd = document.createElement('select'); sd.className = 'inp'; sd.dataset.c = 'descripcio';
    [''].concat(estat.dades.descripcions || []).concat(l.descripcio && (estat.dades.descripcions || []).indexOf(l.descripcio) < 0 ? [l.descripcio] : []).forEach((d) => { const o = document.createElement('option'); o.value = d; o.textContent = d || '—'; if (d === (l.descripcio || '')) o.selected = true; sd.append(o); });
    const ii = document.createElement('input'); ii.className = 'inp inp--num'; ii.dataset.c = 'import'; ii.inputMode = 'decimal'; ii.value = l.import ? String(Math.abs(l.import)).replace('.', ',') : '';
    const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'ico ico--perill'; bt.dataset.treu = '1'; bt.title = 'Treu la línia'; bt.setAttribute('aria-label', 'Treu la línia'); bt.textContent = '×';
    [sc, sd, ii, bt].forEach((x) => { const td = document.createElement('td'); if (x === ii) td.className = 'c-import'; td.append(x); tr.append(td); });
    $('editLinies').append(tr);
  }
  function liniesEdicio() {
    return [...$('editLinies').children].map((tr) => ({ id_concepte: Number(tr.querySelector('[data-c="concepte"]').value) || 0, descripcio: tr.querySelector('[data-c="descripcio"]').value, import: tr.querySelector('[data-c="import"]').value.trim() }));
  }
  function totalEdicio() {
    const t = liniesEdicio().reduce((s, l) => s + (numero(l.import) || 0), 0) * (editant && editant.tipus === 'devolució' ? -1 : 1);
    $('editTotal').textContent = 'Total: ' + euros(Math.round(t * 100) / 100);
  }
  function obreEdicio(num) {
    const ls = estat.dades.files.filter((l) => l.num === num);
    if (!ls.length || ls[0].anulat) return;
    editant = { num, tipus: ls[0].tipus };
    $('editNum').textContent = 'núm. ' + num + (ls[0].tipus === 'devolució' ? ' · devolució' : '');
    $('editText').textContent = ls[0].alumne;
    $('editData').value = ls[0].data; $('editData').max = avuiIso();
    const omple = (sel, ops, v) => { sel.innerHTML = ''; ops.concat(v && ops.indexOf(v) < 0 ? [v] : []).forEach((x) => { const o = document.createElement('option'); o.value = x; o.textContent = x; if (x === v) o.selected = true; sel.append(o); }); };
    omple($('editNivell'), estat.dades.nivells || [], ls[0].nivell); omple($('editMitja'), estat.dades.mitjans || [], ls[0].mitja);
    $('editLinies').innerHTML = '';
    const defs = conceptesEdicio();
    ls.filter((l) => l.concepte || l.import).forEach((l) => afegeixLinia({ id_concepte: l.id_concepte || (defs.find((c) => c.concepte === l.concepte) || {}).id, descripcio: l.descripcio, import: l.import }));
    if (!$('editLinies').children.length) afegeixLinia({});
    totalEdicio();
    $('editMsg').textContent = ''; $('editSi').disabled = false; $('editSi').textContent = 'Desa els canvis';
    $('editDlg').showModal();
  }
  async function desaEdicio() {
    const linies = liniesEdicio();
    if (linies.some((l) => !l.id_concepte)) { $('editMsg').textContent = 'Tria el concepte de cada línia.'; return; }
    if (linies.some((l) => !(numero(l.import) > 0))) { $('editMsg').textContent = 'Escriu l\'import de cada línia (positiu; en una devolució es desa en negatiu).'; return; }
    $('editSi').disabled = true; $('editSi').textContent = 'Desant…';
    const cos = { accio: 'edita', num: editant.num, rebut: { data: $('editData').value, nivell: $('editNivell').value, mitja_pagament: $('editMitja').value,
      linies: linies.map((l) => ({ id_concepte: l.id_concepte, descripcio: l.descripcio, import: String(numero(l.import)) })) } };
    const r = await window.Rebuts.api('/api/consulta', cos);
    if (!r.ok) {
      $('editSi').disabled = false; $('editSi').textContent = 'Desa els canvis';
      $('editMsg').textContent = { data_invalida: 'La data no és vàlida.', data_futura: 'La data no pot ser posterior a avui.', nivell_invalid: 'El nivell no és vàlid.', mitja_invalid: 'El mitjà de pagament no és vàlid.',
        concepte_invalid: 'Hi ha un concepte que no és vàlid.', concepte_devolucio: 'Un concepte de devolució només pot anar en un rebut de devolució.', import_invalid: 'Hi ha un import que no és vàlid (màxim 9.999,99 €).',
        total_zero: 'El total no pot ser zero.', supera_original: 'La devolució supera el que queda per retornar del rebut original' + (r.disponible != null ? ' (' + euros(r.disponible) + ')' : '') + '.',
        ja_anulat: 'Aquest rebut està anul·lat: no es pot editar.', fet_a_gestio: 'Els rebuts ara es fan a GESTIO (mòdul Rebuts). Aquesta aplicació només serveix per consultar.', sense_permis: 'No teniu permís per editar rebuts.', ocupat: 'El full està ocupat: torneu-ho a provar d\'aquí a uns segons.' }[r.error] || 'No s\'ha pogut desar (' + (r.error || 'error') + ').';
      return;
    }
    $('editDlg').close();
    await carrega(estat.curs);
    $('consActius').textContent = 'Rebut núm. ' + r.num + ' modificat (total ' + euros(r.total) + ').';
    document.dispatchEvent(new CustomEvent('rebuts:dades'));
  }

  // ------------------------------------------------------------------ llibreries externes
  const carregades = {};
  function carregaScript(url) {
    if (!carregades[url]) {
      carregades[url] = new Promise((resol, rebutja) => {
        const s = document.createElement('script'); s.src = url; s.onload = resol;
        s.onerror = () => { delete carregades[url]; rebutja(new Error('No s\'ha pogut carregar ' + url)); };
        document.head.append(s);
      });
    }
    return carregades[url];
  }
  async function carregaLlibreria(tipus, boto) {
    const text = boto.lastChild.textContent;
    boto.disabled = true; boto.lastChild.textContent = ' Preparant…';
    try { for (const u of LLIBRERIES[tipus]) await carregaScript(u); return true; }
    catch (e) { alertaError('No s\'ha pogut preparar la descàrrega. Comprova la connexió i torna-ho a provar.'); return false; }
    finally { boto.disabled = false; boto.lastChild.textContent = text; }
  }
  function alertaError(t) { $('consActius').textContent = t; }

  const nomFitxer = (ext) => 'rebuts_' + avuiIso().replace(/-/g, '') + '.' + ext;
  const ara = () => new Date().toLocaleString('ca-ES', { dateStyle: 'short', timeStyle: 'short' });

  // ------------------------------------------------------------------ informe PDF
  async function informePdf() {
    if (!estat.dades) return;
    if (!(await carregaLlibreria('pdf', $('consPdf')))) return;
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: estat.vista === 'resum' ? 'portrait' : 'landscape', unit: 'mm', format: 'a4' });
    const W = doc.internal.pageSize.getWidth();
    const blau = [28, 12, 188], taronja = [232, 96, 12];
    const t = totals(), F = resultat.filtres;
    const titol = { rebuts: 'Llistat de rebuts', linies: 'Detall de rebuts per concepte', resum: 'Resums de rebuts' }[estat.vista];

    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...taronja);
    doc.text((estat.dades.centre || 'INS JOAN MIRÓ').toUpperCase() + ' · SECRETARIA', 14, 14);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(18); doc.setTextColor(...blau);
    doc.text(titol, 14, 23);
    doc.setFontSize(9); doc.setTextColor(80);
    const filtres = textFiltres(F);
    const linFiltres = doc.splitTextToSize('Filtres: ' + (filtres.length ? filtres.join(' · ') : 'cap (tots els rebuts)'), W - 28);
    doc.text(linFiltres, 14, 30);
    let y = 30 + linFiltres.length * 4.2 + 1;
    const mitjans = Object.keys(t.mitjans).sort(col.compare).map((m) => m + ': ' + euros(t.mitjans[m])).join(' · ');
    doc.setFont('helvetica', 'bold'); doc.setTextColor(30);
    doc.text(t.rebuts + (t.rebuts === 1 ? ' rebut' : ' rebuts') + (t.devolucions ? ' · Cobrat: ' + euros(t.cobrat) + ' · Retornat: ' + euros(t.retornat) + ' · Net' : ' · Total') + ': ' + euros(t.total) + (mitjans ? '  (' + mitjans + ')' : '')
      + (t.anulats ? '  · ' + t.anulats + ' anul·lat(s) a la llista, que no compten' : ''), 14, y);
    y += 4;

    const estil = { font: 'helvetica', fontSize: 8.5, cellPadding: 1.6, lineColor: [225, 228, 235], lineWidth: 0.1 };
    const capEstil = { fillColor: blau, textColor: 255, fontStyle: 'bold' };
    const peuEstil = { fillColor: [240, 242, 248], textColor: 20, fontStyle: 'bold' };

    if (estat.vista === 'resum') {
      resums().forEach((r) => {
        doc.autoTable({
          startY: y + 4, head: [[{ content: r.titol, colSpan: 4, styles: { halign: 'left', fillColor: [255, 255, 255], textColor: taronja } }], r.cap],
          body: r.files.map((f) => [f.k, f.n, f.rebuts, euros(f.total)]),
          styles: estil, headStyles: capEstil, theme: 'grid', margin: { left: 14, right: 14 },
          columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
        });
        y = doc.lastAutoTable.finalY;
      });
    } else {
      const cols = COLS[estat.vista].filter((c) => c[0] !== 'accio');
      const files = ordena(estat.vista === 'rebuts' ? resultat.rebuts : resultat.linies, estat.ordre[estat.vista]);
      const iImp = cols.findIndex((c) => c[0] === 'total' || c[0] === 'import');
      doc.autoTable({
        startY: y + 3,
        head: [cols.map((c) => c[1])],
        body: files.map((f) => cols.map(([k]) => (k === 'data' ? R().dataCurta(f.data)
          : (k === 'total' || k === 'import') ? euros(f[k])
          : k === 'num' ? f.num + (f.tipus === 'devolució' ? ' (devolució' + (f.rebut_original ? ' del ' + f.rebut_original : '') + ')' : '') + (f.estat && f.estat !== 'vàlid' ? ' (' + f.estat + ')' : '')
          : (f[k] == null ? '' : String(f[k]))))),
        didParseCell: (h) => { if (h.section === 'body' && files[h.row.index] && files[h.row.index].anulat) { h.cell.styles.textColor = [150, 150, 150]; h.cell.styles.fontStyle = 'italic'; } },
        foot: [cols.map((c, i) => (i === 0 ? 'Total' : i === iImp ? euros(t.total) : ''))],
        styles: estil, headStyles: capEstil, footStyles: peuEstil, theme: 'grid', showFoot: 'lastPage',
        margin: { left: 14, right: 14 },
        columnStyles: { [iImp]: { halign: 'right', cellWidth: 24 }, 0: { cellWidth: 20 }, 1: { cellWidth: 20 } },
      });
    }

    // Peu de pàgina
    const n = doc.internal.getNumberOfPages(), H = doc.internal.pageSize.getHeight();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(120);
      doc.text('Generat el ' + ara() + ' per ' + ($('qui').title || ''), 14, H - 7);
      doc.text('Pàgina ' + i + ' de ' + n, W - 14, H - 7, { align: 'right' });
    }
    doc.save(nomFitxer('pdf'));
  }

  // ------------------------------------------------------------------ descàrrega xlsx
  async function descarregaXlsx() {
    if (!estat.dades) return;
    if (!(await carregaLlibreria('xlsx', $('consXlsx')))) return;
    const X = window.XLSX;
    const data = (s) => { const [a, m, d] = String(s).split('-').map(Number); return a ? new Date(Date.UTC(a, m - 1, d, 12)) : ''; };
    const wb = X.utils.book_new();
    const full = (nom, files, amples, formats) => {
      const ws = X.utils.json_to_sheet(files, { cellDates: true, dateNF: 'dd/mm/yyyy' });
      ws['!cols'] = amples.map((w) => ({ wch: w }));
      if (ws['!ref']) {
        const rang = X.utils.decode_range(ws['!ref']);
        Object.keys(formats || {}).forEach((c) => {
          for (let r = 1; r <= rang.e.r; r++) { const cel = ws[c + (r + 1)]; if (cel && cel.t === 'n') cel.z = formats[c]; }
        });
        ws['!autofilter'] = { ref: ws['!ref'] };
      }
      X.utils.book_append_sheet(wb, ws, nom);
    };
    const ordRebuts = ordena(resultat.rebuts, estat.ordre.rebuts);
    full('Rebuts', ordRebuts.map((r) => ({ 'Núm.': r.num, Data: data(r.data), Tipus: r.tipus || 'ordinari', 'Rebut original': r.rebut_original || '', Alumne: r.alumne, Nivell: r.nivell, 'Mitjà de pagament': r.mitja,
      Conceptes: r.conceptesText, Import: r.total, Estat: r.estat, 'Motiu anul·lació': r.motiu || '', 'Fet per': r.creat_per })),
    [11, 11, 34, 9, 16, 50, 11, 9, 30, 30], { G: '#,##0.00 "€"' });
    full('Detall', ordena(resultat.linies, estat.ordre.linies).map((l) => ({ 'Núm.': l.num, Data: data(l.data), Alumne: l.alumne, Nivell: l.nivell,
      'Mitjà de pagament': l.mitja, Concepte: l.concepte, Descripció: l.descripcio, Import: l.import, Estat: l.estat, 'Fet per': l.creat_per, Curs: l.curs })),
    [11, 11, 34, 9, 16, 32, 14, 11, 9, 30, 11], { H: '#,##0.00 "€"' });
    resums().forEach((r) => {
      full(r.titol.replace('Per ', 'Resum ').slice(0, 31), r.files.map((f) => ({ [r.cap[0]]: f.k, Línies: f.n, Rebuts: f.rebuts, Import: f.total })),
        [32, 8, 8, 13], { D: '#,##0.00 "€"' });
    });
    const F = textFiltres(resultat.filtres);
    const info = X.utils.aoa_to_sheet([['Institut Joan Miró · Rebuts'], ['Generat el', ara()], ['Per', $('qui').title || ''],
      ['Rebuts (sense anul·lats)', totals().rebuts], ['Anul·lats (no compten)', totals().anulats], ['Cobrat', totals().cobrat], ['Retornat (devolucions)', totals().retornat], ['Import net', totals().total], [], ['Filtres'], ...(F.length ? F.map((x) => [x]) : [['Cap (tots els rebuts)']])]);
    info['!cols'] = [{ wch: 40 }, { wch: 30 }];
    X.utils.book_append_sheet(wb, info, 'Filtres');
    X.writeFile(wb, nomFitxer('xlsx'), { compression: true });
  }
})();

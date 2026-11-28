// Secció «Nou rebut» (internament, «generacio»): elaborar, registrar i imprimir el rebut doble.
(function () {
  const $ = (id) => document.getElementById(id);
  const R = () => window.Rebut;
  const MAX_LINIES = 10;
  const ICONA_PAPERERA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>';
  const ICONA_IMPRESSORA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/></svg>';

  const ERRORS = {
    data_invalida: 'La data no és vàlida.',
    data_futura: 'La data no pot ser posterior a avui.',
    mitja_invalid: 'Tria el mitjà de pagament.',
    alumne_invalid: 'Tria un alumne de la llista (ha d\'estar actiu).',
    sense_linies: 'Afegeix almenys un concepte.',
    massa_linies: 'Com a màxim hi pot haver ' + MAX_LINIES + ' conceptes.',
    concepte_invalid: 'Hi ha un concepte que no és vàlid o que s\'ha donat de baixa.',
    descripcio_invalida: 'Hi ha una descripció que no és vàlida.',
    import_invalid: 'Revisa els imports: han de ser més grans que 0, com a màxim 9.999,99 i amb dos decimals (p. ex. 23,50).',
    total_zero: 'El total del rebut no pot ser 0.',
    tipus_invalid: 'Tria el tipus de rebut (ordinari o devolució).',
    concepte_devolucio: 'Aquest concepte és de devolució: només es pot fer servir en un rebut de tipus «Devolució».',
    original_invalid: 'El rebut que es retorna no és vàlid (ha de ser un rebut ordinari i no anul·lat).',
    original_no_trobat: 'No s\'ha trobat el rebut que es retorna.',
    original_altre_alumne: 'El rebut que es retorna és d\'un altre alumne.',
    supera_original: 'La devolució és més gran que el que encara es pot retornar d\'aquell rebut.',
    data_antiga: 'La data no és vàlida.',
    ocupat: 'Ara mateix s\'està desant un altre rebut. Torna-ho a provar d\'aquí a uns segons.',
    sense_permis: 'No tens permís per fer rebuts.',
    alumne_no_gestio: 'Aquest alumne no és a l\'alumnat de GESTIO: no se li poden fer rebuts nous.',
    fet_a_gestio: 'Els rebuts ara es fan a GESTIO (mòdul Rebuts). Aquesta aplicació només serveix per consultar.',
    sense_connexio: 'No hi ha connexió. El rebut NO s\'ha desat. Torna-ho a provar.',
  };
  const error = (e) => ERRORS[e] || 'No s\'ha pogut desar el rebut (' + (e || 'error') + '). Torna-ho a provar.';
  const pla = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[,.]/g, ' ');
  const col = new Intl.Collator('ca', { sensitivity: 'base' });
  const avuiIso = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };

  const estat = { dades: null, alumne: null, actiu: -1, iniciat: false, obsolet: false, desant: false, originals: [] };
  // Versió 6: tipus del rebut («ordinari» o «devolució»)
  const tipus = () => ($('genTipus').querySelector('input:checked') || {}).value || 'ordinari';
  const esDev = () => tipus() === 'devolució';

  document.addEventListener('rebuts:seccio', (e) => {
    if (e.detail !== 'generacio') return;
    if (!estat.iniciat) { estat.iniciat = true; prepara(); carrega(); }
    else if (estat.obsolet) carrega();
  });
  // L'Administració ha canviat alumnes o conceptes: cal tornar-los a llegir
  document.addEventListener('rebuts:dades', () => { estat.obsolet = true; });
  document.addEventListener('rebuts:anulat', () => { estat.obsolet = true; });

  // ------------------------------------------------------------------ càrrega
  async function carrega() {
    estat.obsolet = false;
    const r = await window.Rebuts.api('/api/generacio');
    if (!r.ok) { $('genCarregant').textContent = 'No s\'han pogut carregar les dades (' + (r.error || 'error') + ').'; return; }
    // Versió 8: quan els rebuts ja es fan a GESTIO (fase 2 o més), aquí no se'n poden fer (dins de GESTIO, sí)
    if (r.gestio_fase >= 2 && !window.Rebuts.dinsGestio) { $('genCarregant').hidden = false; $('genCarregant').textContent = ERRORS.fet_a_gestio; $('genCamps').hidden = true; return; }
    const primer = !estat.dades;
    estat.dades = r;
    r.alumnes.forEach((a) => { a.clau = pla(a.nom); });
    r.alumnes.sort((a, b) => col.compare(a.nom, b.nom));
    r.conceptes.sort((a, b) => col.compare(a.concepte, b.concepte));
    $('genCarregant').hidden = true;
    $('genCamps').hidden = false;
    $('genNum').textContent = r.seguent_num_rebut || '—';
    pintaMitjans();
    pintaRecents();
    if (primer) neteja(true);
    else refrescaSelectsConceptes();
  }

  // ------------------------------------------------------------------ preparació
  function prepara() {
    $('genData').max = avuiIso();
    $('genAfegeix').addEventListener('click', () => { afegeixLinia(); });
    $('genNeteja').addEventListener('click', () => neteja(false));
    $('genForm').addEventListener('submit', (e) => { e.preventDefault(); desa(true); });
    $('genNomesDesa').addEventListener('click', () => desa(false));
    $('genLinies').addEventListener('input', (e) => { $('genMsg').textContent = ''; recalcula(e); });
    $('genTipus').addEventListener('change', canviaTipus);
    $('genOriginal').addEventListener('change', () => { infoOriginal(); recalcula(); });
    $('genLinies').addEventListener('change', (e) => {
      if (e.target.matches('.gl__concepte')) posaImportHabitual(e.target.closest('.gl__fila'));
      recalcula();
    });
    $('genLinies').addEventListener('click', (e) => {
      const b = e.target.closest('.gl__treu');
      if (!b) return;
      const files = $('genLinies').children;
      if (files.length > 1) b.closest('.gl__fila').remove();
      else netejaLinia(files[0]);
      recalcula();
    });
    $('genRecents').addEventListener('click', (e) => {
      const b = e.target.closest('[data-num]');
      if (!b) return;
      const r = estat.dades.recents.find((x) => x.num === Number(b.dataset.num));
      if (r) R().imprimeix(r, estat.dades);
    });
    prepararCercador();
  }

  function pintaMitjans() {
    const c = $('genMitjans'), actual = (c.querySelector('input:checked') || {}).value;
    c.innerHTML = '';
    estat.dades.mitjans.forEach((m, i) => {
      const l = document.createElement('label'); l.className = 'pill';
      const inp = document.createElement('input'); inp.type = 'radio'; inp.name = 'mitja'; inp.value = m;
      inp.checked = actual ? actual === m : i === 0;
      const s = document.createElement('span'); s.textContent = m;
      l.append(inp, s); c.append(l);
    });
  }

  // ------------------------------------------------------------------ cercador d'alumnes
  function prepararCercador() {
    const inp = $('genAlumne'), ll = $('genLlista');
    inp.addEventListener('input', () => { estat.actiu = 0; mostraSuggeriments(); });
    inp.addEventListener('focus', () => { if (inp.value.trim()) mostraSuggeriments(); });
    inp.addEventListener('blur', () => setTimeout(tancaLlista, 120));
    inp.addEventListener('keydown', (e) => {
      const items = ll.querySelectorAll('li[data-id]');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (ll.hidden) mostraSuggeriments();
        if (!items.length) return;
        e.preventDefault();
        estat.actiu = (estat.actiu + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        marcaActiu();
      } else if (e.key === 'Enter') {
        if (!ll.hidden && items[estat.actiu]) { e.preventDefault(); triaAlumne(Number(items[estat.actiu].dataset.id)); }
        else e.preventDefault();
      } else if (e.key === 'Escape') tancaLlista();
    });
    ll.addEventListener('mousedown', (e) => {
      const li = e.target.closest('li[data-id]');
      if (li) { e.preventDefault(); triaAlumne(Number(li.dataset.id)); }
    });
    $('genCanvia').addEventListener('click', () => {
      estat.alumne = null;
      $('genTriat').hidden = true; $('genAc').hidden = false;
      inp.value = ''; inp.focus();
    });
  }

  function mostraSuggeriments() {
    const inp = $('genAlumne'), ll = $('genLlista');
    const paraules = pla(inp.value).split(/\s+/).filter(Boolean);
    ll.innerHTML = '';
    if (!paraules.length) { tancaLlista(); return; }
    const trobats = estat.dades.alumnes.filter((a) => paraules.every((p) => a.clau.includes(p))).slice(0, 12);
    if (!trobats.length) {
      const li = document.createElement('li'); li.className = 'ac__buit'; li.textContent = 'Cap alumne actiu amb aquest nom.';
      ll.append(li);
    }
    trobats.forEach((a, i) => {
      const li = document.createElement('li');
      li.id = 'genOp' + a.id; li.dataset.id = a.id; li.setAttribute('role', 'option');
      const n = document.createElement('span'); n.textContent = a.nom;
      const v = document.createElement('small'); v.textContent = a.nivell || 'sense nivell';
      li.append(n, v);
      if (i === estat.actiu) li.classList.add('is-actiu');
      ll.append(li);
    });
    ll.hidden = false; inp.setAttribute('aria-expanded', 'true');
    marcaActiu();
  }
  function marcaActiu() {
    const items = $('genLlista').querySelectorAll('li[data-id]');
    items.forEach((li, i) => li.classList.toggle('is-actiu', i === estat.actiu));
    const a = items[estat.actiu];
    if (a) { $('genAlumne').setAttribute('aria-activedescendant', a.id); a.scrollIntoView({ block: 'nearest' }); }
  }
  function tancaLlista() {
    $('genLlista').hidden = true;
    $('genAlumne').setAttribute('aria-expanded', 'false');
    $('genAlumne').removeAttribute('aria-activedescendant');
  }
  function triaAlumne(id) {
    const a = estat.dades.alumnes.find((x) => x.id === id);
    if (!a) return;
    estat.alumne = a;
    tancaLlista();
    $('genTriatNom').textContent = a.nom;
    $('genTriatNivell').textContent = a.nivell || 'sense nivell';
    $('genAc').hidden = true; $('genTriat').hidden = false;
    $('genMsg').textContent = '';
    carregaOriginals();
    const primer = $('genLinies').querySelector('.gl__concepte');
    if (primer && !primer.value) primer.focus();
  }

  // ------------------------------------------------------------------ línies de conceptes
  function afegeixLinia() {
    const cont = $('genLinies');
    if (cont.children.length >= MAX_LINIES) { $('genMsg').textContent = ERRORS.massa_linies; return; }
    const n = cont.children.length + 1;
    const f = document.createElement('div'); f.className = 'gl__fila';

    const sc = document.createElement('select'); sc.className = 'inp gl__concepte'; sc.setAttribute('aria-label', 'Concepte ' + n);
    omplirConceptes(sc);
    const sd = document.createElement('select'); sd.className = 'inp gl__desc'; sd.setAttribute('aria-label', 'Descripció ' + n);
    sd.add(new Option('—', ''));
    estat.dades.descripcions.forEach((d) => sd.add(new Option(d, d)));
    if (estat.dades.descripcions.includes('Totalitat')) sd.value = 'Totalitat';
    const imp = document.createElement('input'); imp.className = 'inp inp--num gl__import'; imp.inputMode = 'decimal';
    imp.autocomplete = 'off'; imp.placeholder = '0,00'; imp.setAttribute('aria-label', 'Import ' + n + ' en euros');
    const tr = document.createElement('button'); tr.type = 'button'; tr.className = 'ico ico--perill gl__treu';
    tr.title = 'Treu aquest concepte'; tr.setAttribute('aria-label', 'Treu el concepte ' + n); tr.innerHTML = ICONA_PAPERERA;

    f.append(sc, sd, imp, tr);
    cont.append(f);
    sc.focus();
    return f;
  }
  function omplirConceptes(sc) {
    const actual = sc.value;
    sc.length = 0;
    sc.add(new Option('Tria el concepte…', ''));
    // Ordinari: sense els conceptes de devolució. Devolució: tots (qualsevol cobrament es pot retornar)
    estat.dades.conceptes.filter((c) => esDev() || !c.devolucio).forEach((c) => sc.add(new Option(c.concepte, c.id)));
    if (actual && estat.dades.conceptes.some((c) => String(c.id) === actual)) sc.value = actual;
  }
  function refrescaSelectsConceptes() {
    document.querySelectorAll('.gl__concepte').forEach(omplirConceptes);
    recalcula();
  }
  function posaImportHabitual(fila) {
    const c = estat.dades.conceptes.find((x) => String(x.id) === fila.querySelector('.gl__concepte').value);
    const imp = fila.querySelector('.gl__import');
    if (c && c.import_habitual !== '' && (!imp.value || imp.dataset.auto === '1')) {
      imp.value = String(c.import_habitual.toFixed ? c.import_habitual.toFixed(2) : c.import_habitual).replace('.', ',');
      imp.dataset.auto = '1';
    }
  }
  function netejaLinia(f) {
    f.querySelector('.gl__concepte').value = '';
    const imp = f.querySelector('.gl__import'); imp.value = ''; imp.dataset.auto = '';
  }

  const llegeixImport = (s) => {
    const t = String(s || '').replace('€', '').replace(/\s/g, '').replace(',', '.');
    return /^\d{1,4}(\.\d{1,2})?$/.test(t) ? Number(t) : null;
  };

  // Versió 6: el tipus és de tot el rebut (abans, el decidia cada concepte)
  const esDevolucio = () => esDev();

  // Devolució: rebuts ordinaris de l'alumne que es poden retornar (es llegeixen en triar l'alumne)
  async function carregaOriginals() {
    const sel = $('genOriginal');
    estat.originals = [];
    sel.length = 1; $('genOriginalInfo').textContent = '';
    if (!esDev() || !estat.alumne) return;
    const id = estat.alumne.id;
    $('genOriginalInfo').textContent = 'Carregant els rebuts de l\'alumne…';
    const r = await window.Rebuts.api('/api/generacio?alumne=' + id);
    if (!estat.alumne || estat.alumne.id !== id || !esDev()) return;
    if (!r.ok) { $('genOriginalInfo').textContent = 'No s\'han pogut llegir els rebuts de l\'alumne (' + (r.error || 'error') + ').'; return; }
    estat.originals = r.rebuts;
    r.rebuts.forEach((x) => {
      const o = new Option('#' + x.num + ' · ' + R().dataCurta(x.data) + ' · ' + R().euros(x.total) + (x.retornat ? ' (ja retornat ' + R().euros(x.retornat) + ')' : '') + ' · ' + x.conceptes, x.num);
      o.disabled = !(x.disponible > 0);
      sel.add(o);
    });
    infoOriginal();
  }
  function infoOriginal() {
    const o = estat.originals.find((x) => String(x.num) === $('genOriginal').value);
    $('genOriginalInfo').textContent = o ? 'Es pot retornar com a màxim ' + R().euros(o.disponible) + '.'
      : (estat.originals.length ? estat.originals.length + (estat.originals.length === 1 ? ' rebut' : ' rebuts') + ' de l\'alumne. Si la devolució correspon a un d\'aquests, tria\'l: es comprovarà que no es retorni més del que es va cobrar.'
        : (estat.alumne ? 'Aquest alumne no té rebuts ordinaris (la devolució es pot fer igualment).' : 'Primer tria l\'alumne.'));
  }
  function canviaTipus() {
    const dev = esDev();
    $('genForm').classList.toggle('is-devolucio', dev);
    $('genDevAvis').hidden = !dev; $('genOriginalF').hidden = !dev;
    $('genTotalT').textContent = dev ? 'Total a retornar' : 'Total';
    // Un concepte de devolució no pot quedar triat en un rebut ordinari
    document.querySelectorAll('.gl__concepte').forEach((sc) => {
      const c = estat.dades.conceptes.find((x) => String(x.id) === sc.value);
      omplirConceptes(sc);
      if (c && c.devolucio && !dev) { sc.value = ''; }
    });
    carregaOriginals();
    recalcula();
  }

  function linies() {
    return [...$('genLinies').children].map((f) => {
      const id = Number(f.querySelector('.gl__concepte').value) || 0;
      return {
        fila: f, id_concepte: id, devolucio: esDevolucio(id),
        descripcio: f.querySelector('.gl__desc').value,
        importText: f.querySelector('.gl__import').value,
        import: llegeixImport(f.querySelector('.gl__import').value),
      };
    });
  }

  function recalcula(e) {
    if (e && e.target && e.target.matches('.gl__import')) e.target.dataset.auto = '';
    let total = 0;
    linies().forEach((l) => {
      const dolent = l.importText.trim() !== '' && (l.import === null || l.import <= 0 || l.import > 9999.99);
      l.fila.querySelector('.gl__import').classList.toggle('is-error', dolent);
      l.fila.classList.toggle('is-dev', l.devolucio);
      if (l.import > 0 && l.import <= 9999.99) total += l.import;
    });
    total = Math.round(total * 100) / 100;
    // En una devolució es mostra l'import a retornar (en positiu); es desarà en negatiu
    $('genTotal').textContent = R().euros(total);
    $('genTotal').classList.toggle('is-negatiu', esDev() && total > 0);
    $('genLletres').textContent = total ? (esDev() ? 'Es retornen ' : '') + R().enLletres(total) : '';
    total = esDev() ? -total : total;
    return total;
  }

  // ------------------------------------------------------------------ desar
  function neteja(tot) {
    if (tot) $('genData').value = avuiIso();
    estat.alumne = null;
    $('genTriat').hidden = true; $('genAc').hidden = false;
    $('genAlumne').value = '';
    $('genLinies').innerHTML = '';
    // Després de desar es torna al tipus ordinari (les devolucions són excepcionals)
    $('genTipus').querySelector('input[value="ordinari"]').checked = true;
    canviaTipus();
    afegeixLinia();
    $('genMsg').textContent = '';
    recalcula();
    $('genAlumne').focus();
  }

  function valida() {
    const data = $('genData').value;
    if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data) || data < '2020-01-01') return ['data_invalida', $('genData')];
    if (data > avuiIso()) return ['data_futura', $('genData')];
    if (!$('genMitjans').querySelector('input:checked')) return ['mitja_invalid', $('genMitjans').querySelector('input')];
    if (!estat.alumne) return ['alumne_invalid', $('genAlumne')];
    const ls = linies();
    // Les files totalment buides s'ignoren (si n'hi ha alguna d'omplerta)
    const plenes = ls.filter((l) => l.id_concepte || l.importText.trim());
    if (!plenes.length) return ['sense_linies', ls[0].fila.querySelector('.gl__concepte')];
    for (const l of plenes) {
      if (!l.id_concepte) return ['concepte_invalid', l.fila.querySelector('.gl__concepte')];
      if (!(l.import > 0) || l.import > 9999.99) return ['import_invalid', l.fila.querySelector('.gl__import')];
    }
    const tot = recalcula();
    if (tot === 0) return ['total_zero', null];
    const o = esDev() && estat.originals.find((x) => String(x.num) === $('genOriginal').value);
    if (o && -tot > o.disponible + 0.005) return ['supera_original', $('genOriginal')];
    return null;
  }

  // imprimir = true: «Desa i imprimeix»; false: només «Desa» (es pot imprimir després des de «Darrers rebuts»)
  async function desa(imprimir) {
    if (estat.desant) return;
    $('genMsg').textContent = '';
    const v = valida();
    if (v) { $('genMsg').textContent = ERRORS[v[0]]; if (v[1]) v[1].focus(); return; }

    const plenes = linies().filter((l) => l.id_concepte);
    const total = recalcula();
    const mitja = $('genMitjans').querySelector('input:checked').value;
    const dies = Math.round((new Date(avuiIso()) - new Date($('genData').value)) / 864e5);
    const si = await window.Rebuts.confirma({
      titol: imprimir ? 'Desar i imprimir el rebut' : 'Desar el rebut',
      text: estat.alumne.nom + (estat.alumne.nivell ? ' (' + estat.alumne.nivell + ')' : '') + ' · '
        + (esDev() ? 'DEVOLUCIÓ de ' + R().euros(-total) + ($('genOriginal').value ? ' (retorn del rebut #' + $('genOriginal').value + ')' : '') : R().euros(total)) + ' · ' + mitja,
      detall: (dies > 30 ? '⚠ Atenció: la data és de fa ' + dies + ' dies. ' : '')
        + plenes.length + (plenes.length === 1 ? ' concepte' : ' conceptes') + ', data ' + R().dataCurta($('genData').value)
        + '. Un cop desat, el rebut queda registrat amb el seu número (només un administrador el pot anul·lar).',
      boto: imprimir ? 'Desa i imprimeix' : 'Desa',
    });
    if (!si) return;

    estat.desant = true;
    const boto = imprimir ? $('genDesa') : $('genNomesDesa'), text = boto.lastChild.textContent;
    $('genDesa').disabled = $('genNomesDesa').disabled = true; boto.lastChild.textContent = ' Desant…';
    const r = await window.Rebuts.api('/api/generacio', {
      data: $('genData').value, id_alumne: estat.alumne.id, mitja_pagament: mitja, tipus: tipus(),
      rebut_original: esDev() && $('genOriginal').value ? Number($('genOriginal').value) : '',
      linies: plenes.map((l) => ({ id_concepte: l.id_concepte, descripcio: l.descripcio, import: l.import.toFixed(2) })),
    });
    estat.desant = false; $('genDesa').disabled = $('genNomesDesa').disabled = false; boto.lastChild.textContent = text;

    if (!r.ok) {
      $('genMsg').textContent = error(r.error) + (r.error === 'supera_original' && r.disponible !== undefined ? ' Es pot retornar com a màxim ' + R().euros(r.disponible) + '.' : '');
      if (['alumne_invalid', 'concepte_invalid'].includes(r.error)) carrega();
      return;
    }

    // Desat: actualitza la llista de darrers rebuts i el número, imprimeix i deixa el formulari net
    estat.dades.recents = [r.rebut].concat(estat.dades.recents.filter((x) => x.num !== r.rebut.num)).slice(0, 15);
    estat.dades.seguent_num_rebut = r.seguent_num_rebut;
    $('genNum').textContent = r.seguent_num_rebut || '—';
    pintaRecents();
    document.dispatchEvent(new CustomEvent('rebuts:nou-rebut', { detail: r.rebut.num })); // la Consulta es refrescarà
    avisa((r.repetit ? 'Aquest rebut ja s\'havia desat fa un moment (núm. ' : 'Rebut núm. ') + r.rebut.num
      + (r.repetit ? '). No s\'ha duplicat.' : ' desat.') + ' Si cal, es pot tornar a imprimir des de «Darrers rebuts».');
    neteja(false);
    if (imprimir) R().imprimeix(r.rebut, estat.dades);
  }

  // ------------------------------------------------------------------ darrers rebuts
  function pintaRecents() {
    const ol = $('genRecents'); ol.innerHTML = '';
    if (!estat.dades.recents.length) { const li = document.createElement('li'); li.className = 'rec__buit'; li.textContent = 'Encara no hi ha cap rebut.'; ol.append(li); return; }
    estat.dades.recents.forEach((r) => {
      const li = document.createElement('li'); li.className = 'rec__i';
      const info = document.createElement('div'); info.className = 'rec__info';
      const l1 = document.createElement('span'); l1.className = 'rec__l1';
      const num = document.createElement('b'); num.textContent = '#' + r.num;
      const d = document.createElement('span'); d.textContent = R().dataCurta(r.data);
      l1.append(num, d);
      const nom = document.createElement('span'); nom.className = 'rec__nom'; nom.textContent = r.alumne || '—';
      const l3 = document.createElement('span'); l3.className = 'rec__l3';
      l3.textContent = (r.tipus === 'devolució' || (!r.tipus && r.total < 0) ? 'Devolució · ' : '') + R().euros(r.total) + ' · ' + (r.mitja || '') + (r.estat && r.estat !== 'vàlid' ? ' · ' + r.estat : '');
      if (r.estat === 'anul·lat') li.classList.add('is-anulat');
      info.append(l1, nom, l3);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ico'; b.dataset.num = r.num;
      b.title = 'Torna a imprimir'; b.setAttribute('aria-label', 'Torna a imprimir el rebut ' + r.num); b.innerHTML = ICONA_IMPRESSORA;
      b.disabled = !r.linies.length;
      li.append(info, b); ol.append(li);
    });
  }

  let tAvis;
  function avisa(text) {
    const a = $('genAvis'); a.textContent = text; a.hidden = false;
    clearTimeout(tAvis); tAvis = setTimeout(() => { a.hidden = true; }, 10000);
  }
})();

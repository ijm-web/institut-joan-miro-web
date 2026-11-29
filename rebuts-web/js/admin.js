// Secció Administració: consulta, alta, modificació, baixa i reactivació d'alumnat i conceptes,
// i (només admins) «Curs nou»: canvi de curs amb promoció de nivell i importació de l'alumnat de Clickedu.
(function () {
  const $ = (id) => document.getElementById(id);
  const F = () => window.Format;
  const PAS = 100; // files que es mostren de cop
  const XLSX_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';

  const DEF = {
    alumnat: {
      nou: 'Nou alumne', titolNou: 'Nou alumne', titolEdita: 'Alumne', etiqueta: 'l\'alumne',
      nom: 'nom_complet', nivell: true,
      cols: [['id', 'Núm.', 'c-num'], ['nom_complet', 'Nom complet', 'c-nom'], ['nivell', 'Nivell', 'c-nivell'],
        ['observacions', 'Observacions', 'c-obs'], ['estat', 'Estat', 'c-estat'], ['accions', '', 'c-acc']],
      singular: 'alumne', plural: 'alumnes',
    },
    conceptes: {
      nou: 'Nou concepte', titolNou: 'Nou concepte', titolEdita: 'Concepte', etiqueta: 'el concepte',
      nom: 'concepte', nivell: false,
      cols: [['id', 'Núm.', 'c-num'], ['concepte', 'Concepte', 'c-nom'], ['import_habitual', 'Import habitual', 'c-import'],
        ['observacions', 'Observacions', 'c-obs'], ['estat', 'Estat', 'c-estat'], ['accions', '', 'c-acc']],
      singular: 'concepte', plural: 'conceptes',
    },
  };

  const ICONA_PAPERERA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>';
  const ICONA_REACTIVA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>';

  const NOMS_CAMP = { nom: 'al nom', cognom1: 'al 1r cognom', cognom2: 'al 2n cognom', concepte: 'al concepte' };
  const ERRORS = {
    camp_obligatori: 'Falta omplir el nom.',
    nom_obligatori: 'Escriu el nom (almenys 2 lletres).',
    cognom_obligatori: 'Escriu el 1r cognom (almenys 2 lletres).',
    caracters_invalids: 'Hi ha caràcters no permesos',
    massa_llarg: 'Hi ha un camp massa llarg.',
    nivell_invalid: 'El nivell no és vàlid.',
    import_invalid: 'L\'import no és vàlid: escriu-lo com 23,50 (sense €), entre 0 i 9.999,99.',
    no_trobat: 'No s\'ha trobat el registre. Potser algú l\'ha canviat: recarrega la pàgina.',
    ocupat: 'Ara mateix s\'està desant un altre canvi. Torna-ho a provar d\'aquí a uns segons.',
    sense_permis: 'No tens permís per fer aquest canvi.',
    alumnat_a_gestio: 'L\'alumnat ve de GESTIO: s\'edita als mòduls Alumnat ESO i Alumnat Batxillerat (i Nou alumne/a).',
    fet_a_gestio: 'L\'administració dels rebuts ara es fa a GESTIO (mòdul Rebuts).',
    sense_connexio: 'No hi ha connexió. Comprova la xarxa i torna-ho a provar.',
    curs_invalid: 'El curs ha de tenir el format 2027-2028 (dos anys seguits).',
    curs_no_posterior: 'El curs nou ha de ser posterior a l\'actual.',
    ja_preparat: 'Aquest curs ja s\'havia preparat.',
    cap_fila_valida: 'Cap fila del fitxer és vàlida: revisa les columnes triades.',
    error_full: 'El full ha donat un error. Si has actualitzat el codi, comprova que has executat actualitzaV5.',
  };
  const error = (e, camp) => (ERRORS[e] || 'No s\'ha pogut desar (' + (e || 'error') + '). Torna-ho a provar.')
    + (e === 'caracters_invalids' ? (camp && NOMS_CAMP[camp] ? ' ' + NOMS_CAMP[camp] : '')
      + (camp === 'concepte' ? ': hi ha d\'haver lletres, i només s\'admeten xifres i els signes . , - ( ) / & + º ª : %.' : ': només lletres, espais, guionets i apòstrofs.') : '');

  const estat = { tipus: 'alumnat', dades: {}, nivells: [], limit: PAS, editant: null, confirma: null, iniciat: false,
    curs: '', importacio: null };
  const euros = (n) => (n === '' || n == null) ? '' : Number(n).toLocaleString('ca-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const pla = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const col = new Intl.Collator('ca', { sensitivity: 'base', numeric: true });

  document.addEventListener('rebuts:seccio', (e) => {
    if (e.detail !== 'administracio' || estat.iniciat) return;
    estat.iniciat = true;
    prepara();
    carrega(estat.tipus);
  });

  // ------------------------------------------------------------------ preparació
  function prepara() {
    if (window.Rebuts.rol === 'admin') $('segCurs').hidden = false;
    // PAS 100: amb l'alumnat de GESTIO no hi ha Administració › Alumnat (Nou rebut ja mostra l'alumnat actiu de GESTIO)
    if (window.Rebuts.alumnatGestio) {
      const b = document.querySelector('.seg__b[data-adm="alumnat"]'); if (b) b.remove();
      estat.tipus = 'conceptes'; estat.alGestio = true;
      document.querySelectorAll('.seg__b[data-adm]').forEach((x) => { const a = x.dataset.adm === 'conceptes'; x.classList.toggle('is-active', a); x.setAttribute('aria-pressed', a); });
      $('admNivellF').hidden = true; $('admNouT').textContent = DEF.conceptes.nou;
      const sub = document.querySelector('#sec-administracio .adm-cap p'); if (sub) sub.textContent = 'Conceptes i curs nou. L\'alumnat ve de GESTIO: Nou rebut mostra l\'alumnat actiu de GESTIO.';
    }
    document.querySelectorAll('.seg__b[data-adm]').forEach((b) => b.addEventListener('click', () => canviaTipus(b.dataset.adm)));
    let t;
    $('admCerca').addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { estat.limit = PAS; pinta(); }, 150); });
    $('admNivell').addEventListener('change', () => { estat.limit = PAS; pinta(); });
    $('admEstat').addEventListener('change', () => { estat.limit = PAS; pinta(); });
    $('admMes').addEventListener('click', () => { estat.limit += PAS * 3; pinta(); });
    $('admNou').addEventListener('click', () => obreDialeg(null));
    $('admCos').addEventListener('click', (e) => {
      const b = e.target.closest('[data-id]');
      if (!b) return;
      const fila = estat.dades[estat.tipus].find((f) => f.id === Number(b.dataset.id));
      if (!fila) return;
      if (b.dataset.accio === 'baixa') baixaDesDeLaTaula(fila, b);
      else if (b.dataset.accio === 'reactiva') accioDirecta('reactiva', fila, b);
      else obreDialeg(fila);
    });

    // Formulari: comprovació mentre s'escriu i format en sortir del camp
    ['fNom', 'fCognom1', 'fCognom2'].forEach((id, i) => {
      $(id).addEventListener('input', () => { comprovaCampNom(id, i < 2, false); previaNom(); });
      $(id).addEventListener('blur', () => {
        if ($(id).value.trim()) $(id).value = F().titol($(id).value, id !== 'fCognom2');
        comprovaCampNom(id, i < 2, true); previaNom();
      });
    });
    $('fConcepte').addEventListener('blur', () => {
      const v = F().neteja($('fConcepte').value);
      if (v) $('fConcepte').value = v.charAt(0).toUpperCase() + v.slice(1);
      marca('fConcepte', !!v && !!F().comprovaConcepte(v));
    });
    $('fImport').addEventListener('input', () => marca('fImport', F().llegeixImport($('fImport').value) === null));

    $('admForm').addEventListener('submit', (e) => { e.preventDefault(); desa(estat.editant ? 'modifica' : 'alta'); });
    $('dlgCancela').addEventListener('click', tancaDialeg);
    $('dlgTanca').addEventListener('click', tancaDialeg);
    $('dlgReactiva').addEventListener('click', () => desa('reactiva'));
    $('dlgNo').addEventListener('click', () => mostraConfirma(false));
    $('dlgSi').addEventListener('click', () => { const f = estat.confirma; mostraConfirma(false); if (f) f(); });
    $('admDlg').addEventListener('cancel', (e) => { if (ocupat()) e.preventDefault(); });

    preparaCursNou();
  }

  function canviaTipus(tipus) {
    if (tipus === estat.tipus) return;
    estat.tipus = tipus; estat.limit = PAS;
    document.querySelectorAll('.seg__b[data-adm]').forEach((b) => {
      const a = b.dataset.adm === tipus; b.classList.toggle('is-active', a); b.setAttribute('aria-pressed', a);
    });
    $('admAvis').hidden = true;
    const curs = tipus === 'curs';
    $('admLlista').hidden = curs; $('admCurs').hidden = !curs;
    if (curs) { if (!estat.dades.alumnat) carrega('alumnat'); else previaPromocio(); return; }
    $('admCerca').value = '';
    $('admNivellF').hidden = !DEF[tipus].nivell;
    $('admNouT').textContent = DEF[tipus].nou;
    modeGestio();
    if (estat.dades[tipus]) pinta(); else carrega(tipus);
  }

  // ------------------------------------------------------------------ dades
  async function carrega(tipus) {
    $('admCompte').textContent = 'Carregant…';
    $('admCos').innerHTML = ''; $('admCap').innerHTML = '';
    const r = await window.Rebuts.api('/api/admin?tipus=' + tipus);
    if (!r.ok) { $('admCompte').textContent = 'No s\'han pogut carregar les dades (' + (r.error || 'error') + ').'; return; }
    estat.dades[tipus] = r.files;
    if (r.nivells) posaNivells(r.nivells);
    if (tipus === 'alumnat') { estat.curs = r.curs_escolar || ''; posaCursActual(); estat.alGestio = !!r.gestio; estat.senseParella = r.sense_parella || 0; modeGestio(); }
    if (tipus === estat.tipus) pinta();
    if (estat.tipus === 'curs') { previaPromocio(); recalculaImportacio(); }
  }

  // PAS 99 (GESTIO): l'alumnat ve de GESTIO → aquí només es consulta; el curs nou només canvia el curs
  function modeGestio() {
    const g = !!estat.alGestio, alu = estat.tipus === 'alumnat';
    $('admNou').hidden = g && alu;
    if (g && alu) { $('admAvis').hidden = false; $('admAvis').textContent = 'L\'alumnat ve de GESTIO (Alumnat ESO, Alumnat Batxillerat i Nou alumne/a): els noms, els nivells, les altes i les baixes es canvien allà i aquí s\'actualitzen sols.'
      + (estat.senseParella ? ' Hi ha ' + estat.senseParella + ' alumnes antics de rebuts sense parella a GESTIO: els seus rebuts es poden consultar, però no se\'n poden fer de nous.' : ''); }
    const imp = $('impFitxer') && $('impFitxer').closest('.curs__card'); if (imp) imp.hidden = g;
    const q = document.querySelector('#admCurs .curs__quart'); if (q) q.hidden = g;
    const pv = $('cursPrevia'); if (pv) pv.hidden = g;
    const t = document.querySelector('#admCurs .curs__card p'); if (t && g) t.textContent = 'Canvia el curs escolar dels rebuts. L\'alumnat (nivells, altes i baixes) ve de GESTIO i no es toca. Es fa una vegada per curs, a l\'estiu.';
  }

  function posaNivells(nivells) {
    if (estat.nivells.join() === nivells.join()) return;
    estat.nivells = nivells;
    const sel = $('admNivell'); sel.length = 1;
    nivells.forEach((n) => sel.add(new Option(n, n)));
    sel.add(new Option('(sense nivell)', '∅'));
    const f = $('fNivell'); f.length = 1;
    nivells.forEach((n) => f.add(new Option(n, n)));
  }

  function filtrades() {
    const d = DEF[estat.tipus];
    const q = pla($('admCerca').value.trim());
    const est = $('admEstat').value, niv = d.nivell ? $('admNivell').value : '';
    return (estat.dades[estat.tipus] || []).filter((f) => {
      if (est === 'actius' && !f.actiu) return false;
      if (est === 'baixa' && f.actiu) return false;
      if (niv === '∅' && f.nivell) return false;
      if (niv && niv !== '∅' && f.nivell !== niv) return false;
      if (q && !(pla(f[d.nom]).includes(q) || pla(f.observacions).includes(q) || String(f.id) === q)) return false;
      return true;
    }).sort((a, b) => col.compare(a[d.nom], b[d.nom]));
  }

  // ------------------------------------------------------------------ taula
  function pinta() {
    if (estat.tipus === 'curs') return;
    const d = DEF[estat.tipus];
    const files = filtrades();
    const total = (estat.dades[estat.tipus] || []).length;
    $('admCompte').textContent = (files.length === 1 ? '1 ' + d.singular : files.length + ' ' + d.plural)
      + (files.length !== total ? ' (de ' + total + ')' : '');

    const cap = $('admCap'); cap.innerHTML = '';
    d.cols.forEach(([k, t, c]) => {
      const th = document.createElement('th'); th.className = c; th.scope = 'col';
      if (k === 'accions') { const s = document.createElement('span'); s.className = 'sr'; s.textContent = 'Accions'; th.append(s); }
      else th.textContent = t;
      cap.append(th);
    });

    const cos = $('admCos'); cos.innerHTML = '';
    const frag = document.createDocumentFragment();
    files.slice(0, estat.limit).forEach((f) => {
      const tr = document.createElement('tr');
      if (!f.actiu) tr.className = 'is-baixa';
      d.cols.forEach(([k, , c]) => {
        const td = document.createElement('td'); td.className = c;
        if (estat.alGestio && estat.tipus === 'alumnat' && (k === d.nom || k === 'accions')) { td.textContent = k === d.nom ? (f[k] || '') : ''; tr.append(td); return; }   // PAS 99
        if (k === d.nom) {
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'lnk'; b.dataset.id = f.id; b.textContent = f[k] || '(sense nom)';
          b.title = 'Modifica';
          td.append(b);
          if (f.devolucio) { const s = document.createElement('span'); s.className = 'chip chip--avis'; s.textContent = 'devolució'; td.append(' ', s); }
          if (estat.tipus === 'alumnat' && f[k] && !f[k].includes(', ')) {
            const s = document.createElement('span'); s.className = 'chip chip--avis'; s.textContent = 'revisa el format';
            s.title = 'El nom no té el format «Cognoms, Nom»'; td.append(' ', s);
          }
        } else if (k === 'estat') {
          const s = document.createElement('span'); s.className = 'chip ' + (f.actiu ? 'chip--ok' : 'chip--off');
          s.textContent = f.actiu ? 'Actiu' : 'De baixa'; td.append(s);
        } else if (k === 'accions') {
          const b = document.createElement('button');
          b.type = 'button'; b.dataset.id = f.id;
          b.dataset.accio = f.actiu ? 'baixa' : 'reactiva';
          b.className = 'ico ' + (f.actiu ? 'ico--perill' : 'ico--ok');
          b.innerHTML = f.actiu ? ICONA_PAPERERA : ICONA_REACTIVA;
          b.title = f.actiu ? 'Dona de baixa' : 'Reactiva';
          b.setAttribute('aria-label', (f.actiu ? 'Dona de baixa ' : 'Reactiva ') + (f[d.nom] || ''));
          td.append(b);
        } else if (k === 'import_habitual') td.textContent = (f.devolucio && f[k] !== '' ? '− ' : '') + euros(f[k]);
        else td.textContent = f[k] == null ? '' : f[k];
        tr.append(td);
      });
      frag.append(tr);
    });
    cos.append(frag);
    if (!files.length) {
      const tr = document.createElement('tr'), td = document.createElement('td');
      td.colSpan = d.cols.length; td.className = 'buit'; td.textContent = 'No hi ha cap resultat amb aquests filtres.';
      tr.append(td); cos.append(tr);
    }
    $('admMesP').hidden = files.length <= estat.limit;
  }

  // ------------------------------------------------------------------ baixa i reactivació des de la taula
  async function baixaDesDeLaTaula(fila, boto) {
    const d = DEF[estat.tipus];
    const si = await window.Rebuts.confirma({
      titol: 'Donar de baixa',
      text: 'Segur que vols donar de baixa ' + d.etiqueta + ' «' + fila[d.nom] + '»?',
      detall: 'No s\'esborra: deixarà de sortir a les llistes per fer rebuts, però els rebuts antics es conserven. Es pot reactivar quan calgui.',
      boto: 'Dona de baixa', perill: true,
    });
    if (si) accioDirecta('baixa', fila, boto);
  }

  async function accioDirecta(accio, fila, boto) {
    boto.disabled = true;
    const r = await window.Rebuts.api('/api/admin', { tipus: estat.tipus, accio, dades: { id: fila.id } });
    boto.disabled = false;
    if (!r.ok) { avisa(error(r.error), true); return; }
    aplica(r.fila, accio);
  }

  function aplica(fila, accio) {
    const d = DEF[estat.tipus];
    const llista = estat.dades[estat.tipus];
    const i = llista.findIndex((f) => f.id === fila.id);
    if (i >= 0) llista[i] = fila; else llista.push(fila);
    const nom = '«' + fila[d.nom] + '»';
    avisa({ alta: 'S\'ha donat d\'alta ' + nom + ' (núm. ' + fila.id + ').', modifica: 'S\'han desat els canvis de ' + nom + '.',
      baixa: nom + ' s\'ha donat de baixa.', reactiva: nom + ' torna a estar actiu.' }[accio]);
    pinta();
    document.dispatchEvent(new CustomEvent('rebuts:dades', { detail: estat.tipus }));
  }

  // ------------------------------------------------------------------ formulari
  function marca(id, dolent) { $(id).classList.toggle('is-error', !!dolent); $(id).setAttribute('aria-invalid', dolent ? 'true' : 'false'); }

  function comprovaCampNom(id, obligatori, estricte) {
    const e = F().comprovaPart($(id).value, obligatori);
    // Mentre s'escriu només es marquen els caràcters no permesos; en sortir del camp, també els buits
    marca(id, e === 'caracters_invalids' || e === 'massa_llarg' || (estricte && e && $(id).value.trim() !== '') );
    return e;
  }

  function previaNom() {
    const d = { nom: $('fNom').value, cognom1: $('fCognom1').value, cognom2: $('fCognom2').value };
    $('fNomPrevia').textContent = (d.cognom1.trim() || d.nom.trim()) ? F().composaNom(d) : '—';
  }

  function obreDialeg(fila) {
    const d = DEF[estat.tipus];
    estat.editant = fila || null;
    document.querySelectorAll('[data-camps]').forEach((el) => { el.hidden = el.dataset.camps !== estat.tipus; });
    $('dlgTitol').textContent = fila ? d.titolEdita : d.titolNou;
    $('dlgId').textContent = fila ? 'núm. ' + fila.id : '';
    $('dlgEstat').hidden = !fila || fila.actiu;
    $('dlgMsg').textContent = '';
    document.querySelectorAll('#admForm .is-error').forEach((x) => x.classList.remove('is-error'));
    if (estat.tipus === 'alumnat') {
      const p = fila ? F().separaNom(fila.nom_complet) : { nom: '', cognom1: '', cognom2: '', format: true };
      $('fNom').value = p.nom; $('fCognom1').value = p.cognom1; $('fCognom2').value = p.cognom2;
      $('fNomAvis').hidden = p.format;
      $('fNivell').value = fila ? fila.nivell : '';
      previaNom();
    } else {
      $('fConcepte').value = fila ? fila.concepte : '';
      $('fImport').value = fila && fila.import_habitual !== '' ? Number(fila.import_habitual).toFixed(2).replace('.', ',') : '';
      $('fDevolucio').checked = !!(fila && fila.devolucio);
    }
    $('fObs').value = fila ? fila.observacions : '';
    $('dlgReactiva').hidden = !fila || fila.actiu;
    mostraConfirma(false);
    ocupa(false);
    $('admDlg').showModal();
    (estat.tipus === 'alumnat' ? $('fNom') : $('fConcepte')).focus();
  }

  function tancaDialeg() { if (!ocupat()) $('admDlg').close(); }

  function pregunta(text, boto, accio) {
    $('dlgConfirmaT').textContent = text;
    $('dlgSi').textContent = boto;
    estat.confirma = accio;
    mostraConfirma(true);
  }
  function mostraConfirma(si) {
    $('dlgConfirma').hidden = !si; $('dlgPeu').hidden = si;
    if (!si) estat.confirma = null; else $('dlgNo').focus();
  }

  const ocupat = () => $('dlgDesa').disabled;
  function ocupa(si) {
    ['dlgDesa', 'dlgReactiva', 'dlgCancela', 'dlgSi', 'dlgNo'].forEach((id) => { $(id).disabled = si; });
    $('dlgDesa').textContent = si ? 'Desant…' : 'Desa';
  }

  function llegeixForm() {
    const dades = { observacions: F().neteja($('fObs').value) };
    if (estat.tipus === 'alumnat') {
      dades.nom = F().titol($('fNom').value, true);
      dades.cognom1 = F().titol($('fCognom1').value, true);
      dades.cognom2 = F().titol($('fCognom2').value, false);
      dades.nivell = $('fNivell').value;
    } else {
      dades.concepte = F().neteja($('fConcepte').value);
      const imp = F().llegeixImport($('fImport').value);
      dades.import_habitual = imp === null ? $('fImport').value : (imp === '' ? '' : imp.toFixed(2));
      dades.devolucio = $('fDevolucio').checked;
    }
    return dades;
  }

  function validaLocal(d) {
    if (estat.tipus === 'alumnat') {
      const camps = [['nom', 'fNom', true], ['cognom1', 'fCognom1', true], ['cognom2', 'fCognom2', false]];
      for (const [k, id, obl] of camps) {
        const e = F().comprovaPart(d[k], obl);
        if (e) {
          marca(id, true);
          const codi = e === 'obligatori' || e === 'massa_curt' ? (k === 'nom' ? 'nom_obligatori' : 'cognom_obligatori') : e;
          return [codi, id, k];
        }
      }
    } else {
      const e = F().comprovaConcepte(d.concepte);
      if (e) { marca('fConcepte', true); return [e === 'obligatori' ? 'camp_obligatori' : e, 'fConcepte', 'concepte']; }
      if (F().llegeixImport($('fImport').value) === null) { marca('fImport', true); return ['import_invalid', 'fImport']; }
    }
    if (d.observacions.length > 300) return ['massa_llarg', 'fObs'];
    return null;
  }

  async function desa(accio, forca) {
    let dades = {};
    if (accio === 'alta' || accio === 'modifica') {
      dades = llegeixForm();
      const v = validaLocal(dades);
      if (v) { $('dlgMsg').textContent = error(v[0], v[2]); $(v[1]).focus(); return; }
    }
    if (estat.editant) dades.id = estat.editant.id;

    $('dlgMsg').textContent = '';
    ocupa(true);
    const r = await window.Rebuts.api('/api/admin', { tipus: estat.tipus, accio, dades, forca: !!forca });
    ocupa(false);

    if (!r.ok && r.error === 'duplicat') {
      const ex = r.existent || {};
      pregunta('Ja hi ha ' + (estat.tipus === 'alumnat' ? 'un alumne' : 'un concepte') + ' amb aquest nom (núm. ' + ex.id
        + (ex.actiu ? '' : ', de baixa') + '). Vols desar-lo igualment?', 'Desa igualment', () => desa(accio, true));
      return;
    }
    if (!r.ok) { $('dlgMsg').textContent = error(r.error, r.camp); return; }
    $('admDlg').close();
    aplica(r.fila, accio);
  }

  let tAvis;
  function avisa(text, esError) {
    const a = $('admAvis'); a.textContent = text; a.hidden = false;
    a.classList.toggle('avis--error', !!esError);
    clearTimeout(tAvis); tAvis = setTimeout(() => { a.hidden = true; }, 8000);
  }

  // ================================================================== CURS NOU (admins)
  function preparaCursNou() {
    $('cursNou').addEventListener('input', previaPromocio);
    document.querySelectorAll('input[name=quart]').forEach((r) => r.addEventListener('change', previaPromocio));
    $('cursPrepara').addEventListener('click', preparaCurs);
    $('impFitxer').addEventListener('change', llegeixFitxer);
    $('impMode').addEventListener('change', () => { mostraMode(); recalculaImportacio(); });
    ['impComplet', 'impNom', 'impCognom1', 'impCognom2', 'impNivell'].forEach((id) => $(id).addEventListener('change', recalculaImportacio));
    $('impBaixa').addEventListener('change', recalculaImportacio);
    $('impImporta').addEventListener('click', importa);
  }

  const cursSeguent = (c) => { const m = String(c || '').match(/^(\d{4})-(\d{4})$/); return m ? (Number(m[1]) + 1) + '-' + (Number(m[2]) + 1) : ''; };

  function posaCursActual() {
    $('cursActual').textContent = estat.curs || '—';
    if (!$('cursNou').value) $('cursNou').value = cursSeguent(estat.curs);
  }

  function previaPromocio() {
    const alumnes = (estat.dades.alumnat || []).filter((a) => a.actiu);
    const quart = (document.querySelector('input[name=quart]:checked') || {}).value;
    const t = $('cursPrevia'); t.innerHTML = '';
    const cap = t.createTHead().insertRow();
    ['Ara', 'Curs nou', 'Alumnes'].forEach((x, i) => { const th = document.createElement('th'); th.textContent = x; if (i === 2) th.className = 'c-import'; cap.append(th); });
    const tb = t.createTBody();
    F().NIVELLS.concat(['']).forEach((n) => {
      const q = alumnes.filter((a) => (a.nivell || '') === n).length;
      if (!q) return;
      const desti = n === '2n BAT' || (n === '4t ESO' && quart === 'baixa') ? 'baixa' : (F().nivellSeguent(n) || 'sense canvis');
      const tr = tb.insertRow();
      [n || '(sense nivell)', desti, q].forEach((x, i) => { const td = tr.insertCell(); td.textContent = x; if (i === 2) td.className = 'c-import'; if (x === 'baixa') td.className = 'txt-perill'; });
    });
    const c = $('cursNou').value.trim();
    const ok = /^\d{4}-\d{4}$/.test(c) && Number(c.slice(5)) === Number(c.slice(0, 4)) + 1;
    $('cursMsg').textContent = c && !ok ? ERRORS.curs_invalid : (ok && estat.curs && c <= estat.curs ? ERRORS.curs_no_posterior : '');
    marca('cursNou', !!$('cursMsg').textContent);
    $('cursPrepara').textContent = 'Prepara el curs ' + (ok ? c : 'nou');
    $('cursPrepara').disabled = !ok || !!$('cursMsg').textContent || !alumnes.length;
  }

  async function preparaCurs() {
    const c = $('cursNou').value.trim();
    const quart = document.querySelector('input[name=quart]:checked').value;
    const si = await window.Rebuts.confirma({
      titol: 'Preparar el curs ' + c,
      text: 'El curs escolar passarà de ' + (estat.curs || '—') + ' a ' + c + (estat.alGestio ? '. L\'alumnat ve de GESTIO: no es toca.' : ' i l\'alumnat actiu passarà al nivell següent.'),
      detall: 'Els de 2n BAT' + (quart === 'baixa' ? ' i els de 4t ESO' : '') + ' es donaran de baixa. Només es pot fer una vegada per curs. '
        + 'Els rebuts nous es desaran amb el curs ' + c + '.',
      boto: 'Prepara el curs', perill: true,
    });
    if (!si) return;
    $('cursPrepara').disabled = true; $('cursPrepara').textContent = 'Preparant…';
    const r = await window.Rebuts.api('/api/curs', { accio: 'prepara', curs_nou: c, quart });
    if (!r.ok) { $('cursMsg').textContent = error(r.error); previaPromocio(); return; }
    estat.curs = r.curs_escolar;
    avisa('Curs ' + r.curs_escolar + ' preparat: ' + r.comptes.promocionats + ' alumnes han passat de nivell i ' + r.comptes.baixes + ' s\'han donat de baixa.');
    $('cursNou').value = '';
    estat.dades = {};
    await carrega('alumnat');
    document.dispatchEvent(new CustomEvent('rebuts:dades', { detail: 'alumnat' }));
  }

  // ---------------------------------------------------------------- importació
  async function llegeixFitxer() {
    const f = $('impFitxer').files[0];
    $('impMsg').textContent = ''; $('impMapa').hidden = true; estat.importacio = null;
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { $('impMsg').textContent = 'El fitxer és massa gran (màxim 5 MB).'; return; }
    try { await window.Rebuts.carregaScript(XLSX_URL); } catch (e) { $('impMsg').textContent = 'No s\'ha pogut carregar el lector de fitxers. Comprova la connexió.'; return; }
    try {
      const buf = await f.arrayBuffer();
      let wb;
      if (/\.csv$/i.test(f.name)) {
        let text = new TextDecoder('utf-8').decode(buf);
        if (text.includes('�')) text = new TextDecoder('windows-1252').decode(buf); // CSV antic de Windows
        wb = window.XLSX.read(text, { type: 'string' });
      } else wb = window.XLSX.read(buf, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const files = window.XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false }).filter((r) => r.some((c) => String(c).trim()));
      if (files.length < 2) { $('impMsg').textContent = 'El fitxer no té dades (cal una fila de títols i almenys una fila d\'alumne).'; return; }
      // La fila de títols és la primera que té almenys dues cel·les de text
      const iCap = Math.max(0, files.findIndex((r) => r.filter((c) => String(c).trim()).length >= 2));
      estat.importacio = { cap: files[iCap].map((c, i) => String(c).trim() || 'Columna ' + (i + 1)), files: files.slice(iCap + 1) };
      omplirMapa();
      $('impMapa').hidden = false;
      recalculaImportacio();
    } catch (e) {
      $('impMsg').textContent = 'No s\'ha pogut llegir el fitxer. Ha de ser un Excel (.xlsx) o un CSV.';
    }
  }

  function omplirMapa() {
    const cap = estat.importacio.cap;
    const busca = (re) => cap.findIndex((c) => re.test(F().clauNom(c)));
    const posa = (id, i, buida) => {
      const s = $(id); s.length = 0;
      if (buida) s.add(new Option('— cap —', ''));
      cap.forEach((c, j) => s.add(new Option(c, j)));
      s.value = i >= 0 ? String(i) : (buida ? '' : '0');
    };
    const iC1 = busca(/^(1r |primer )?cognom ?1?$|^cognom1$|^primer cognom/), iC2 = busca(/^(2n |segon )?cognom ?2$|^cognom2$|^segon cognom/);
    const iNom = busca(/^nom$|^nom de pila|^nombre$/);
    const iComplet = busca(/nom complet|^alumne|^alumno|cognoms i nom|apellidos y nombre|^nom i cognoms/);
    const iNiv = busca(/^curs|^nivell|^grup|^etapa|^classe|^curso/);
    $('impMode').value = iComplet >= 0 && (iNom < 0 || iC1 < 0) ? 'complet' : 'parts';
    posa('impComplet', iComplet, false);
    posa('impNom', iNom, false); posa('impCognom1', iC1, false); posa('impCognom2', iC2, true);
    posa('impNivell', iNiv, false);
    mostraMode();
  }
  function mostraMode() {
    const m = $('impMode').value;
    document.querySelectorAll('#impMapa [data-mode]').forEach((el) => { el.hidden = el.dataset.mode !== m; });
  }

  /** Converteix les files del fitxer en { nom_complet, nivell } i calcula què passarà. */
  function recalculaImportacio() {
    const imp = estat.importacio;
    if (!imp || !estat.dades.alumnat) return;
    const v = (fila, id) => ($(id).value === '' ? '' : String(fila[Number($(id).value)] || ''));
    const mode = $('impMode').value;
    const bones = [], dolentes = [], vistes = new Set();
    imp.files.forEach((fila, i) => {
      let parts;
      if (mode === 'complet') {
        const t = v(fila, 'impComplet');
        parts = t.includes(',') ? { cognom1: t.split(',')[0], nom: t.split(',').slice(1).join(' ') } : F().separaNom(t);
        if (!t.includes(',')) parts = { nom: parts.nom, cognom1: [parts.cognom1, parts.cognom2].filter(Boolean).join(' ') };
      } else parts = { nom: v(fila, 'impNom'), cognom1: v(fila, 'impCognom1'), cognom2: v(fila, 'impCognom2') };
      const err = F().comprovaPart(parts.nom, true) || F().comprovaPart(parts.cognom1, true) || F().comprovaPart(parts.cognom2 || '', false);
      const nivell = F().normalitzaNivell(v(fila, 'impNivell'));
      const nomComplet = F().composaNom(parts);
      if (err || !nivell) { dolentes.push({ fila: i + 2, nom: nomComplet || '(buit)', motiu: err ? 'nom incorrecte' : 'nivell no reconegut («' + v(fila, 'impNivell') + '»)' }); return; }
      const k = F().clauNom(nomComplet);
      if (vistes.has(k)) { dolentes.push({ fila: i + 2, nom: nomComplet, motiu: 'repetit al fitxer' }); return; }
      vistes.add(k);
      bones.push({ nom_complet: nomComplet, nivell, clau: k });
    });
    // Comparació amb l'alumnat actual
    const perClau = new Map();
    estat.dades.alumnat.forEach((a) => { const k = F().clauNom(a.nom_complet); if (!perClau.has(k)) perClau.set(k, a); });
    const c = { nous: 0, canvi: 0, reactivats: 0, igual: 0, baixes: 0 };
    const trobats = new Set();
    bones.forEach((b) => {
      const a = perClau.get(b.clau);
      if (!a) { c.nous++; return; }
      trobats.add(a.id);
      if (!a.actiu) c.reactivats++; else if (a.nivell !== b.nivell) c.canvi++; else c.igual++;
    });
    if ($('impBaixa').checked) c.baixes = estat.dades.alumnat.filter((a) => a.actiu && !trobats.has(a.id)).length;
    imp.bones = bones; imp.dolentes = dolentes;

    const p = $('impPrevia'); p.innerHTML = '';
    const llista = document.createElement('ul');
    [[c.nous, 'altes noves'], [c.canvi, 'canvis de nivell'], [c.reactivats, 'reactivacions'], [c.igual, 'sense canvis'],
      [c.baixes, 'baixes (no surten al fitxer)'], [dolentes.length, 'files descartades']].forEach(([n, t]) => {
      const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = n; li.append(b, ' ' + t); llista.append(li);
    });
    p.append(llista);
    if (dolentes.length) {
      const d = document.createElement('details'); const s = document.createElement('summary'); s.textContent = 'Veure les files descartades';
      const ul = document.createElement('ul');
      dolentes.slice(0, 30).forEach((x) => { const li = document.createElement('li'); li.textContent = 'Fila ' + x.fila + ': ' + x.nom + ' — ' + x.motiu; ul.append(li); });
      if (dolentes.length > 30) { const li = document.createElement('li'); li.textContent = '… i ' + (dolentes.length - 30) + ' més.'; ul.append(li); }
      d.append(s, ul); p.append(d);
    }
    $('impImporta').disabled = !bones.length;
    $('impImporta').textContent = 'Importa ' + bones.length + (bones.length === 1 ? ' alumne' : ' alumnes');
    imp.comptes = c;
  }

  async function importa() {
    const imp = estat.importacio;
    if (!imp || !imp.bones.length) return;
    const baixa = $('impBaixa').checked;
    const si = await window.Rebuts.confirma({
      titol: 'Importar l\'alumnat',
      text: imp.comptes.nous + ' altes, ' + imp.comptes.canvi + ' canvis de nivell, ' + imp.comptes.reactivats + ' reactivacions'
        + (baixa ? ' i ' + imp.comptes.baixes + ' baixes.' : '.'),
      detall: (imp.dolentes.length ? imp.dolentes.length + ' files del fitxer no s\'importaran (revisa-les). ' : '')
        + 'Els rebuts ja fets no canvien.',
      boto: 'Importa', perill: baixa && imp.comptes.baixes > 0,
    });
    if (!si) return;
    $('impImporta').disabled = true; $('impImporta').textContent = 'Important…';
    const r = await window.Rebuts.api('/api/curs', { accio: 'importa', baixa_absents: baixa,
      files: imp.bones.map((b) => ({ nom_complet: b.nom_complet, nivell: b.nivell })) });
    if (!r.ok) { $('impMsg').textContent = error(r.error); recalculaImportacio(); return; }
    const k = r.comptes;
    avisa('Importació feta: ' + k.nous + ' altes, ' + k.actualitzats + ' canvis de nivell, ' + k.reactivats + ' reactivacions'
      + (baixa ? ', ' + k.baixes + ' baixes' : '') + '.');
    $('impFitxer').value = ''; $('impMapa').hidden = true; estat.importacio = null;
    estat.dades = {};
    await carrega('alumnat');
    document.dispatchEvent(new CustomEvent('rebuts:dades', { detail: 'alumnat' }));
  }
})();

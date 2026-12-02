// PAS 97 · Rebuts dins de GESTIO: substitueix app.js de l'aplicació antiga. La sessió és la de GESTIO (galeta) i cada crida
// /api/… de les seccions (admin.js, generacio.js, consulta.js) va a GESTIO com l'acció «rebuts» {ruta, metode, cerca, cos}.
// Qui pot fer què ho decideix GESTIO (permisos del mòdul Rebuts i la fase de la integració, config › rebuts_fase).
(function () {
  const $ = (id) => document.getElementById(id);
  const ROLS = { admin: 'Admin', secretaria: 'Secretaria', consulta: 'Consulta' };
  const dinsGestio = window.top !== window;
  if (dinsGestio) document.documentElement.classList.add('dins-gestio');
  // PAS 100: la franja de dalt (nom, perfil, Ajuda, GESTIO) s'amaga també des del codi, no només amb el CSS
  if (dinsGestio) { const treu = () => { const h = document.querySelector('header.top'); if (h) { h.hidden = true; h.style.display = 'none'; } }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', treu); else treu(); }

  // Crida a /api/… → GESTIO. Retorna sempre un objecte (amb ok:false si hi ha error).
  const api = (url, cos) => {
    const u = new URL(url, location.origin), cerca = {};
    u.searchParams.forEach((v, k) => { cerca[k] = v; });
    const peticio = { accio: 'rebuts', ruta: u.pathname, metode: cos === undefined ? 'GET' : 'POST', cerca, cos: cos === undefined ? null : cos };
    // PAS 106: si un administrador fa servir «Entra com a» a GESTIO (mateixa pestanya), les crides van amb el mateix rol
    let ca = null; try { ca = JSON.parse(sessionStorage.getItem('gsComA') || 'null'); if (ca && ca.id) peticio.com_a = ca.id; } catch (e) { /* sense emmagatzematge */ }
    // PAS 107: cada escriptura en nom d'un altre docent s'ha de confirmar (el servidor ho exigeix i ho marca al registre)
    if (ca && ca.id && peticio.metode === 'POST') return confirma({ titol: 'Desar en nom d’un altre docent', text: 'Esteu fent servir GESTIO com a ' + (ca.nom || 'un altre docent') + '. Aquest canvi es desarà en nom seu.', detall: 'Al registre quedarà marcat amb el vostre correu i el seu.', boto: 'Desa en nom seu', perill: true })
      .then((v) => { if (!v) return { ok: false, error: 'com_a_cancel', detall: 'Desament cancel·lat.' }; peticio.com_a_confirmat = true; return envia(peticio); });
    return envia(peticio);
  };
  const envia = (peticio) => {
    return fetch('/api/gestio/api', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(peticio) })
      .then(async (r) => {
        const d = await r.json().catch(() => ({ ok: false, error: 'error_servidor' }));
        if (r.status === 401 || d.error === 'sessio_no_valida') surt();
        return d;
      })
      .catch(() => ({ ok: false, error: 'sense_connexio' }));
  };
  function confirma(o) {
    return new Promise((resol) => {
      const d = $('confDlg');
      $('confTitol').textContent = o.titol || 'Confirmació';
      $('confText').textContent = o.text || '';
      $('confDetall').textContent = o.detall || '';
      $('confDetall').hidden = !o.detall;
      const si = $('confSi'), no = $('confNo');
      si.textContent = o.boto || 'D\'acord';
      si.className = 'btn ' + (o.perill ? 'btn--perill btn--perill-ple' : 'btn--accio');
      const acaba = (v) => { si.onclick = no.onclick = d.oncancel = null; d.close(); resol(v); };
      si.onclick = () => acaba(true);
      no.onclick = () => acaba(false);
      d.oncancel = (e) => { e.preventDefault(); acaba(false); };
      d.showModal();
      (o.perill ? no : si).focus();
    });
  }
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
  window.Rebuts = { api, confirma, carregaScript, rol: null, dinsGestio: true };

  function surt() { (window.top || window).location.href = '/gestio/'; }
  $('sortir').addEventListener('click', surt);
  $('sortir').textContent = dinsGestio ? 'GESTIO' : 'Torna a GESTIO';

  const ERRORS = { sense_permis: 'No teniu permís al mòdul Rebuts de GESTIO.', db_rebuts_no_configurat: 'Falta config › db_rebuts (ID del full rebuts_db) a GESTIO.' };
  api('/api/sessio').then((s) => {
    if (!s.ok) { $('carregant').textContent = ERRORS[s.error] || 'No s\'ha pogut obrir Rebuts (' + (s.error || 'error') + ').'; return; }
    $('qui').textContent = s.nom || s.usuari;
    $('qui').title = s.usuari;
    $('rol').textContent = ROLS[s.rol] || s.rol;
    $('usuari').hidden = false;
    $('carregant').hidden = true;
    $('app').hidden = false;
    window.Rebuts.rol = s.rol;
    window.Rebuts.alumnatGestio = !!s.alumnat_gestio;   // PAS 100: l'alumnat ve de GESTIO (sense Administració › Alumnat)
    preparaPestanyes(s.rol, s.seccions || ['consulta'], s.fase);
  });

  // --- Pestanyes: les del rol i de la fase de la integració (es recorda la darrera oberta) ---
  function preparaPestanyes(rol, seccions, fase) {
    const tabs = [...document.querySelectorAll('.tab')];
    tabs.forEach((t) => { if (!t.dataset.rols.split(' ').includes(rol) || seccions.indexOf(t.dataset.seccio) < 0) { t.remove(); $('sec-' + t.dataset.seccio).hidden = true; } });
    const visibles = [...document.querySelectorAll('.tab')];
    if (fase < 3) {
      const av = document.createElement('p'); av.className = 'msg'; av.id = 'avisFase';
      av.textContent = fase < 2 ? 'Rebuts a GESTIO (fase 1): de moment només Consulta / Informes. Els rebuts nous es continuen fent a l\'aplicació de rebuts.'
        : 'Rebuts a GESTIO (fase 2): Nou rebut (amb l\'alumnat actiu de GESTIO) i Consulta / Informes. Els conceptes es continuen administrant a l\'aplicació de rebuts.';
      document.querySelector('nav.tabs').before(av);
    }
    const obre = (nom) => {
      visibles.forEach((t) => {
        const actiu = t.dataset.seccio === nom;
        t.classList.toggle('is-active', actiu);
        t.setAttribute('aria-selected', actiu);
        t.tabIndex = actiu ? 0 : -1;
        $('sec-' + t.dataset.seccio).hidden = !actiu;
      });
      try { localStorage.setItem('gestio.rebuts.seccio', nom); } catch (e) {}
      document.dispatchEvent(new CustomEvent('rebuts:seccio', { detail: nom }));
    };
    visibles.forEach((t) => t.addEventListener('click', () => obre(t.dataset.seccio)));
    let inicial = 'generacio';
    try { inicial = localStorage.getItem('gestio.rebuts.seccio') || inicial; } catch (e) {}
    if (!visibles.some((t) => t.dataset.seccio === inicial)) inicial = visibles[0].dataset.seccio;
    obre(inicial);
  }
})();

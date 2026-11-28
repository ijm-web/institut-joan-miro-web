// Funcions de format i comprovació compartides (les mateixes regles que aplica el full a Code.gs).
// window.Format = { RE_NOM, RE_CONCEPTE, titol, composaNom, separaNom, comprovaPart, comprovaConcepte,
//                   llegeixImport, normalitzaNivell, nivellSeguent, NIVELLS, clauNom }
(function () {
  const RE_NOM = /^[A-Za-zÀ-ÖØ-öø-ÿĀ-ſ·'’\- ]+$/;
  const RE_CONCEPTE = /^[0-9A-Za-zÀ-ÖØ-öø-ÿĀ-ſ·'’\- .,()/&+ºª:%]+$/;
  const TE_LLETRA = /[A-Za-zÀ-ÿĀ-ſ]/;
  const PARTICULES = ['de', 'del', 'dels', 'la', 'las', 'les', 'los', 'el', 'i', 'y', 'da', 'das', 'do', 'dos', 'di', 'van', 'von', 'der', 'du'];
  const NIVELLS = ['1r ESO', '2n ESO', '3r ESO', '4t ESO', '1r BAT', '2n BAT'];

  const neteja = (v) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();

  /** «garcía DE LA torre» → «García de la Torre» (la primera paraula sempre amb majúscula si esPrimera). */
  function titol(s, esPrimera = true) {
    return neteja(s).split(' ').filter(Boolean).map((w, i) => {
      const nucli = w.replace(/^[dl]['’]/i, '');
      if (nucli !== nucli.toLowerCase() && nucli !== nucli.toUpperCase()) return w;
      const l = w.toLowerCase();
      if (PARTICULES.includes(l) && !(esPrimera && i === 0)) return l;
      const prefix = (l.match(/^[dl]['’]/) || [''])[0];
      return prefix + l.slice(prefix.length).replace(/(^|[-'’])(\p{L})/gu, (x, a, c) => a + c.toUpperCase());
    }).join(' ');
  }

  /** Comprova una part del nom. Retorna '' si és correcta o el codi d'error. */
  function comprovaPart(v, obligatori) {
    const s = neteja(v);
    if (!s) return obligatori ? 'obligatori' : '';
    if (obligatori && s.length < 2) return 'massa_curt';
    if (s.length > 50) return 'massa_llarg';
    if (!RE_NOM.test(s) || !TE_LLETRA.test(s)) return 'caracters_invalids';
    return '';
  }

  /** { nom, cognom1, cognom2 } → «Cognom1 Cognom2, Nom» */
  function composaNom(d) {
    const c = titol(d.cognom1, true) + (neteja(d.cognom2) ? ' ' + titol(d.cognom2, false) : '');
    return c + (neteja(d.nom) ? ', ' + titol(d.nom, true) : '');
  }

  /**
   * «García de la Torre Puig, Maria» → { nom: 'Maria', cognom1: 'García de la Torre', cognom2: 'Puig', format: true }
   * El primer cognom s'emporta les partícules que el precedeixen (de, la…). Si no hi ha coma (noms antics),
   * es proposa «Nom Cognom1 Cognom2» i format = false perquè es revisi.
   */
  function separaNom(nomComplet) {
    let s = neteja(nomComplet), cognoms, nom, format = true;
    if (s.includes(',')) { const i = s.indexOf(','); cognoms = s.slice(0, i).trim(); nom = s.slice(i + 1).trim(); }
    else if (/\.\S/.test(s)) { const i = s.lastIndexOf('.'); cognoms = s.slice(0, i).trim(); nom = s.slice(i + 1).trim(); format = false; }
    else { const p = s.split(' '); nom = p.shift() || ''; cognoms = p.join(' '); format = false; }
    const paraules = cognoms.split(' ').filter(Boolean);
    const c1 = [];
    while (paraules.length) {
      const w = paraules.shift(); c1.push(w);
      if (!PARTICULES.includes(w.toLowerCase())) break;
    }
    return { nom, cognom1: c1.join(' '), cognom2: paraules.join(' '), format };
  }

  function comprovaConcepte(v) {
    const s = neteja(v);
    if (s.length < 2) return 'obligatori';
    if (s.length > 80) return 'massa_llarg';
    if (!RE_CONCEPTE.test(s) || !TE_LLETRA.test(s)) return 'caracters_invalids';
    return '';
  }

  /** «23,5» «23.50 €» → 23.5 ; buit → '' ; incorrecte → null. Màxim 9.999,99 i dos decimals. */
  function llegeixImport(v) {
    const t = String(v == null ? '' : v).replace('€', '').replace(/\s/g, '').replace(',', '.');
    if (t === '') return '';
    if (!/^\d{1,4}(\.\d{1,2})?$/.test(t)) return null;
    return Number(t);
  }

  function normalitzaNivell(v) {
    const s = neteja(v);
    if (!s) return '';
    if (NIVELLS.includes(s)) return s;
    let m = s.match(/^([1-4])\s*(?:r|n|t|º|ª|o|er|on|rt|ero)?\.?\s*(?:d['’]\s*|de\s+)?(ESO|BTX|BATX?|BACH\w*|BATXILLERAT)/i), n, etapa;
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
  const nivellSeguent = (n) => ({ '1r ESO': '2n ESO', '2n ESO': '3r ESO', '3r ESO': '4t ESO', '4t ESO': '1r BAT', '1r BAT': '2n BAT' }[n] || '');
  const clauNom = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\s,.]+/g, ' ').trim().toLowerCase();

  window.Format = { RE_NOM, RE_CONCEPTE, titol, composaNom, separaNom, comprovaPart, comprovaConcepte, llegeixImport,
    normalitzaNivell, nivellSeguent, NIVELLS, clauNom, neteja };
})();

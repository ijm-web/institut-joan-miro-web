// Rebut: format dels imports i les dates, import en lletres (català) i impressió del rebut doble.
// window.Rebut = { euros, enLletres, dataCurta, dataLlarga, imprimeix }
(function () {
  const euros = (n) => Number(n || 0).toLocaleString('ca-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';

  // ---------------------------------------------------------------- nombres en lletres
  const UNITATS = ['zero', 'un', 'dos', 'tres', 'quatre', 'cinc', 'sis', 'set', 'vuit', 'nou', 'deu', 'onze', 'dotze',
    'tretze', 'catorze', 'quinze', 'setze', 'disset', 'divuit', 'dinou'];
  const DESENES = ['', '', 'vint', 'trenta', 'quaranta', 'cinquanta', 'seixanta', 'setanta', 'vuitanta', 'noranta'];

  function fins100(n) {
    if (n < 20) return UNITATS[n];
    const d = Math.floor(n / 10), u = n % 10;
    if (!u) return DESENES[d];
    return DESENES[d] + (d === 2 ? '-i-' : '-') + UNITATS[u];
  }
  function fins1000(n) {
    const c = Math.floor(n / 100), r = n % 100;
    const cents = c === 0 ? '' : c === 1 ? 'cent' : UNITATS[c] + '-cents';
    if (!r) return cents || 'zero';
    return (cents ? cents + ' ' : '') + fins100(r);
  }
  function nombre(n) {
    if (n < 1000) return fins1000(n);
    const m = Math.floor(n / 1000), r = n % 1000;
    const milers = m === 1 ? 'mil' : fins1000(m) + ' mil';
    return r ? milers + ' ' + fins1000(r) : milers;
  }
  /** 51.12 → «cinquanta-un euros amb dotze cèntims» */
  function enLletres(import_) {
    const cts = Math.round(Math.abs(Number(import_) || 0) * 100);
    const e = Math.floor(cts / 100), c = cts % 100;
    let t = '';
    if (e || !c) t = nombre(e) + (e === 1 ? ' euro' : ' euros');
    if (c) t += (t ? ' amb ' : '') + nombre(c) + (c === 1 ? ' cèntim' : ' cèntims');
    return t;
  }

  // ---------------------------------------------------------------- dates
  const MESOS = ['gener', 'febrer', 'març', 'abril', 'maig', 'juny', 'juliol', 'agost', 'setembre', 'octubre', 'novembre', 'desembre'];
  const parts = (iso) => String(iso || '').slice(0, 10).split('-').map(Number);
  function dataCurta(iso) {
    const [a, m, d] = parts(iso);
    return a ? String(d).padStart(2, '0') + '/' + String(m).padStart(2, '0') + '/' + a : '';
  }
  function dataLlarga(iso) {
    const [a, m, d] = parts(iso);
    if (!a) return '';
    const mes = MESOS[m - 1];
    return d + (/^[aeiouà]/.test(mes) ? ' d\'' : ' de ') + mes + ' de ' + a;
  }

  // ---------------------------------------------------------------- impressió
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function copia(rebut, centre, etiqueta) {
    const c = el('section', 'rb');
    const cap = el('div', 'rb__cap');
    const logo = el('img', 'rb__logo'); logo.src = '/gestio-rebuts/img/logo-joan-miro.png'; logo.alt = '';
    const nom = el('div', 'rb__centre');
    nom.append(el('b', null, centre.centre || 'INS JOAN MIRÓ'), el('span', null, centre.poblacio || ''));
    const num = el('div', 'rb__num');
    // Versió 6: el tipus del rebut (els rebuts antics sense tipus: pel signe del total)
    const devolucio = rebut.tipus ? rebut.tipus === 'devolució' : rebut.total < 0;
    num.append(el('span', 'rb__tit', devolucio ? 'Rebut de devolució' : 'Rebut'), el('b', null, 'Núm. ' + rebut.num), el('span', null, 'Data: ' + dataCurta(rebut.data)));
    cap.append(logo, nom, num);

    const text = el('p', 'rb__text');
    text.append(devolucio ? 'Hem retornat a ' : 'Hem rebut de ', el('b', null, rebut.alumne));
    if (rebut.nivell) text.append(' (' + rebut.nivell + ')');
    text.append(' la quantitat de ', el('b', null, enLletres(rebut.total)), ' (' + euros(Math.abs(rebut.total)) + '), en concepte de' + (devolucio ? ' devolució de:' : ':'));
    if (devolucio && rebut.rebut_original) text.append(el('br'), 'Devolució corresponent al rebut núm. ', el('b', null, String(rebut.rebut_original)), '.');

    const t = el('table', 'rb__t');
    const th = el('thead'); const trh = el('tr');
    ['Concepte', 'Descripció', 'Import'].forEach((x, i) => trh.append(el('th', i === 2 ? 'n' : null, x)));
    th.append(trh);
    const tb = el('tbody');
    rebut.linies.forEach((l) => {
      const tr = el('tr');
      // En un rebut de devolució, els imports es mostren en positiu (el que es retorna)
      tr.append(el('td', null, l.concepte), el('td', null, l.descripcio || ''), el('td', 'n', euros(devolucio ? -l.import : l.import)));
      tb.append(tr);
    });
    const tf = el('tfoot'); const trf = el('tr');
    const tdt = el('td', null, devolucio ? 'Total retornat' : 'Total'); tdt.colSpan = 2;
    trf.append(tdt, el('td', 'n', euros(devolucio ? -rebut.total : rebut.total))); tf.append(trf);
    t.append(th, tb, tf);

    const peu = el('div', 'rb__peu');
    const esq = el('div');
    const fp = el('p'); fp.append('Forma de pagament: ', el('b', null, rebut.mitja)); esq.append(fp);
    esq.append(el('p', null, (centre.poblacio ? centre.poblacio + ', ' : '') + dataLlarga(rebut.data)));
    const signa = el('div', 'rb__signa', 'Segell i signatura del centre');
    peu.append(esq, signa);

    c.append(cap, el('p', 'rb__copia', etiqueta), text, t, peu);
    if (rebut.estat === 'anul·lat') {
      c.classList.add('rb--anulat');
      c.append(el('p', 'rb__anulat', 'REBUT ANUL·LAT' + (rebut.motiu ? ' — Motiu: ' + rebut.motiu : '')));
    }
    return c;
  }

  /** Omple la zona d'impressió amb les dues còpies del rebut i obre el diàleg d'impressió. */
  function imprimeix(rebut, centre) {
    const z = document.getElementById('impressio');
    z.innerHTML = '';
    const pagina = el('div', 'rb-pagina');
    pagina.append(copia(rebut, centre, 'Còpia per a la família'), el('div', 'rb__tall', 'Retalla per aquí'),
      copia(rebut, centre, 'Còpia per al centre'));
    z.append(pagina);
    const titol = document.title;
    document.title = 'Rebut ' + rebut.num; // nom del fitxer si es desa com a PDF
    const img = z.querySelector('img');
    const vinga = () => { window.print(); document.title = titol; };
    if (img && !img.complete) { img.onload = img.onerror = vinga; } else vinga();
  }

  window.Rebut = { euros, enLletres, dataCurta, dataLlarga, imprimeix };
})();

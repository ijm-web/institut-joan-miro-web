/* PAS 181 · Pàgina pública Projectes › Revista MésJoanmi. Dades: GESTIO › Revista (text de presentació i enllaços als números en
   PDF), per /api/gestio-publics?quin=revista. El text admet paràgrafs (línia en blanc), **negreta** i [enllaços](https://…). */
(function () {
  'use strict';
  var arrel = document.getElementById('revista'); if (!arrel) return;
  var $ = function (id) { return document.getElementById(id); };
  var T = {}; try { T = JSON.parse($('rvText').textContent); } catch (e) { /* res */ }
  var lang = arrel.dataset.lang || 'ca', loc = { ca: 'ca-ES', es: 'es-ES', en: 'en-GB' }[lang] || 'ca-ES';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  // Text → HTML segur: s'escapa tot i només es converteixen **negreta**, [text](https://…) i els salts de línia
  var enLinia = function (t) {
    return esc(t).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, function (m, x, u) { return '<a href="' + u + '" target="_blank" rel="noopener">' + x + '</a>'; });
  };
  var paragrafs = function (t) { return String(t || '').split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(Boolean).map(function (p) { return '<p>' + enLinia(p).replace(/\n/g, '<br>') + '</p>'; }).join(''); };
  var data = function (iso) { if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return ''; var d = new Date(iso + 'T12:00:00');
    try { return d.toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return iso; } };
  var ICONA = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg>';

  fetch('/api/gestio-publics?quin=revista').then(function (r) { return r.json(); }).then(function (d) {
    if (!d || !d.ok) throw new Error();
    $('rvPresentacio').innerHTML = paragrafs(d.text);
    var ll = d.enllacos || [];
    if (!ll.length) { $('rvEstat').textContent = T.buit || ''; return; }
    $('rvEstat').hidden = true; $('rvNumeros').hidden = false;
    $('rvLlista').innerHTML = ll.map(function (e, i) {
      var dt = data(e.data_publicacio);
      return '<li class="rv-num' + (i === 0 ? ' rv-num--darrer' : '') + '"><a class="rv-num__a" href="' + esc(e.url) + '" target="_blank" rel="noopener" title="' + esc(T.obre || '') + ' (' + esc(T.nova || '') + ')">' +
        '<span class="rv-num__ico">' + ICONA + '<span class="rv-num__pdf">PDF</span></span>' +
        '<span class="rv-num__cos">' + (dt ? '<span class="rv-num__data">' + esc(dt) + '</span>' : '') + '<span class="rv-num__tit">' + esc(e.titol) + '</span>' +
        (e.descripcio ? '<span class="rv-num__desc">' + esc(e.descripcio) + '</span>' : '') +
        '<span class="rv-num__obre">' + esc(T.obre || '') + ' <span aria-hidden="true">↗</span></span></span></a></li>';
    }).join('');
  }).catch(function () { $('rvEstat').textContent = T.error || ''; });
})();

// PAS 202 · Currículum 2 › fase 3: si les hores d'una associació matèria-agrupament (EC1) ja no són les de la matèria (fase 1),
// avís i botó «Iguala-les a la matèria». Dades INVENTADES.
'use strict';
const { obre, ok, prova, resum, servidor } = require('./entorn.cjs');
function srv() {
  const s = servidor(), C = s.cursos[s.actual].C2;
  C.agrupaments.push({ id: 'ACO', nivell: 'ESO-BAT', tipus: 'diversitat', nom: 'X', clau: '', grups: [], itineraris: [] });
  C.materies.push({ id: 'MXA', nivell: 'ESO-BAT', materia: 'Acollida', tipus: 'diversitat', hores_a: 14, hores_b: 0, clau: '', especialitat_propia: 'Orientació', origen: '', observacions: '' });
  C.ec1.push({ id: 'EXA', ec0: 'MXA', agr: 'ACO', part: 'A', hores: 18 });
  [3, 4, 5, 6, 7, 8].forEach((n) => { C.fases[n] = 'oberta'; });
  return s;
}
(async () => {
  await prova('1 · Avís i «Iguala-les a la matèria» (Acollida: 18 h a l’EC1, 14 h a la matèria)', async () => {
    const x = await obre({ modul: 'curriculum2', srv: srv() }); const p = x.page;
    await p.waitForSelector('[data-c2="fase"][data-n="3"]'); await p.click('[data-c2="fase"][data-n="3"]'); await p.waitForSelector('.gs-c2__desf');
    const t = await p.textContent('.gs-c2__desf');
    ok(/Acollida · ESO-BAT · X: 18 h → 14 h/.test(t), 'l’avís diu quina associació i quines hores (' + t.slice(0, 160) + ')');
    await p.click('[data-c2="ec1-iguala"]'); await p.waitForTimeout(200);
    ok(!(await p.locator('.gs-c2__desf').count()), 'igualades: l’avís desapareix');
    await p.click('[data-c2="desa-ec1"]'); await p.waitForTimeout(300);
    const d = x.srv.crides.filter((c) => c.accio === 'c2_ec1_desa').pop();
    const e = d && (d.cos.ec1 || []).filter((y) => y.id === 'EXA' || y.ec0 === 'MXA')[0];
    ok(e && Number(e.hores) === 14, 'es desa l’EC1 amb 14 h');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  resum();
})();

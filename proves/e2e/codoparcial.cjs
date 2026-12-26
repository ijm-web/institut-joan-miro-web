// PAS 205 · CODOCÈNCIA PARCIAL: Currículum 2 › fase 4 (quantes hores fa el 2n docent), Planificador 2 (la ② va dins de la
// targeta de la ①) i l'exportació per al motor («suport»). Dades INVENTADES.
'use strict';
const fs = require('fs');
const { obre, ok, prova, resum, servidor } = require('./entorn.cjs');
const BTN = (p, t) => p.locator('#gsModalBtns button', { hasText: t });
function srv(parcial, oberta) {
  const s = servidor(), C = s.cursos[s.actual].C2;
  const cat = C.materies.filter((m) => m.nivell === '1r ESO' && m.materia === 'Català')[0], gA = C.agrupaments.filter((a) => a.nivell === '1r ESO' && a.tipus === 'grup_classe' && a.nom === 'A')[0];
  const e1 = C.ec1.filter((x) => x.ec0 === cat.id && x.agr === gA.id)[0];
  const altre = C.ec4.filter((x) => x.prof && !C.ec4.some((y) => y.ec3 === e1.id + '|' && y.prof === x.prof))[0].prof;
  C.codo.push(e1.id);
  if (parcial) { C.codo_h = {}; C.codo_h[e1.id] = 1; }
  C.ec3.push({ ec2: e1.id + '~2', sub: '', hores: parcial ? 1 : 3, especialitat: 'Català', separat: false, observacions: '', nou: false });
  C.ec4.push({ ec3: e1.id + '~2|', prof: altre, observacions: '' });
  if (oberta) [4, 5, 6, 7, 8].forEach((n) => { C.fases[n] = 'oberta'; });
  return { s, e1, altre };
}
(async () => {
  await prova('1 · Fase 4: el desplegable ② tria quantes hores fa el 2n docent', async () => {
    const { s, e1 } = srv(false, true);
    const x = await obre({ modul: 'curriculum2', srv: s }); const p = x.page;
    await p.waitForSelector('[data-c2="fase"][data-n="4"]'); await p.click('[data-c2="fase"][data-n="4"]'); await p.waitForSelector('select[data-c2f="codoh"][data-id="' + e1.id + '"]');
    ok(await p.inputValue('select[data-c2f="codoh"][data-id="' + e1.id + '"]') === '0', 'per defecte, totes les hores');
    await p.selectOption('select[data-c2f="codoh"][data-id="' + e1.id + '"]', '1'); await p.waitForTimeout(150);
    ok(/1 h/.test(await p.textContent('[data-c2e2="' + e1.id + '~2"]')) && /3 h/.test(await p.textContent('[data-c2e2="' + e1.id + '"]')), 'la ② passa a 1 h i la ① continua amb 3 h');
    await p.click('[data-c2="desa-codo"]'); await p.waitForTimeout(300);
    const d = x.srv.crides.filter((c) => c.accio === 'c2_codo_desa').pop();
    ok(d && d.cos.codo.indexOf(e1.id) >= 0 && Number(d.cos.codo_h[e1.id]) === 1, 'es desa la codocència amb 1 h (codo_h)');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  await prova('2 · Planificador 2: la ② parcial va dins de la targeta de la ① i s’exporta com a suport', async () => {
    const { s, e1, altre } = srv(true, false);
    const x = await obre({ srv: s, amplada: 1700, alcada: 1000 }); const p = x.page; await p.waitForSelector('[data-h2="buida"]');
    await p.click('[data-h2="buida"]'); await p.waitForTimeout(300); await p.click('[data-h2="desa"]'); await p.waitForTimeout(300);   // totes les S0 al Taulell, i es desa
    const sel = '[data-h2t="b:' + e1.id + '|"]';
    ok(await p.locator('[data-h2t="b:' + e1.id + '~2|"]').count() === 0, 'la ② parcial no és cap targeta');
    const t = (await p.locator(sel + ' .gs-h2__suport').count()) ? await p.textContent(sel + ' .gs-h2__suport') : '';
    ok(/② .+ · 1 de 3 h/.test(t), 'la targeta de la ① diu «② docent · 1 de 3 h» (' + t + ')');
    const [dl] = await Promise.all([p.waitForEvent('download'), (async () => { await p.click('[data-h2="exporta"]'); await p.waitForTimeout(150); if (await p.isVisible('[data-h2exp]')) { await BTN(p, /^Exporta$/).click(); await p.waitForTimeout(200); } if (await p.isVisible('#gsModal')) await BTN(p, 'Exporta igualment').click(); })()]);
    const J = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    const q = J.s0.map((z) => z.sessions || []).flat().filter((z) => z.ec3 === e1.id + '|')[0];
    ok(q && q.suport && q.suport.length === 1 && q.suport[0].docent === altre && q.suport[0].hores === 1, 'a l’exportació, la sessió de la ① porta «suport» (2n docent, 1 h)');
    ok(J.docents[altre], 'el 2n docent és a la llista de docents de l’exportació');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  resum();
})();

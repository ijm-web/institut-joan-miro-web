// Proves e2e dels cursos escolars dels mòduls de planificació (PAS 165): selector «Curs», Sistema › Cursos (traspàs) i
// cursos arxivats (només lectura). Ús: vegeu README.md
'use strict';
const { obre, ok, prova, resum } = require('./entorn.cjs');
const BTN = (p, t) => p.locator('#gsModalBtns button', { hasText: t });
const taula = (p) => p.waitForSelector('[data-h2="buida"]');
const ultima = (x, a) => x.srv.crides.filter((c) => c.accio === a).pop();

(async () => {
  let srv = null;
  await prova('1 · Selector «Curs» i curs a cada petició', async () => {
    const x = await obre(); const p = x.page; srv = x.srv; await taula(p);
    ok((await p.textContent('#gsCursPla option:checked')).trim() === '2026-2027 · actual', 'el selector mostra 2026-2027 · actual');
    ok(ultima(x, 'h2_dades').cos.curs_pla === '2026-2027', 'h2_dades porta curs_pla 2026-2027');
    await p.click('[data-h2="buida"]'); await p.click('[data-h2="desa"]'); await p.waitForTimeout(150);
    ok(ultima(x, 'h2_desa').cos.curs_pla === '2026-2027' && Object.keys(srv.cursos['2026-2027'].conf.h2).length > 0, 'el Taulell es desa al curs 2026-2027');
    await p.click('[data-h2="tab"][data-t="professorat"]'); await p.locator('[data-h2="tab"][data-t="professorat"]').waitFor();
    srv.cursos['2026-2027'].conf.h2_prof = { P01: { fixes: [], prohibides: ['dilluns F1'], no_preferents: [] } };
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });

  await prova('2 · Sistema › Cursos: prepara el curs següent (traspàs)', async () => {
    const x = await obre({ modul: 'sistema', srv }); const p = x.page;
    await p.click('[data-accio="vista-cursos"]'); await p.waitForSelector('.gs-cursos');
    ok(await p.locator('.gs-cursos tbody tr').count() === 1 && /Actual/.test(await p.textContent('.gs-cursos tbody tr')), 'un sol curs, 2026-2027, actual (heretat)');
    await p.click('[data-cursos="prepara"]'); await BTN(p, 'Prepara').click(); await p.waitForTimeout(300);
    const files = await p.locator('.gs-cursos tbody tr').allTextContents();
    ok(files.length === 2 && /2027-2028/.test(files[0]) && /En preparació/.test(files[0]) && /Traspàs de 2026-2027/.test(files[0]), 'hi ha 2027-2028, en preparació, traspàs de 2026-2027');
    const K = srv.cursos['2027-2028'];
    ok(K && Object.keys(K.conf.h2).length > 0 && !K.conf.h2_prof && K.C2.ec4.length === 0 && K.C2.ec1.length === srv.cursos['2026-2027'].C2.ec1.length, 'traspàs: Taulell i disseny conservats; EC4 i graelles del professorat, de zero');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });

  await prova('3 · Els mòduls treballen al curs triat', async () => {
    const x = await obre({ srv }); const p = x.page; await taula(p);
    ok((await p.textContent('#gsCursPla option:checked')).trim() === '2027-2028 · en preparació', 'per defecte, el curs en preparació');
    ok(ultima(x, 'h2_dades').cos.curs_pla === '2027-2028', 'h2_dades del 2027-2028');
    ok(/0 al repositori/.test(await p.textContent('.gs-c2__kpis')), 'el Taulell copiat (cap targeta al repositori)');
    await p.click('[data-h2="undo"]').catch(() => {}); await p.click('[data-h2="al-repo"] >> nth=0').catch(() => {});
    await p.locator('#gsH2Taulell article[data-h2t]').first().dragTo(p.locator('#gsC2Repo')); await p.waitForTimeout(100);
    await p.click('[data-h2="desa"]'); await p.waitForTimeout(200); if (await p.isVisible('#gsModal')) await BTN(p, 'Desa igualment').click();
    const n26 = JSON.stringify(srv.cursos['2026-2027'].conf.h2), n27 = JSON.stringify(srv.cursos['2027-2028'].conf.h2);
    ok(n26 !== n27, 'el canvi es desa al 2027-2028 i el 2026-2027 no es toca');
    await p.selectOption('#gsCursPla', '2026-2027'); await taula(p); await p.waitForTimeout(200);
    ok(ultima(x, 'h2_dades').cos.curs_pla === '2026-2027' && /0 al repositori/.test(await p.textContent('.gs-c2__kpis')), 'amb el selector, es torna al 2026-2027 (com era)');
    // amb canvis sense desar, canviar de curs avisa
    await p.click('[data-h2="al-repo"] >> nth=0').catch(() => {}); await p.locator('#gsH2Taulell article[data-h2t]').first().dragTo(p.locator('#gsC2Repo')); await p.waitForTimeout(100);
    await p.selectOption('#gsCursPla', '2027-2028'); await p.waitForTimeout(150);
    ok(await p.isVisible('#gsModal') && /Canvis sense desar/.test(await p.textContent('#gsModalTitol')), 'amb canvis sense desar, avisa');
    await BTN(p, 'Continua editant').click(); ok(await p.inputValue('#gsCursPla') === '2026-2027', 'Continua editant: es queda al mateix curs');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });

  await prova('4 · Tancament de curs: el curs anterior queda arxivat (només lectura)', async () => {
    srv.tancaCurs();
    const x = await obre({ srv }); const p = x.page; await taula(p);
    ok((await p.textContent('#gsCursPla option:checked')).trim() === '2027-2028 · actual', 'el 2027-2028 ja és l’actual');
    await p.selectOption('#gsCursPla', '2026-2027'); await taula(p); await p.waitForTimeout(200);
    ok(/només lectura/.test(await p.textContent('#gsNivell')), 'el 2026-2027 surt com a arxivat (només lectura)');
    const abans = JSON.stringify(srv.cursos['2026-2027'].conf.h2);
    await p.locator('#gsH2Taulell article[data-h2t]').first().dragTo(p.locator('#gsC2Repo')); await p.waitForTimeout(100);
    await p.click('[data-h2="desa"]'); await p.waitForTimeout(200); if (await p.isVisible('#gsModal')) await BTN(p, 'Desa igualment').click(); await p.waitForTimeout(200);
    ok(ultima(x, 'h2_desa') && JSON.stringify(srv.cursos['2026-2027'].conf.h2) === abans, 'no es desa res al curs arxivat');
    ok(/arxivat/.test(await p.textContent('body')), 'avís: el curs és arxivat');
    await x.tanca();
  });
  resum();
})();

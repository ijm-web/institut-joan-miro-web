// PAS 203b · Currículum 2 › fase 5: dividir una EC3 en tantes parts (subtargetes S1…Sn) com hores té, amb «+ Afegeix una part»,
// i tornar a canviar les parts d'una EC3 ja dividida. Dades INVENTADES.
'use strict';
const { obre, ok, prova, resum, servidor } = require('./entorn.cjs');
function srv() {
  const s = servidor(), C = s.cursos[s.actual].C2;
  C.agrupaments.push({ id: 'AIX', nivell: 'ESO-BAT', tipus: 'diversitat', nom: 'AIndividual', clau: '', grups: [], itineraris: [] });
  C.materies.push({ id: 'MAI', nivell: 'ESO-BAT', materia: 'Atenció prova', tipus: 'diversitat', hores_a: 4, hores_b: 0, clau: '', especialitat_propia: 'Orientació', origen: '', observacions: '' });
  C.ec1.push({ id: 'EAI', ec0: 'MAI', agr: 'AIX', part: 'A', hores: 4 });
  if (C.ec2) C.ec2.push({ id: 'EAI', ec1: 'EAI', k: 1, codo: false, hores: 4 });
  C.ec3.push({ ec2: 'EAI', sub: 'S1', hores: 2, especialitat: 'Orientació', separat: true, observacions: '', nou: false }, { ec2: 'EAI', sub: 'S2', hores: 2, especialitat: 'Orientació', separat: true, observacions: '', nou: false });
  [5, 6, 7, 8].forEach((n) => { C.fases[n] = 'oberta'; });
  return s;
}
const BTN = (p, t) => p.locator('#gsModalBtns button', { hasText: t });
(async () => {
  await prova('1 · Una EC3 ja dividida en 2 parts passa a 4 (una per hora)', async () => {
    const x = await obre({ modul: 'curriculum2', srv: srv() }); const p = x.page;
    await p.waitForSelector('[data-c2="fase"][data-n="5"]'); await p.click('[data-c2="fase"][data-n="5"]'); await p.waitForSelector('.gs-c2__card');
    await p.locator('.gs-c2__card:has-text("Atenció prova")').first().locator('[data-c2="tis"]').click(); await p.waitForSelector('input[name="c2Tis"][value="parts"]');
    await p.check('input[name="c2Tis"][value="parts"]'); await BTN(p, 'Continua').click(); await p.waitForSelector('#c2DivMes');
    ok(await p.locator('.c2DivH').count() === 2 && await p.textContent('#c2DivN') === '2 parts', 'surten les 2 parts que té');
    await p.click('#c2DivMes'); await p.click('#c2DivMes'); await p.waitForTimeout(100);
    const h = await p.$$eval('.c2DivH', (ll) => ll.map((i) => i.value));
    ok(h.length === 4 && h.join() === '1,1,1,1', '+ Afegeix una part (×2): 4 parts d’1 h (' + h.join() + ')');
    ok(await p.isDisabled('#c2DivMes'), 'amb 4 parts (4 h), el botó ja no deixa afegir-ne més');
    await p.click('.c2DivX[data-i="3"]'); await p.waitForTimeout(100);
    ok((await p.$$eval('.c2DivH', (ll) => ll.map((i) => i.value))).join() === '2,1,1', '× treu una part: les hores passen a la primera');
    await p.click('#c2DivMes'); await p.waitForTimeout(100);
    await BTN(p, 'Desa les parts').click(); await p.waitForTimeout(300);
    await p.click('[data-c2="desa-ec3"]'); await p.waitForTimeout(300);
    const d = x.srv.crides.filter((c) => c.accio === 'c2_ec3_desa').pop(), P = d && (d.cos.ec3 || []).filter((y) => y.ec2 === 'EAI');
    ok(P && P.length === 4 && P.map((y) => y.sub).join() === 'S1,S2,S3,S4' && P.reduce((t, y) => t + y.hores, 0) === 4, 'es desen S1…S4, que sumen 4 h');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  await prova('2 · Dividir per primer cop una EC3 de 3 h en 3 parts', async () => {
    const s = srv(), C = s.cursos[s.actual].C2;
    C.materies.push({ id: 'MAC', nivell: 'ESO-BAT', materia: 'Acollida prova', tipus: 'diversitat', hores_a: 3, hores_b: 0, clau: '', especialitat_propia: 'Orientació', origen: '', observacions: '' });
    C.agrupaments.push({ id: 'ACX', nivell: 'ESO-BAT', tipus: 'diversitat', nom: 'AAcollida', clau: '', grups: [], itineraris: [] });
    C.ec1.push({ id: 'EAC', ec0: 'MAC', agr: 'ACX', part: 'A', hores: 3 }); if (C.ec2) C.ec2.push({ id: 'EAC', ec1: 'EAC', k: 1, codo: false, hores: 3 });
    C.ec3.push({ ec2: 'EAC', sub: '', hores: 3, especialitat: 'Orientació', separat: true, observacions: '', nou: false });
    const x = await obre({ modul: 'curriculum2', srv: s }); const p = x.page;
    await p.waitForSelector('[data-c2="fase"][data-n="5"]'); await p.click('[data-c2="fase"][data-n="5"]'); await p.waitForSelector('.gs-c2__card');
    await p.locator('.gs-c2__card:has-text("Acollida prova")').first().locator('[data-c2="tis"]').click(); await p.waitForSelector('input[name="c2Tis"][value="divideix"]');
    await p.check('input[name="c2Tis"][value="divideix"]'); await BTN(p, 'Continua').click(); await p.waitForSelector('#c2DivMes');
    await p.click('#c2DivMes'); await p.waitForTimeout(100);
    ok((await p.$$eval('.c2DivH', (ll) => ll.map((i) => i.value))).join() === '1,1,1' && await p.isDisabled('#c2DivMes'), '2 parts (2 + 1) + una de nova = 3 parts d’1 h, i no se’n poden fer més');
    await BTN(p, 'Divideix').click(); await p.waitForTimeout(200); await p.click('[data-c2="desa-ec3"]'); await p.waitForTimeout(300);
    const d = x.srv.crides.filter((c) => c.accio === 'c2_ec3_desa').pop(), P = d && (d.cos.ec3 || []).filter((y) => y.ec2 === 'EAC');
    ok(P && P.length === 3 && P.map((y) => y.sub).join() === 'S1,S2,S3', 'es desen S1, S2 i S3');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  resum();
})();

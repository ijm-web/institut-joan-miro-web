// PAS 203 · Currículum 2 › fase 3: les hores de cada associació matèria-agrupament (EC1) surten SEMPRE de la fase 1 i no
// s'editen: part A = hores A; part B en un subgrup d'hores B = hores B repartides entre els subgrups del grup-classe.
// Dades INVENTADES.
'use strict';
const { obre, ok, prova, resum, servidor } = require('./entorn.cjs');
function srv() {
  const s = servidor(), C = s.cursos[s.actual].C2;
  C.agrupaments.push({ id: 'ACO', nivell: 'ESO-BAT', tipus: 'diversitat', nom: 'X', clau: '', grups: [], itineraris: [] },
    { id: 'XG1', nivell: '1r ESO', tipus: 'hores_b', nom: '1r ESO Z_G1', clau: '', grups: ['Z'], itineraris: [] },
    { id: 'XG2', nivell: '1r ESO', tipus: 'hores_b', nom: '1r ESO Z_G2', clau: '', grups: ['Z'], itineraris: [] },
    { id: 'XGZ', nivell: '1r ESO', tipus: 'grup_classe', nom: 'Z', clau: '', grups: [], itineraris: [] });
  C.materies.push({ id: 'MXA', nivell: 'ESO-BAT', materia: 'Acollida', tipus: 'diversitat', hores_a: 14, hores_b: 0, clau: '', especialitat_propia: 'Orientació', origen: '', observacions: '' },
    { id: 'MXN', nivell: '1r ESO', materia: 'Anglès prova', tipus: 'comuna', hores_a: 2, hores_b: 2, clau: '', especialitat_propia: 'Anglès', origen: '', observacions: '' });
  C.ec3.push({ ec2: 'EN1', sub: 'S1', hores: 1, especialitat: 'Anglès', separat: true, observacions: '', nou: false }, { ec2: 'EN1', sub: 'S2', hores: 1, especialitat: 'Anglès', separat: true, observacions: '', nou: false });
  C.ec1.push({ id: 'EXA', ec0: 'MXA', agr: 'ACO', part: 'A', hores: 18 }, { id: 'EN0', ec0: 'MXN', agr: 'XGZ', part: 'A', hores: 2 },
    { id: 'EN1', ec0: 'MXN', agr: 'XG1', part: 'B', hores: 1 }, { id: 'EN2', ec0: 'MXN', agr: 'XG2', part: 'B', hores: 1 });
  ['EXA', 'EN0', 'EN1', 'EN2'].forEach((id) => { const e = C.ec1.filter((y) => y.id === id)[0]; if (C.ec2) C.ec2.push({ id: id, ec1: id, k: 1, codo: false, hores: e.hores }); });
  [3, 4, 5, 6, 7, 8].forEach((n) => { C.fases[n] = 'oberta'; });
  return s;
}
const fila = (p, agr, part) => p.$$eval('#gsModalText tr', (trs, q) => { const t = trs.filter((r) => r.querySelector('.c2E1Sel[data-agr="' + q[0] + '"][data-part="' + q[1] + '"]'))[0]; return t ? t.lastElementChild.textContent.trim() : '?'; }, [agr, part]);
(async () => {
  await prova('1 · Les hores de la fase 3 surten de la fase 1 (sense caselles ni avís)', async () => {
    const x = await obre({ modul: 'curriculum2', srv: srv() }); const p = x.page;
    await p.waitForSelector('[data-c2="fase"][data-n="3"]'); await p.click('[data-c2="fase"][data-n="3"]'); await p.waitForSelector('[data-c2e1="MXN"]');
    ok(!(await p.locator('.gs-c2__desf, [data-c2="ec1-iguala"]').count()), 'ja no hi ha l’avís ni el botó «Iguala-les a la matèria»');
    await p.click('[data-c2e1="MXN"]'); await p.waitForSelector('#gsModalText .c2E1Sel');
    ok(!(await p.locator('#gsModalText .c2E1H').count()), 'les hores no s’editen (sense caselles)');
    ok(await fila(p, 'XGZ', 'A') === '2 h' && await fila(p, 'XG1', 'B') === '1 h' && await fila(p, 'XG2', 'B') === '1 h', 'Anglès 2 h A + 2 h B: grup-classe 2 h; Z_G1 1 h i Z_G2 1 h (les B repartides)');
    await p.click('#gsModalBtns button:has-text("Cancel")'); await p.waitForTimeout(150);
    await p.click('[data-c2e1="MXA"]'); await p.waitForSelector('#gsModalText .c2E1Sel');
    ok(await fila(p, 'ACO', 'A') === '14 h', 'Acollida: 14 h (les de la fase 1), no les 18 h desades');
    await p.click('#gsModalBtns button:has-text("D’acord")'); await p.waitForTimeout(200);
    await p.click('[data-c2="desa-ec1"]'); await p.waitForTimeout(300);
    const d = x.srv.crides.filter((c) => c.accio === 'c2_ec1_desa').pop(), e = d && (d.cos.ec1 || []).filter((y) => y.ec0 === 'MXA')[0];
    ok(e && Number(e.hores) === 14, 'es desa l’EC1 d’Acollida amb 14 h');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  await prova('2 · Fase 5: avís si unes parts (✂) no sumen les hores de la fase 1', async () => {
    const s = srv(), C = s.cursos[s.actual].C2; C.fases[3] = 'tancada'; C.fases[4] = 'tancada';
    const x = await obre({ modul: 'curriculum2', srv: s }); const p = x.page;
    await p.waitForSelector('[data-c2="fase"][data-n="5"]'); await p.click('[data-c2="fase"][data-n="5"]'); await p.waitForSelector('.gs-c2__noq');
    const t = await p.textContent('.gs-c2__noq');
    ok(/Anglès prova · 1r ESO Z_G1: parts 2 h, fase 1 1 h/.test(t), 'Anglès Z_G1 dividit en 1 h + 1 h quan la fase 1 en dona 1 (' + t.slice(0, 140) + ')');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  await prova('3 · Fase 3: matèries per ordre alfabètic (PAS 204)', async () => {
    const x = await obre({ modul: 'curriculum2', srv: srv() }); const p = x.page;
    await p.waitForSelector('[data-c2="fase"][data-n="3"]'); await p.click('[data-c2="fase"][data-n="3"]'); await p.waitForSelector('[data-c2e1]');
    const per = await p.$$eval('.gs-c2__ag', (ss) => ss.map((sec) => [...sec.querySelectorAll('tbody th[scope="row"]')].map((t) => t.textContent.trim())));
    const ord = per.every((ll) => ll.join('|') === ll.slice().sort((a, b) => a.localeCompare(b, 'ca', { sensitivity: 'base', numeric: true })).join('|'));
    ok(per.length > 1 && ord, 'cada nivell, per ordre alfabètic (' + per.map((ll) => ll.length).join(', ') + ' matèries)');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  await prova('4 · Fase 4 per ordre alfabètic i fase 8 amb Batxillerat (PAS 206)', async () => {
    const x = await obre({ modul: 'curriculum2', srv: srv() }); const p = x.page;
    await p.waitForSelector('[data-c2="fase"][data-n="4"]'); await p.click('[data-c2="fase"][data-n="4"]'); await p.waitForTimeout(400);
    const per = await p.$$eval('#gsTaula tbody', (tb) => tb.map((t) => [...t.querySelectorAll('tr > th[scope="row"], tr > td:first-child b, tr > th:first-child')].map((e) => e.textContent.trim()).filter(Boolean)));
    const ord = per.filter((ll) => ll.length > 1).every((ll) => ll.join('|') === ll.slice().sort((a, b) => a.localeCompare(b, 'ca', { sensitivity: 'base', numeric: true })).join('|'));
    ok(per.some((ll) => ll.length > 1) && ord, 'fase 4: cada nivell per ordre alfabètic (' + per.map((ll) => ll.length).join(', ') + ')');
    await p.click('[data-c2="fase"][data-n="8"]'); await p.waitForSelector('[data-c2="g7-niv"]');
    ok(!(await p.isDisabled('[data-c2="g7-niv"][data-n="1r BAT"]')) && !(await p.isDisabled('[data-c2="g7-niv"][data-n="2n BAT"]')), 'fase 8: 1r i 2n BAT es poden triar');
    await p.click('[data-c2="g7-niv"][data-n="1r BAT"]'); await p.waitForTimeout(300);
    ok(await p.locator('[data-c2="g7-niv"][data-n="1r BAT"].is-on').count() === 1, 'fase 8: 1r BAT seleccionat');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  resum();
})();

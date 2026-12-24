// PAS 190 · GRUP MIXT ENTRE NIVELLS (Currículum 2 i Planificador 2), amb dades INVENTADES: alumnat de 1r ESO A i de 2n ESO B
// que fa dues matèries pròpies junt (ESO-BAT, subgrup «GM 1A-2B» amb els grups-classe 1r ESO A i 2n ESO B).
'use strict';
const fs = require('fs'), path = require('path');
const { obre, ok, prova, resum, servidor, SORTIDA } = require('./entorn.cjs');
const BTN = (p, t) => p.locator('#gsModalBtns button', { hasText: t });
const foto = (p, nom) => { fs.mkdirSync(SORTIDA, { recursive: true }); return p.screenshot({ path: path.join(SORTIDA, nom + '.png'), fullPage: false }); };
function srvMixt() {
  const srv = servidor(), C = srv.cursos[srv.actual].C2;
  C.agrupaments.push({ id: 'GMX', nivell: 'ESO-BAT', tipus: 'diversitat', nom: 'GM 1A-2B', clau: '', grups: ['1r ESO A', '2n ESO B'], itineraris: [] });
  [['MX1', 'Socials (grup mixt)', 'Orientació', 'P09'], ['MX2', 'Tecnologia (grup mixt)', 'Tecnologia', 'P07']].forEach((q, i) => {
    C.materies.push({ id: q[0], nivell: 'ESO-BAT', materia: q[1], tipus: 'diversitat', hores_a: 2, hores_b: 0, clau: '', especialitat_propia: q[2], origen: '', observacions: '' });
    C.ec1.push({ id: 'EX' + i, ec0: q[0], agr: 'GMX', part: 'A', hores: 2 });
    C.ec3.push({ ec2: 'EX' + i, sub: '', hores: 2, especialitat: q[2], separat: false, observacions: '', nou: false });
    C.ec4.push({ ec3: 'EX' + i + '|', prof: q[3], observacions: '' }); });
  // PAS 194: hores comodí (Acollida: subgrup ESO-BAT sense grups-classe)
  C.agrupaments.push({ id: 'ACO', nivell: 'ESO-BAT', tipus: 'altres', nom: 'AAcollida', clau: '', grups: [], itineraris: [] });
  C.materies.push({ id: 'MX3', nivell: 'ESO-BAT', materia: 'Acollida', tipus: 'diversitat', hores_a: 3, hores_b: 0, clau: '', especialitat_propia: 'Orientació', origen: '', observacions: '' });
  C.ec1.push({ id: 'EXA', ec0: 'MX3', agr: 'ACO', part: 'A', hores: 3 }); C.ec3.push({ ec2: 'EXA', sub: '', hores: 3, especialitat: 'Orientació', separat: false, observacions: '', nou: false });
  C.ec4.push({ ec3: 'EXA|', prof: 'P10', observacions: '' });
  return srv;
}
const exporta = async (p, nivs) => {
  const [dl] = await Promise.all([p.waitForEvent('download'), (async () => { await p.click('[data-h2="exporta"]'); await p.waitForTimeout(150);
    if (await p.isVisible('[data-h2exp]')) { for (const n of ['1r ESO', '2n ESO']) { const c = p.locator('[data-h2exp="' + n + '"]'); if ((await c.isChecked()) !== nivs.includes(n)) await c.click(); } await BTN(p, /^Exporta$/).click(); await p.waitForTimeout(200); }
    if (await p.isVisible('#gsModal')) await BTN(p, 'Exporta igualment').click(); })()]);
  return JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
};

(async () => {
  await prova('1 · Currículum 2 · fase 2: un subgrup ESO-BAT amb grups-classe de diversos nivells', async () => {
    const x = await obre({ modul: 'curriculum2', srv: srvMixt() }); const p = x.page;
    await p.waitForSelector('[data-c2="fase"][data-n="2"]'); await p.click('[data-c2="fase"][data-n="2"]'); await p.waitForSelector('.gs-c2__carril');
    const sg = p.locator('.gs-c2__sg[data-c2a="GMX"]'); ok(await sg.count() === 1 && /1r ESO A/.test(await sg.textContent()) && /2n ESO B/.test(await sg.textContent()), 'el grup mixt surt al carril ESO-BAT amb els seus grups-classe');
    await sg.click(); await p.waitForSelector('[data-c2g]');
    const caixes = await p.$$eval('[data-c2g]', (L) => L.map((c) => [c.dataset.c2g, c.checked]));
    ok(caixes.some((c) => c[0] === '1r ESO A' && c[1]) && caixes.some((c) => c[0] === '2n ESO B' && c[1]) && caixes.some((c) => c[0] === '1r ESO D' && !c[1]), 'la finestra ofereix els grups-classe de tots els nivells (' + caixes.length + ')');
    ok(/grup mixt/.test(await p.textContent('#gsModalText')), 'i explica què és el grup mixt');
    await BTN(p, 'Tanca').click();
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  await prova('2 · Planificador 2: l’itinerari del grup mixt a 1r ESO (s’edita) i a 2n ESO (còpia)', async () => {
    const x = await obre({ srv: srvMixt() }); const p = x.page; await p.waitForSelector('[data-h2="buida"]');
    const it = p.locator('#gsH2Taulell .gs-h2__itin--mixt');
    ok(await it.count() === 1 && /GM 1A-2B/.test(await it.textContent()) && /amb 2n ESO B/.test(await it.textContent()), '1r ESO: itinerari automàtic «GM 1A-2B» (amb 2n ESO B)');
    ok(await it.locator('article.is-mixt:not(.is-mirall)').count() === 2 && await it.locator('article[draggable="false"]').count() === 2, 'les dues matèries del grup mixt, a dins i sense arrossegar');
    ok(await it.locator('[data-h2="treu-itin"]').count() === 0, 'l’itinerari no es pot eliminar');
    await p.click('[data-h2="fase"][data-n="4"]').catch(() => {}); await p.waitForTimeout(150);
    ok(/surt de la classe; feu un itinerari/.test(await p.textContent('#gsTaula')), 'avís: cal l’itinerari amb la resta de 1r ESO A');
    await foto(p, 'grupmixt-1r');
    await p.click('[data-h2="niv"][data-n="2n ESO"]'); await p.waitForTimeout(200);
    const it2 = p.locator('#gsH2Taulell .gs-h2__itin--mixt');
    ok(await it2.count() === 1 && await it2.locator('article.is-mirall').count() === 2 && /de 1r ESO/.test(await it2.textContent()), '2n ESO: el mateix itinerari, amb les targetes com a còpia («de 1r ESO»)');
    ok(await it2.locator('[data-h2="tisores"]').count() === 0, 'les còpies no tenen eines');
    await it2.locator('article.is-mirall').first().dblclick(); await p.waitForTimeout(150);
    ok(!(await p.isVisible('#gsModal')) && /s’edita a 1r ESO/.test(await p.textContent('body')), 'doble clic a una còpia: avís (no s’hi tria l’espai)');
    await foto(p, 'grupmixt-2n');
    await p.click('[data-h2="niv"][data-n="1r ESO"]'); await p.waitForTimeout(200);
    const J = await exporta(p, ['1r ESO', '2n ESO']);
    const mx = J.s0.filter((s) => s.mixt);
    ok(mx.length === 2 && mx.every((s) => s.id.indexOf('1r ESO|') === 0 && s.mixt.grups_classe.join() === '1r ESO A,2n ESO B' && s.mixt.itineraris.length === 2), 'exportació: cada matèria del grup mixt, una sola vegada (des de 1r ESO), amb els dos grups-classe');
    ok(J.itineraris.filter((i) => i.mixt).length === 2, 'i l’itinerari del grup mixt de cada nivell');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  // PAS 192 · Distribució matèries: les matèries ESO-BAT també (el grup mixt s'exporta amb la seva distribució)
  await prova('3 · Distribució matèries: nivell ESO-BAT', async () => {
    const x = await obre({ srv: srvMixt() }); const p = x.page; await p.waitForSelector('[data-h2="buida"]');
    await p.click('[data-h2="fase"][data-n="0"]'); await p.waitForSelector('[data-h2="matniv"]');
    ok((await p.$$eval('[data-h2="matniv"]', (o) => o.map((e) => e.textContent))).indexOf('ESO-BAT') >= 0 && await p.locator('select[data-h2f="matniv"]').count() === 0, 'botons de nivell (com a les altres fases), amb ESO-BAT');
    await p.click('[data-h2="matniv"][data-n="ESO-BAT"]'); await p.waitForTimeout(150);
    ok(await p.locator('[data-h2="matniv"][data-n="ESO-BAT"].is-on').count() === 1, 'ESO-BAT, marcat');
    const fila = p.locator('tr[data-fila]', { hasText: 'Socials (grup mixt)' });
    ok(await fila.count() === 1 && /GM 1A-2B/.test(await fila.textContent()) && /grup mixt/.test(await p.textContent('#gsTaula')), 'surten les matèries del grup mixt, amb l’explicació');
    await fila.locator('[data-d="2"]').click(); await p.click('[data-h2="desa-hor"]'); await p.waitForTimeout(200);
    await p.click('[data-h2="fase"][data-n="1"]'); await p.waitForTimeout(150);
    const J = await exporta(p, ['1r ESO', '2n ESO']), s0 = J.s0.filter((q) => q.mixt && /Socials/.test(q.sessions[0].materia))[0];
    ok(s0 && JSON.stringify(s0.sessions[0].permeses) === '["2"]', 'exportació: la Socials del grup mixt només permet «2» (' + (s0 ? JSON.stringify(s0.sessions[0].permeses) : '—') + ')');
    // PAS 194 · hores comodí: Acollida (subgrup ESO-BAT sense grups-classe) no surt al Taulell però s'exporta
    ok(J.comodins.length === 1 && J.comodins[0].materia === 'Acollida' && J.comodins[0].hores === 3 && J.comodins[0].docent === 'P10' && J.docents.P10, 'exportació: les hores comodí (Acollida, 3 h, amb el seu docent)');
    ok(!J.s0.some((q) => /Acollida/.test(q.sessions[0].materia)), 'i no surten com a S0 (no són al Taulell)');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  resum();
})();

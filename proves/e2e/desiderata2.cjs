// Proves e2e de la Desiderata 2 (PAS 170): sense «fases tancades». Les tres fases s'obren en qualsevol ordre, el repartiment
// no es tanca i el resum es pot fer (i la desiderata tancar) encara que el repartiment no sigui complet. Ús: vegeu README.md
'use strict';
const { obre, ok, prova, resum, SORTIDA } = require('./entorn.cjs');
const path = require('path');
const BTN = (p, t) => p.locator('#gsModalBtns button', { hasText: t });

(async () => {
  await prova('1 · Les tres fases, en qualsevol ordre; la desiderata es tanca sencera', async () => {
    const x = await obre({ modul: 'sistema' }); const srv = x.srv; await x.tanca();
    srv.cursos[srv.actual].d2 = { 'Música': { especialitat: 'Música', estat: { visible: true, obert: true }, assignacions: [], observacions: '' } };
    const y = await obre({ modul: 'desiderata2', srv }); const p = y.page;
    await p.waitForSelector('[data-d2f="esp"]'); await p.selectOption('[data-d2f="esp"]', 'Música'); await p.waitForTimeout(150);
    ok(await p.locator('button[data-d2="fase"]').count() === 3, 'les tres fases es poden obrir (sense haver revisat la fase 1)');
    await p.click('button[data-d2="fase"][data-n="2"]'); await p.waitForTimeout(150);
    ok(/Fase 2 · Repartiment/.test(await p.textContent('#gsTaula')), 'fase 2 oberta directament');
    ok(!(await p.locator('[data-d2="tanca2"], [data-d2="obre2"]').count()), 'no hi ha «Tanca el repartiment»');
    ok(await p.locator('[data-d2="desa"]').count() === 1, 'el repartiment es pot desar');
    await p.click('button[data-d2="fase"][data-n="3"]'); await p.waitForTimeout(150);
    ok(/Fase 3 · Resum/.test(await p.textContent('#gsTaula')) && await p.locator('[data-d2="pdf-res"]').count() === 1, 'el resum (i el seu PDF) amb el repartiment sense fer');
    await p.click('[data-d2="tanca3"]'); await p.waitForSelector('#gsModalText');
    ok(/sense docent/.test(await p.textContent('#gsModalText')), 'en tancar-la, avisa de les entitats sense docent');
    await BTN(p, 'Tanca').click(); await p.waitForTimeout(250);
    ok(srv.cursos[srv.actual].d2['Música'].estat.tancada3 === true, 'desiderata tancada (d2_fase tanca3)');
    ok(/Desiderata tancada/.test(await p.textContent('#gsEines')) && await p.locator('[data-d2="obre3"]').count() === 1, 'fase 3: «Desiderata tancada» i «Obre la desiderata»');
    await p.click('button[data-d2="fase"][data-n="2"]'); await p.waitForTimeout(150);
    ok(!(await p.locator('[data-d2="desa"]').count()), 'amb la desiderata tancada, el repartiment és de només consulta');
    await p.screenshot({ path: path.join(SORTIDA, 'desiderata2-fases.png') });
    ok(!y.errors.length, 'sense errors de JavaScript ' + y.errors.join(' | ')); await y.tanca();
  });
  await prova('2 · Currículum 2: fase 5 a tota la pantalla i fase 8 per a 2n d’ESO', async () => {
    for (const [w, h] of [[1366, 768], [2560, 1440]]) {
      const x = await obre({ modul: 'curriculum2', amplada: w, alcada: h }); const p = x.page;
      await p.waitForSelector('[data-c2="fase"][data-n="5"]'); await p.click('[data-c2="fase"][data-n="5"]'); await p.waitForSelector('.gs-c2__tauler--esp .gs-c2__col');
      const r = await p.evaluate(() => { const T = document.querySelector('.gs-c2__tauler--esp:not(.gs-c2__tauler--prof)'), c = T.querySelectorAll('.gs-c2__col'), u = c[c.length - 1].getBoundingClientRect();
        return { baix: u.bottom, dreta: T.getBoundingClientRect().right, ample: document.documentElement.clientWidth, alt: window.innerHeight }; });
      ok(r.alt - r.baix < 40 && r.alt - r.baix > -2 && r.ample - r.dreta < 60, w + '×' + h + ': les columnes arriben a baix (' + Math.round(r.alt - r.baix) + ' px) i a la dreta (' + Math.round(r.ample - r.dreta) + ' px)');
      if (w === 2560) {
        await p.click('[data-c2="fase"][data-n="8"]'); await p.waitForSelector('[data-c2="g7-niv"]');
        const b = p.locator('[data-c2="g7-niv"][data-n="2n ESO"]');
        ok(!(await b.isDisabled()), 'fase 8: el botó de 2n d’ESO ja no és desactivat');
        await b.click(); await p.waitForTimeout(200);
        ok(await p.locator('.gs-c7__g', { hasText: '2n ESO' }).count() > 0 && await p.locator('.gs-c7__fila').count() > 0, 'fase 8: es veuen els grups-classe i les targetes de 2n d’ESO');
        await p.screenshot({ path: path.join(SORTIDA, 'c2-fase8-2n.png') });
      }
      ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
    }
  });
  // PAS 188 · La fase 2 es parteix en 2 Agrupaments (abans ⚙ Configuració) i 3 Matèria-Agrupament (EC1): 8 fases
  await prova('3 · Currículum 2: 8 fases (2 Agrupaments, 3 Matèria-Agrupament) i Esquema', async () => {
    const x = await obre({ modul: 'curriculum2', amplada: 1600, alcada: 900 }); const p = x.page;
    await p.waitForSelector('[data-c2="fase"][data-n="8"]');
    ok(await p.locator('.gs-c2__fases > li').count() === 8, '8 fases a la capçalera');
    const noms = await p.$$eval('.gs-c2__fases b', (b) => b.map((e) => e.textContent));
    ok(noms[1] === 'Agrupaments' && noms[2] === 'Matèria-Agrupament' && noms[3] === 'Codocències' && noms[7] === 'Grups concrets', 'noms: ' + noms.join(' · '));
    await p.click('[data-c2="fase"][data-n="2"]'); await p.waitForSelector('.gs-c2__carril');
    ok(/Agrupaments · grups-classe i subgrups/.test(await p.textContent('#gsTaula')) && await p.locator('[data-c2="v2"]').count() === 0, 'fase 2: la configuració dels agrupaments (sense botó de tornada)');
    await p.click('[data-c2="fase"][data-n="3"]'); await p.waitForTimeout(150);
    ok(await p.locator('.gs-c2__carril').count() === 0 && /EC1/.test(await p.textContent('#gsTaula')) && await p.locator('[data-v="config"]').count() === 0, 'fase 3: les associacions matèria-agrupament (sense ⚙ Configuració)');
    await p.click('[data-c2="fase"][data-n="4"]'); await p.waitForTimeout(150);
    ok(/codocència/i.test(await p.textContent('#gsTaula')), 'fase 4: codocències');
    await p.click('[data-c2="vista"]'); await p.waitForSelector('.gs-esq');
    ok(await p.locator('.gs-esq .gs-esq__fase').count() === 9 && await p.locator('.gs-dev__fase').count() === 9, 'Esquema: 8 fases del Currículum 2 + el Taulell');
    await p.locator('.gs-esq').screenshot({ path: path.join(SORTIDA, 'c2-esquema-8fases.png') });
    const t = await p.textContent('.gs-esq'); ok(/Matèria-Agrup/.test(t) && /Fase 8/.test(t), 'Esquema: Fase 3 Matèria-Agrupament … Fase 8');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  resum();
})();

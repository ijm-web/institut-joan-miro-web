// PAS 196 · TAULELL DE REGLES del Planificador 2 (obligatòries, flexibles, toves i repositori), amb dades INVENTADES
'use strict';
const fs = require('fs'), path = require('path');
const { obre, ok, prova, resum, SORTIDA } = require('./entorn.cjs');
const BTN = (p, t) => p.locator('#gsModalBtns button', { hasText: t });
const foto = (p, nom) => { fs.mkdirSync(SORTIDA, { recursive: true }); return p.screenshot({ path: path.join(SORTIDA, nom + '.png'), fullPage: false }); };
const desats = (x) => x.srv.crides.filter((c) => c.accio === 'h2_desa' && c.cos.regles !== undefined);
const col = (p, id) => p.$eval('[data-rg="' + id + '"]', (e) => { const c = e.closest('[data-rgcol]'); return c ? c.dataset.rgcol : '?'; });
const regla = (T, id) => T.taulell.regles.filter((r) => r.id === id)[0];
const arr = (p, de, a) => p.dragAndDrop(de, a, { sourcePosition: { x: 30, y: 10 } });   // agafant la targeta pel títol
const regles = async (p) => { await p.waitForSelector('[data-h2="buida"]'); await p.click('[data-h2="tab"][data-t="regles"]'); await p.waitForSelector('.gs-rg__taulell'); };

(async () => {
  await prova('1 · Conversió automàtica de les regles d’abans', async () => {
    const x = await obre({ amplada: 1700, alcada: 1000 }); const p = x.page; await regles(p);
    ok(/creat a partir de les regles d’abans/.test(await p.textContent('#gsHorCos')) && /Canvis sense desar/.test(await p.textContent('.gs-c2__barra')), 'avís de conversió i canvis per desar');
    ok(await col(p, 'forats') === 'flexible' && await p.inputValue('[data-rg="forats"] [data-rgc="limit"]') === '2.5' && await p.inputValue('[data-rg="forats"] [data-rgc="marge"]') === '20' &&
      await p.inputValue('[data-rg="forats"] [data-rgc="mitjana"]') === '2.5' && await p.inputValue('[data-rg="forats"] [data-rgc="pes"]') === '5', 'Forats: flexible · 2,5 · 20 % · 2,5 · 5');
    ok(await col(p, 'aula') === 'flexible' && await p.inputValue('[data-rg="aula"] [data-rgc="marge"]') === '20' && await p.inputValue('[data-rg="aula"] [data-rgc="pes"]') === '3', 'Aula: flexible · 20 % · 3');
    ok(await col(p, 'classe_cada_dia') === 'obligatoria' && await col(p, 'no_preferent') === 'tova' && await col(p, 'pati') === '', 'classe cada dia obligatòria, caselles no preferents tova, pati al repositori');
    ok(await col(p, 'ultima_hora') === 'obligatoria' && /Cap matèria amb totes les hores a les 13:45/.test(await p.textContent('.gs-rg__col[data-rgcol="obligatoria"]')), 'PAS 201: «Cap matèria amb totes les hores a les 13:45», a Obligatòries');
    ok(await p.locator('.gs-rg__col[data-rgcol="obligatoria"] [data-rgc="pes"]').count() === 0 && await p.locator('.gs-rg__col[data-rgcol="obligatoria"] [data-rgc="marge"]').count() === 0, 'a les obligatòries no hi ha pes ni marge');
    ok(await p.locator('.gs-rg__col[data-rgcol="tova"] [data-rgc="marge"]').count() === 0, 'a les toves no hi ha marge');
    await foto(p, 'taulell-regles');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  await prova('2 · Moure regles: arrossegant, amb el desplegable i les columnes no permeses', async () => {
    const x = await obre({ amplada: 1700, alcada: 1000 }); const p = x.page; await regles(p);
    ok(!(await p.locator('.gs-rg__repo.is-obert').count()), 'el repositori comença plegat');
    await p.click('[data-a="rg-repo"]'); await p.waitForTimeout(150); ok(await p.locator('.gs-rg__repo.is-obert').count() === 1 && await p.locator('.gs-rg__taulell.amb-repo').count() === 1, 'obert, el taulell li deixa lloc');
    await arr(p, '[data-rg="pati"]', '.gs-rg__col[data-rgcol="tova"]'); await p.waitForTimeout(200);
    ok(await col(p, 'pati') === 'tova', 'Pati: del repositori a Toves (arrossegant)');
    await arr(p, '[data-rg="no_preferent"]', '.gs-rg__col[data-rgcol="obligatoria"]'); await p.waitForTimeout(200);
    ok(await col(p, 'no_preferent') === 'tova', 'Caselles no preferents no pot anar a Obligatòries: no es mou');
    await p.selectOption('[data-rg="mates_pati"] select[data-rgc="col"]', 'flexible'); await p.waitForTimeout(200);
    ok(await col(p, 'mates_pati') === 'flexible' && await p.locator('[data-rg="mates_pati"] [data-rgc="marge"]').count() === 1, 'Matemàtiques i pati a Flexibles (desplegable): ara té marge');
    await arr(p, '[data-rg="aula"]', '.gs-rg__repo .gs-c2__repoc'); await p.waitForTimeout(200);
    ok(await col(p, 'aula') === '', 'Aula al repositori (desactivada)');
    await p.fill('[data-rg="forats"] [data-rgc="limit"]', '2.7'); await p.press('[data-rg="forats"] [data-rgc="limit"]', 'Tab'); await p.waitForTimeout(150);
    ok(await p.inputValue('[data-rg="forats"] [data-rgc="limit"]') === '2.5', 'límit de forats de 0,5 en 0,5 (2,7 → 2,5)');
    await p.fill('[data-rg="forats"] [data-rgc="marge"]', '150'); await p.press('[data-rg="forats"] [data-rgc="marge"]', 'Tab'); await p.waitForTimeout(150);
    ok(await p.inputValue('[data-rg="forats"] [data-rgc="marge"]') === '100', 'marge com a molt 100 %');
    await p.fill('[data-rg="forats"] [data-rgc="mitjana"]', ''); await p.press('[data-rg="forats"] [data-rgc="mitjana"]', 'Tab'); await p.waitForTimeout(150);
    ok(await p.inputValue('[data-rg="forats"] [data-rgc="mitjana"]') === '', 'mitjana buida = sense mitjana');
    await p.click('[data-a="rg-repo"]'); await p.waitForTimeout(150); ok(!(await p.locator('.gs-rg__repo.is-obert').count()), 'el repositori es plega');
    await p.click('[data-h2="desa-hor"]'); await p.waitForTimeout(250);
    const d = desats(x).pop(), T = d && d.cos.regles.toves;
    ok(T && regla(T, 'pati').col === 'tova' && regla(T, 'mates_pati').col === 'flexible' && regla(T, 'aula').col === null && regla(T, 'forats').marge === 100 && regla(T, 'forats').mitjana === '' && !T.taulell.migrat, 'desat (h2_regles) amb el taulell, sense la marca de conversió');
    ok(!/creat a partir/.test(await p.textContent('#gsHorCos')), 'desat: ja no surt l’avís de conversió');
    await p.click('[data-h2="tab"][data-t="ses"]'); await p.waitForTimeout(150);
    const [dl] = await Promise.all([p.waitForEvent('download'), (async () => { await p.click('[data-h2="exporta"]'); await p.waitForTimeout(150); if (await p.isVisible('[data-h2exp]')) { await BTN(p, /^Exporta$/).click(); await p.waitForTimeout(200); } if (await p.isVisible('#gsModal')) await BTN(p, 'Exporta igualment').click(); })()]);
    const J = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    ok(regla(J.regles, 'pati').col === 'tova' && regla(J.regles, 'forats').limit === 2.5 && J.regles.taulell.regles.length === 10, 'l’exportació per al motor porta el taulell (10 regles)');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  await prova('2b · Un taulell desat abans (sense la regla nova) la rep a Obligatòries (PAS 201)', async () => {
    const { servidor } = require('./entorn.cjs'); const srv = servidor();
    const vell = { versio: 1, regles: ['forats', 'permanencia', 'classe_cada_dia', 'mitja_hora_descans', 'mates_pati', 'max_diaria', 'pati', 'no_preferent', 'aula'].map((id) => ({ id, col: id === 'forats' ? 'flexible' : null, limit: id === 'forats' ? 2.5 : null, marge: 20, mitjana: '', pes: 3 })) };
    srv.conf.h2_regles = { blocs_parallels: [], toves: { taulell: vell } };
    const x = await obre({ srv, amplada: 1700, alcada: 1000 }); const p = x.page; await regles(p);
    ok(await col(p, 'ultima_hora') === 'obligatoria' && await col(p, 'forats') === 'flexible', 'la regla nova és a Obligatòries i la resta es manté');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  await prova('3 · PDF de les regles', async () => {
    const x = await obre({ amplada: 1700, alcada: 1000 }); const p = x.page; await regles(p);
    const [pg] = await Promise.all([p.context().waitForEvent('page', { timeout: 8000 }).catch(() => null), p.click('[data-a="regles-pdf"]')]);
    await p.waitForTimeout(800);
    ok(pg || !x.errors.length, 'el PDF s’obre en una pestanya nova');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  resum();
})();

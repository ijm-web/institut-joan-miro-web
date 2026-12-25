// Proves e2e del Planificador 2 (GESTIO › Horaris · planificador 2), amb dades inventades. Ús: vegeu README.md
'use strict';
/* global document, localStorage */   // dins de page.evaluate / addInitScript (s'executen al navegador)
const fs = require('fs'), path = require('path');
const { obre, ok, prova: prova0, resum, SORTIDA } = require('./entorn.cjs');
const NOMES = (process.env.PROVES_NOMES || '').split(',').filter(Boolean);   // p. ex. PROVES_NOMES=6,7
const prova = (nom, fn) => (!NOMES.length || NOMES.indexOf(nom.split(' ')[0]) >= 0 ? prova0(nom, fn) : Promise.resolve());
const BTN = (p, t) => p.locator('#gsModalBtns button', { hasText: t });
const taula = (p) => p.waitForSelector('[data-h2="buida"]');
// PAS 184: «Distribució matèries» és la fase 1 de Sessions lectives (data-h2="fase" data-n="0")
const tab = async (p, t) => { if (t === 'materies' && !(await p.locator('[data-h2="fase"][data-n="0"]').count())) { await p.click('[data-h2="tab"][data-t="ses"]'); await p.waitForTimeout(150); }
  await p.click(t === 'materies' ? '[data-h2="fase"][data-n="0"]' : '[data-h2="tab"][data-t="' + t + '"]'); await p.waitForTimeout(150); };
const desats = (x, k) => x.srv.crides.filter((c) => c.accio === 'h2_desa' && c.cos[k] !== undefined);
const card = (p, materia, grup) => p.locator('#gsH2Taulell article[data-h2t]', { hasText: materia }).filter({ hasText: grup }).first();
const foto = (p, nom) => { fs.mkdirSync(SORTIDA, { recursive: true }); return p.screenshot({ path: path.join(SORTIDA, nom + '.png') }); };

(async () => {
  await prova('1 · Càrrega: totes les dades de cop, en una sola crida', async () => {
    const x = await obre(); await taula(x.page);
    const ac = x.srv.crides.map((c) => c.accio);
    ok(ac.join(',') === 'inici,h2_dades', 'només inici + h2_dades (' + ac.join(',') + ')');
    for (const t of ['marc', 'aules', 'professorat', 'guardies', 'materies', 'ses']) await tab(x.page, t);
    ok(!x.srv.crides.some((c) => c.accio === 'horaris_dades' || c.accio === 'c2_dades'), 'canviar de secció no torna a llegir res');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
    process.env.PROVES_SENSE_H2DADES = '1'; const y = await obre(); await taula(y.page); delete process.env.PROVES_SENSE_H2DADES;
    const ay = y.srv.crides.map((c) => c.accio);
    ok(ay.indexOf('c2_dades') > 0 && ay.indexOf('horaris_dades') > 0, 'amb l’Apps Script anterior: c2_dades i horaris_dades alhora (' + ay.join(',') + ')');
    await tab(y.page, 'professorat'); ok(y.srv.crides.filter((c) => c.accio === 'horaris_dades').length === 1, 'i tampoc es tornen a llegir'); await y.tanca();
  });

  await prova('2 · No es pot canviar de secció ni de nivell amb canvis sense desar', async () => {
    const x = await obre(); const p = x.page; await taula(p);
    await p.click('[data-h2="autodesa"]');   // PAS 178: sense el desament automàtic (amb, es desa sol i es continua: vegeu blocsb.cjs)
    await p.click('[data-h2="buida"]'); await tab(p, 'professorat');
    ok(await p.isVisible('#gsModal') && (await p.textContent('#gsModalTitol')) === 'Hi ha canvis sense desar', 'surt l’avís en voler anar a Professorat');
    await BTN(p, 'Continua editant').click();
    ok(await p.getAttribute('[data-h2="tab"][data-t="ses"]', 'aria-selected') === 'true', 'es queda a Sessions lectives');
    await p.click('[data-h2="niv"][data-n="2n ESO"]'); ok(await p.isVisible('#gsModal'), 'també en canviar de nivell'); await BTN(p, 'Continua editant').click();
    ok((await p.textContent('.gs-c2__nivs .is-on')).trim() === '1r ESO', 'el nivell no canvia');
    await tab(p, 'professorat'); await BTN(p, /^Desa$/).click(); await p.waitForTimeout(200);
    ok(desats(x, 'nivell').length === 1, 'Desa des de l’avís desa el Taulell');
    await tab(p, 'professorat'); ok(await p.getAttribute('[data-h2="tab"][data-t="professorat"]', 'aria-selected') === 'true', 'un cop desat, ja es pot canviar');
    // a Distribució matèries amb canvis: tampoc
    await tab(p, 'materies'); await p.click('[data-h2="ec4-dist"] >> nth=0'); await tab(p, 'ses');
    ok(await p.isVisible('#gsModal'), 'Distribució matèries amb canvis: avís'); await BTN(p, 'Descarta els canvis').click(); await p.waitForTimeout(150);
    await tab(p, 'ses'); ok(await p.getAttribute('[data-h2="tab"][data-t="ses"]', 'aria-selected') === 'true', 'descartats, es pot canviar');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });

  await prova('3 · Pantalla completa: el Taulell arriba a baix de tot', async () => {
    const x = await obre({ max: false, amplada: 1911, alcada: 1003 }); const p = x.page; await taula(p);
    await p.click('[data-h2="buida"]'); await p.click('[data-gsmax]'); await p.waitForTimeout(250);
    const r = await p.evaluate(() => document.getElementById('gsTaula').getBoundingClientRect().bottom);
    ok(r > 1003 - 40, 'la part de sota del Taulell és a ' + Math.round(r) + ' px (finestra de 1003)'); await foto(p, 'pantalla-completa');
    await p.keyboard.press('Escape'); await p.waitForTimeout(250);
    ok(!(await p.evaluate(() => document.body.classList.contains('gs-max'))), 'Esc surt de la pantalla completa (sense selecció)'); await x.tanca();
  });

  await prova('4 · Professorat: sense «Importa del Planificador» i hores del Currículum 2', async () => {
    const x = await obre(); const p = x.page; await taula(p); await tab(p, 'professorat');
    ok(!(await p.isVisible('[data-h2="importa-hor"]')), 'no hi ha el botó a Professorat');
    const h = (await p.textContent('tr[data-prof="P05"] td:nth-child(4)')).trim();
    ok(h === '12', 'Elna Èpsilon (Matemàtiques, 3 grups de 4 h) té 12 h assignades del Currículum 2 (' + h + ')');
    await tab(p, 'marc'); ok(await p.isVisible('[data-h2="importa-hor"]'), 'a Marc horari encara hi és (és l’única manera de tornar a copiar-lo)'); await x.tanca();
  });

  await prova('5 · Distribució matèries: una fila per EC4, codocència en una fila, graella per EC4', async () => {
    const x = await obre(); const p = x.page; await taula(p); await tab(p, 'materies');
    const n = await p.locator('table.gs-h2__mat tbody tr').count();
    ok(n === 30, '30 files a 1r ESO (31 EC4, la codocència en una) (' + n + ')');
    const tut = p.locator('table.gs-h2__mat tbody tr', { hasText: 'Íria Iota' }).filter({ hasText: 'Jan Kappa' });
    ok(await tut.count() === 1, 'la tutoria en codocència és una sola fila amb els dos docents');
    ok(await p.locator('table.gs-h2__mat thead', { hasText: 'Graella d’ocupació' }).count() === 1, 'columna de graella per fila');
    await x.tanca();
  });

  await prova('6 · Fitxa (doble clic): títol amb el docent, espais alternatius i les mateixes dades que les pestanyes', async () => {
    const x = await obre({ amplada: 1800, alcada: 1000 }); const p = x.page; await taula(p);
    await p.click('[data-h2="buida"]'); await p.click('[data-h2="desa"]'); await p.waitForTimeout(150);
    await card(p, 'Castellà', '1r ESO A').dblclick(); await p.waitForSelector('#h2Fitxa');
    const t = await p.textContent('#gsModalTitol'); ok(/Carla Gamma Prova/.test(t), 'el títol porta el docent (' + t + ')');
    ok(await p.locator('.gs-h2__falts li').count() === 0 && /Cap espai alternatiu/.test(await p.textContent('#h2FEsp')), 'sense alternatius: no surt la llista d’espais');
    await p.selectOption('#h2Esp', 'A101'); const opts = await p.locator('#h2EspAlt optgroup[label^="Conjunts"] option').allTextContents();
    ok(opts.join('|') === 'Desdoblaments (2 aules)|Tallers (2 aules)|Aules ordinàries (4 aules)', 'els espais alternatius són els conjunts de la pestanya Aules (' + opts.join('|') + ')');
    ok(await p.locator('#h2EspAlt optgroup[label="Una aula"] option').count() === 10, 'PAS 185: i també una aula sola (les 10)');
    await p.selectOption('#h2EspAlt', 'C1'); await p.selectOption('#h2EspAlt', 'C3');
    const li = await p.locator('.gs-h2__falts li').allTextContents();
    ok(li.length === 2 && /^Desdoblaments/.test(li[0].trim()) && /Desdoblament 1, Desdoblament 2/.test(li[0]) && /^Aules ordinàries/.test(li[1].trim()), 'conjunts triats per ordre, amb les seves aules');
    ok((await p.locator('#h2EspAlt optgroup[label^="Conjunts"] option').count()) === 1, 'al desplegable només queda el conjunt no triat');
    const w = await p.evaluate(() => document.getElementById('h2Esp').getBoundingClientRect().width); ok(w <= 330, 'el selector d’espai no és tan ample (' + Math.round(w) + ' px)');
    await p.click('[data-falt="amunt"][data-i="1"]');
    await p.click('[data-fp-tab="doc"]'); await p.click('#h2FdG td[data-pos="dilluns F1"]'); await p.click('#h2FdG td[data-pos="dilluns F1"]');   // prohibida
    await p.click('[data-fp-tab="mat"]'); await p.click('#h2FmG td[data-pos="dimarts F2"]');   // fixa
    await p.click('[data-fp-tab="dist"]'); await p.click('[data-fdist][data-d="2+1"]');
    await foto(p, 'fitxa'); await BTN(p, 'D’acord').click(); await p.waitForTimeout(300);
    const pr = desats(x, 'prof').pop(), mt = desats(x, 'mat').pop(), ds = desats(x, 'dist').pop();
    ok(pr && JSON.stringify(pr.cos.prof.P03.prohibides) === '["dilluns F1"]', 'graella del docent desada (prohibida dilluns F1)');
    const kA = mt && Object.keys(mt.cos.mat)[0]; ok(mt && Object.keys(mt.cos.mat).length === 1 && mt.cos.mat[kA].fixes[0] === 'dimarts F2', 'graella de l’EC4 desada (només la de 1r ESO A)');
    ok(ds && JSON.stringify(ds.cos.dist[kA]) === '["2+1"]', 'distribució de l’EC4 desada');
    const a = await card(p, 'Castellà', '1r ESO A').textContent(); ok(/Aula 101/.test(a) && /\+2/.test(a), 'l’espai i els 2 conjunts alternatius, al Taulell');
    // les pestanyes mostren el mateix
    const idC = await card(p, 'Castellà', '1r ESO A').getAttribute('data-h2t');
    await p.click('[data-h2="desa"]'); await p.waitForTimeout(150);
    ok(JSON.stringify(x.srv.conf.h2['1r ESO'].pos[idC].alt) === '["C3","C1"]' && x.srv.conf.h2['1r ESO'].pos[idC].espai === 'A101', 'desat: espai A101 i conjunts alternatius C3, C1');
    await tab(p, 'professorat');
    ok(/1 prohibida/.test(await p.textContent('tr[data-prof="P03"] .gs-hor__gbtn')), 'Professorat: la mateixa graella (1 prohibida)');
    ok((await p.textContent('tr[data-prof="P03"] td:nth-child(5)')).trim() === '29', 'Professorat: 29 franges disponibles (30 − la prohibida)');
    await tab(p, 'materies');
    const fA = p.locator('table.gs-h2__mat tbody tr[data-fila="' + kA + '"]');
    ok(/1 📌/.test(await fA.textContent()) && await fA.locator('.gs-h2__dist.is-on').textContent() === '2+1', 'Distribució matèries: la mateixa graella i distribució');
    const fB = p.locator('table.gs-h2__mat tbody tr', { hasText: 'David Delta' }).first();
    ok(/lliure/.test(await fB.textContent()), 'la graella de 1r ESO B és independent (lliure)');
    // i al revés: es torna a obrir la fitxa i hi ha el mateix
    await tab(p, 'ses'); await card(p, 'Castellà', '1r ESO A').dblclick(); await p.waitForSelector('#h2Fitxa');
    ok(/^Aules ordinàries/.test((await p.locator('.gs-h2__falts li').first().textContent()).trim()), 'l’ordre dels alternatius s’ha desat (Aules ordinàries primer)');
    await p.click('[data-fp-tab="doc"]'); ok(await p.locator('#h2FdG td.gs-gr--prohibida').count() === 1, 'fitxa › docent: la mateixa graella');
    await p.click('[data-fp-tab="mat"]'); ok(await p.locator('#h2FmG td.gs-gr--fixa').count() === 1, 'fitxa › matèria: la mateixa graella');
    await p.click('[data-fp-tab="dist"]'); ok(await p.locator('#h2FDist .gs-h2__dist.is-on').textContent() === '2+1', 'fitxa › distribució: la mateixa');
    await BTN(p, 'Cancel·la').click();
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });

  await prova('7 · Desar comprova la coherència amb les Sessions lectives (blocs)', async () => {
    const x = await obre(); const p = x.page; await taula(p);
    await p.click('[data-h2="buida"]');
    await card(p, 'Català', '1r ESO A').click({ modifiers: ['Control'] }); await card(p, 'Castellà', '1r ESO A').click({ modifiers: ['Control'] });
    await p.click('[data-h2="sel-bloc"][data-t="manual"]'); await p.click('[data-h2="desa"]'); await p.waitForTimeout(150);
    ok(desats(x, 'nivell').length === 1, 'Taulell amb el bloc Català A + Castellà A desat');
    await tab(p, 'materies');
    const fila = (m) => p.locator('table.gs-h2__mat tbody tr', { hasText: m }).filter({ hasText: '1r ESO A' }).first();
    await fila('Anna Alfa').locator('[data-d="3"]').click(); await fila('Carla Gamma').locator('[data-d="2+1"]').click();
    await p.click('[data-h2="desa-hor"]'); await p.waitForTimeout(150);
    ok(await p.isVisible('#gsModal') && /incoherent/.test(await p.textContent('#gsModalText')) && /cap distribució comuna/.test(await p.textContent('#gsModalText')), 'no es desa: el bloc no té cap distribució comuna');
    ok(desats(x, 'dist').length === 0, 'cap distribució desada'); await foto(p, 'incoherencies'); await BTN(p, 'D’acord').click();
    await fila('Carla Gamma').locator('[data-d="2+1"]').click(); await fila('Carla Gamma').locator('[data-d="3"]').click();
    await p.click('[data-h2="desa-hor"]'); await p.waitForTimeout(150);
    ok(desats(x, 'dist').length === 1 && !(await p.isVisible('#gsModal')), 'amb la mateixa distribució (3), es desa');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });

  await prova('8 · Esc treu la selecció (i no surt de la pantalla completa)', async () => {
    const x = await obre({ max: true }); const p = x.page; await taula(p); await p.click('[data-h2="buida"]');
    await card(p, 'Català', '1r ESO A').click({ modifiers: ['Control'] }); await card(p, 'Català', '1r ESO B').click({ modifiers: ['Control'] });
    ok(await p.locator('article.is-sel').count() === 2, 'dues targetes seleccionades');
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    ok(await p.locator('article.is-sel').count() === 0, 'Esc: cap de seleccionada');
    ok(await p.evaluate(() => document.body.classList.contains('gs-max')), 'continua a pantalla completa'); await x.tanca();
  });

  await prova('9 · PAS 159 (regressió): Desfés, Desa i canvi de nivell; exportació v2 amb la graella de cada EC4', async () => {
    const x = await obre(); const p = x.page; await taula(p);
    await p.click('[data-h2="al-taulell"] >> nth=0'); await p.click('[data-h2="undo"]');
    ok((await p.textContent('.gs-c2__kpis')).indexOf('31 al repositori') >= 0, 'Desfés torna la targeta al repositori');
    await p.click('[data-h2="buida"]'); await p.click('[data-h2="desa"]'); await p.waitForTimeout(150); ok(desats(x, 'nivell').length === 1, 'Desa');
    await p.click('[data-h2="niv"][data-n="2n ESO"]'); ok((await p.textContent('.gs-c2__nivs .is-on')).trim() === '2n ESO', 'canvi de nivell');
    await p.click('[data-h2="niv"][data-n="1r ESO"]');
    const [dl] = await Promise.all([p.waitForEvent('download'), (async () => { await p.click('[data-h2="exporta"]'); await p.waitForTimeout(150); if (await p.isVisible('[data-h2exp]')) { await BTN(p, /^Exporta$/).click(); await p.waitForTimeout(200); } if (await p.isVisible('#gsModal')) await BTN(p, 'Exporta igualment').click(); })()]);
    const J = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    ok(J.versio === 5 && Array.isArray(J.conjunts) && J.conjunts.length === 3 && J.s0.length === 31 && J.s0[0].sessions[0].graella && Array.isArray(J.s0[0].sessions[0].permeses), 'JSON v2: 31 S0, cada sessió amb la graella i les distribucions possibles');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  await prova('10 · Coherència: parts del Taulell, blocs entre nivells i graella de l’EC4 contra la del docent', async () => {
    const x = await obre(); const p = x.page; await taula(p); await p.click('[data-h2="buida"]');
    // Matemàtiques 1r ESO A (4 h) partida en 3+1 i, a Distribució matèries, només 2+2: incoherent (cada part es pot repartir: 3+1, 2+1+1, 1+1+1+1)
    await card(p, 'Matemàtiques', '1r ESO A').locator('[data-h2="tisores"]').click(); await p.fill('#h2Parts', '3+1'); await BTN(p, 'Parteix').click();
    await p.click('[data-h2="desa"]'); await p.waitForTimeout(150); await tab(p, 'materies');
    const fila = (m, g) => p.locator('table.gs-h2__mat tbody tr', { hasText: m }).filter({ hasText: g }).first();
    await fila('Elna Èpsilon', '1r ESO A').locator('[data-d="2+2"]').click(); await p.click('[data-h2="desa-hor"]'); await p.waitForTimeout(150);
    ok(await p.isVisible('#gsModal') && /amb les parts del Taulell només pot ser/.test(await p.textContent('#gsModalText')), 'parts 3+1 i distribució només 2+2: no es desa');
    await BTN(p, 'D’acord').click(); await fila('Elna Èpsilon', '1r ESO A').locator('[data-d="2+1+1"]').click(); await p.click('[data-h2="desa-hor"]'); await p.waitForTimeout(150);
    ok(!(await p.isVisible('#gsModal')) && desats(x, 'dist').length === 1, 'amb 2+1+1 també permesa (3 → 2+1, i 1), es desa');
    // graella de l'EC4 fixada on el docent té prohibit
    await tab(p, 'ses'); await card(p, 'Català', '1r ESO A').dblclick(); await p.waitForSelector('#h2Fitxa');
    await p.click('[data-fp-tab="doc"]'); await p.click('#h2FdG td[data-pos="dijous F3"]'); await p.click('#h2FdG td[data-pos="dijous F3"]');
    await p.click('[data-fp-tab="mat"]'); await p.click('#h2FmG td[data-pos="dijous F3"]'); await BTN(p, 'D’acord').click(); await p.waitForTimeout(150);
    ok(await p.isVisible('#h2FErr') && /té la franja prohibida/.test(await p.textContent('#h2FErr')), 'fitxa: la fixa de la matèria on el docent té prohibit no es desa (la fitxa es queda oberta)');
    await p.click('#h2FmG td[data-pos="dijous F3"]'); await p.click('#h2FmG td[data-pos="dijous F3"]'); await p.click('#h2FmG td[data-pos="dijous F3"]');   // fixa → prohibida → no pref. → lliure
    await BTN(p, 'D’acord').click(); await p.waitForTimeout(200); ok(!(await p.isVisible('#gsModal')), 'corregit, es desa');
    // bloc entre nivells: Català 1r ESO B (3) i Català 2n ESO A (2+1): cap distribució comuna
    await tab(p, 'materies'); await fila('Bernat Beta', '1r ESO B').locator('[data-d="3"]').click(); await p.click('[data-h2="desa-hor"]'); await p.waitForTimeout(150);
    await p.click('[data-h2="matniv"][data-n="2n ESO"]'); await p.waitForTimeout(100); await fila('Català', '2n ESO A').locator('[data-d="2+1"]').click(); await p.click('[data-h2="desa-hor"]'); await p.waitForTimeout(150);
    ok(!(await p.isVisible('#gsModal')), 'encara sense bloc entre nivells, es desa');
    await tab(p, 'ses'); await card(p, 'Català', '1r ESO B').click({ modifiers: ['Control'] }); await p.click('[data-h2="niv"][data-n="2n ESO"]');
    await p.click('[data-h2="buida"]'); await p.click('[data-h2="desa"]'); await p.waitForTimeout(150); if (await p.isVisible('#gsModal')) await BTN(p, 'Desa igualment').click();
    await card(p, 'Català', '2n ESO A').click({ modifiers: ['Control'] }); await p.click('[data-h2="sel-inter"]'); await p.click('[data-h2="desa"]'); await p.waitForTimeout(200);
    ok(await p.isVisible('#gsModal') && /Bloc entre nivells ⇆1: no hi ha cap distribució comuna/.test(await p.textContent('#gsModalText')), 'Desa del Taulell: avís del bloc entre nivells sense distribució comuna');
    await BTN(p, 'Desa igualment').click(); await p.waitForTimeout(150); ok(x.srv.conf.h2._inter && x.srv.conf.h2._inter.length === 1, '«Desa igualment» desa el Taulell');
    await tab(p, 'materies'); await fila('Català', '2n ESO A').locator('[data-d="1+1+1"]').click(); await p.click('[data-h2="desa-hor"]'); await p.waitForTimeout(150);
    ok(await p.isVisible('#gsModal') && /⇆1/.test(await p.textContent('#gsModalText')), 'Distribució matèries: no es desa mentre el bloc entre nivells no tingui cap distribució comuna');
    await BTN(p, 'D’acord').click(); await fila('Català', '2n ESO A').locator('[data-d="3"]').click(); await p.click('[data-h2="desa-hor"]'); await p.waitForTimeout(150);
    ok(!(await p.isVisible('#gsModal')), 'amb el 3 permès als dos nivells, es desa');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  await prova('11 · Espai de les S0 d’un bloc fet amb una targeta del repositori (PAS 161)', async () => {
    const x = await obre({ amplada: 1800, alcada: 1000 }); const p = x.page; await taula(p);
    await p.click('[data-h2="al-taulell"] >> nth=0');   // Castellà 1r ESO A, al Taulell
    const rep = p.locator('#gsC2Repo article[data-h2t]', { hasText: 'Català' }).filter({ hasText: '1r ESO A' }).first();
    await rep.dragTo(card(p, 'Castellà', '1r ESO A')); await BTN(p, 'Bloc simultani').click(); await p.waitForTimeout(150);
    const fills = p.locator('#gsH2Taulell .gs-h2__fills li');
    ok(await fills.count() === 2, 'bloc simultani creat amb la targeta del repositori');
    ok(await fills.filter({ hasText: 'sense espai' }).count() === 2, 'totes dues S0 del bloc mostren l’espai («sense espai»)');
    await fills.filter({ hasText: 'Català' }).dblclick(); await p.waitForSelector('#h2Fitxa');
    ok(await p.isVisible('#h2Esp'), 'la fitxa de la S0 que venia del repositori deixa triar l’espai');
    await p.selectOption('#h2Esp', 'A103'); await BTN(p, 'D’acord').click(); await p.waitForTimeout(150);
    ok(/Aula 103/.test(await fills.filter({ hasText: 'Català' }).textContent()), 'l’espai queda a la S0 del bloc');
    await p.click('[data-h2="desa"]'); await p.waitForTimeout(150); if (await p.isVisible('#gsModal')) await BTN(p, 'Desa igualment').click();
    const E = x.srv.conf.h2['1r ESO'], bl = Object.keys(E.n).filter((k) => E.n[k].t === 'bloc')[0];
    ok(E.n[bl].fills.every((f) => E.pos[f] && E.pos[f].rep === false), 'desat: les S0 del bloc són al Taulell');
    // un estat desat abans del PAS 161 (S0 del bloc «al repositori») es corregeix en carregar
    const y = await obre({ amplada: 1800, alcada: 1000 }); const E2 = JSON.parse(JSON.stringify(E)); E2.n[bl].fills.forEach((f) => { E2.pos[f].rep = true; E2.pos[f].espai = ''; }); y.srv.conf.h2['1r ESO'] = E2;
    await y.page.click('[data-h2="actualitza"]').catch(() => {}); await taula(y.page); await y.page.click('[data-h2="actualitza"]'); await y.page.waitForTimeout(300);
    ok(await y.page.locator('#gsH2Taulell .gs-h2__fills li', { hasText: 'sense espai' }).count() === 2, 'un bloc desat amb l’error es corregeix en carregar');
    ok(!x.errors.length && !y.errors.length, 'sense errors de JavaScript ' + x.errors.concat(y.errors).join(' | ')); await x.tanca(); await y.tanca();
  });
  await prova('12 · Reunions i Regles (PAS 166)', async () => {
    const x = await obre({ amplada: 1600, alcada: 900 }); const p = x.page; await taula(p);
    const noms = await p.locator('.gs-h2__pest [role="tab"]').allTextContents();
    ok(noms.join('|') === 'Marc horari|Aules|Professorat|Guàrdies|Reunions|Regles|Sessions lectives', 'pestanyes: ' + noms.join(' · '));
    await tab(p, 'reunions');
    ok(/Còpia|Encara no s’ha desat/.test(await p.textContent('.gs-c2__barra')) && await p.locator('tr[data-re]').count() === 1, 'Reunions: les del Planificador mentre no se’n desen de pròpies (1)');
    await p.click('[data-a="proposa-reunions"]'); await p.waitForTimeout(150);
    const rr = await p.locator('tr[data-re]').count();
    ok(rr === 1, 'Proposa (Currículum 2): una reunió per nivell amb almenys dos docents (1r ESO; a 2n ESO només n’hi ha un) (' + rr + ')');
    const r1 = await p.textContent('tr[data-re="0"]');
    ok(/Anna Alfa/.test(r1) && /Carla Gamma/.test(r1) && /Elna Èpsilon/.test(r1) && /Íria Iota/.test(r1), 'la de 1r ESO: tutories (càrrec i grups concrets) i coordinació');
    await p.selectOption('tr[data-re="0"] select[data-k="franja"]', 'dimecres F6');
    await tab(p, 'regles'); ok(await p.isVisible('#gsModal'), 'canviar de secció amb canvis: avís'); await BTN(p, /^Desa$/).click(); await p.waitForTimeout(200);
    const dr = desats(x, 'reunions').pop(); ok(dr && dr.cos.reunions.reunions.length === 1 && dr.cos.reunions.reunions[0].franja === 'dimecres F6', 'reunions desades (h2_reunions), amb la franja');
    await tab(p, 'regles');
    // PAS 196: el taulell de regles (convertit de les del Planificador) i les regles bàsiques
    ok(await p.locator('.gs-rg__col[data-rgcol="flexible"] [data-rg="forats"]').count() === 1 && /Cap docent a dos llocs alhora/.test(await p.textContent('#gsHorCos')), 'Regles: el taulell (convertit) i les bàsiques');
    await p.selectOption('[data-rg="pati"] select[data-rgc="col"]', 'tova'); await p.waitForTimeout(150); await p.selectOption('[data-rg="forats"] select[data-rgc="pes"]', '7'); await p.waitForTimeout(150);
    await p.click('[data-h2="desa-hor"]'); await p.waitForTimeout(200);
    const rgT = (J0, id) => J0.taulell.regles.filter((r) => r.id === id)[0];
    const dg = desats(x, 'regles').pop(); ok(dg && rgT(dg.cos.regles.toves, 'pati').col === 'tova' && rgT(dg.cos.regles.toves, 'forats').pes === 7, 'regles desades (h2_regles), amb el taulell');
    ok(x.srv.conf.h2_regles && x.srv.conf.h2_reunions, 'al servidor: config › h2_regles i h2_reunions');
    // es tornen a llegir (les pròpies)
    await p.click('[data-h2="actualitza"]'); await p.waitForTimeout(300); await tab(p, 'reunions');
    ok(await p.locator('tr[data-re]').count() === 1 && /Còpia pròpia/.test(await p.textContent('.gs-c2__barra')), 'en tornar a carregar: les reunions pròpies');
    await tab(p, 'ses');
    const [dl] = await Promise.all([p.waitForEvent('download'), (async () => { await p.click('[data-h2="exporta"]'); await p.waitForTimeout(150); if (await p.isVisible('[data-h2exp]')) { await BTN(p, /^Exporta$/).click(); await p.waitForTimeout(200); } if (await p.isVisible('#gsModal')) await BTN(p, 'Exporta igualment').click(); })()]);
    const J = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    ok(J.versio === 5 && rgT(J.regles, 'pati').col === 'tova' && J.reunions.length === 1 && J.reunions[0].franja === 'dimecres F6', 'exportació v4 amb les regles i les reunions');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  resum();
})();

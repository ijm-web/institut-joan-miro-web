// PAS 171 · PAS 172 · Planificador 2 › «Blocs hores B», selecció (Ctrl/Maj+clic) i «Espais…» de la selecció (dades inventades). Ús: /home/claude/pw.sh proves/e2e/blocsb.cjs (vegeu README.md)
//  · 2n ESO: 3 matèries amb 1 h B (Tecnologia, Anglès, Biologia) → 3 blocs per rotació (G1 d'una + G2 d'una altra), cap fora
//  · 1r ESO: 4 matèries amb 1 h B → un itinerari per subgrup (G1, G2) de cada grup-classe, vinculats
'use strict';
/* global document */
const { obre, ok, prova, resum, servidor } = require('./entorn.cjs');

function ambHoresB() {
  const srv = servidor(), C = srv.C2;
  const nouId = (pre, L) => pre + (L.length + 900);
  const afegeix = (niv, materia, profs) => {
    const m = { id: nouId('M', C.materies), nivell: niv, materia, tipus: 'comuna', hores_a: 2, hores_b: 1, clau: '', especialitat_propia: 'Català', origen: '', observacions: '' }; C.materies.push(m);
    C.agrupaments.filter((a) => a.nivell === niv && a.tipus === 'hores_b').forEach((a, i) => {
      const e = { id: nouId('E', C.ec1), ec0: m.id, agr: a.id, part: 'B', hores: 1 }; C.ec1.push(e);
      C.ec3.push({ ec2: e.id, sub: '', hores: 1, especialitat: 'Català', separat: false, observacions: '', nou: false });
      C.ec4.push({ ec3: e.id + '|', prof: profs[i % 2], observacions: '' });
    });
  };
  afegeix('2n ESO', 'Anglès', ['P01', 'P02']); afegeix('2n ESO', 'Biologia', ['P03', 'P04']);
  ['Anglès', 'Biologia', 'Projecte'].forEach((m, i) => afegeix('1r ESO', m, [['P01', 'P02'], ['P03', 'P04'], ['P05', 'P06']][i]));
  return srv;
}
// PAS 179: els blocs automàtics i les plantilles són en menús
const menu = async (p, quin) => { await p.click('.gs-h2__menu > summary[title^="' + quin + '"]'); };
const clicAuto = async (p, t) => { await menu(p, 'Blocs'); await p.click('[data-h2="auto"][data-t="' + t + '"]'); };
const totAlTaulell = async (p) => { for (let i = 0; i < 200; i++) { const b = p.locator('[data-h2="al-taulell"]').first(); if (!(await b.count())) break; await b.click(); } };

(async () => {
  await prova('1 · 2n ESO, 3 matèries amb les mateixes hores B: rotació sense deixar-ne cap', async () => {
    const x = await obre({ srv: ambHoresB() }); const p = x.page; await p.waitForSelector('[data-h2="buida"]');
    await p.click('[data-h2="niv"][data-n="2n ESO"]'); await p.waitForTimeout(150); await totAlTaulell(p);
    await clicAuto(p, 'hb'); await p.waitForTimeout(150);
    const t = await p.textContent('#gsToast').catch(() => '');
    ok(/6 blocs creats/.test(t) && !/no s’hi han pogut posar/.test(t), 'toast: 6 blocs (3 per grup-classe A i B), cap fora (' + t + ')');
    const blocs = await p.$$eval('#gsH2Taulell article.gs-h2__bloc--hb', (L) => L.map((a) => a.textContent));
    const A = blocs.filter((s) => /G\d-A-B/.test(s));
    ok(A.length === 3, '2n ESO A: 3 blocs d’hores B (' + A.length + ')');
    ok(A.every((s) => !/Tecnologia[\s\S]*Tecnologia|Anglès[\s\S]*Anglès|Biologia[\s\S]*Biologia/.test(s)) && A.every((s) => /G1-A-B[\s\S]*G2-A-B/.test(s)), 'cada bloc ajunta el G1 d’una matèria amb el G2 d’una altra');
    const G1 = A.map((s) => (/(Tecnologia|Anglès|Biologia) G1/.exec(s) || [])[1]).sort().join(','), G2 = A.map((s) => (/(Tecnologia|Anglès|Biologia) G2/.exec(s) || [])[1]).sort().join(',');
    ok(G1 === 'Anglès,Biologia,Tecnologia' && G2 === G1, 'cada G1 i cada G2 surt una sola vegada (G1: ' + G1 + ' · G2: ' + G2 + ')');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });

  await prova('2 · 1r ESO, 4 matèries amb hores B: itineraris G1 i G2 vinculats', async () => {
    const x = await obre({ srv: ambHoresB() }); const p = x.page; await p.waitForSelector('[data-h2="buida"]');
    await totAlTaulell(p);
    await clicAuto(p, 'hb'); await p.waitForTimeout(150);
    const t = await p.textContent('#gsToast').catch(() => '');
    ok(/8 itineraris vinculats/.test(t), 'toast: 8 itineraris (G1 i G2 dels 4 grups-classe) (' + t + ')');
    const its = await p.$$eval('#gsH2Taulell section[data-h2i] > header b', (L) => L.map((b) => b.textContent));
    ok(its.indexOf('1r ESO A · G1') >= 0 && its.indexOf('1r ESO A · G2') >= 0, 'noms: «1r ESO A · G1» i «1r ESO A · G2»');
    const n = await p.$$eval('#gsH2Taulell section[data-h2i]', (L) => L.filter((s) => /1r ESO A · G1/.test(s.querySelector('header').textContent)).map((s) => s.querySelectorAll('article[data-h2t]').length));
    ok(n[0] === 4, 'l’itinerari G1 de 1r ESO A té les 4 targetes (' + n + ')');
    ok(await p.locator('#gsH2Taulell [data-h2="treu-vinc"]').count() >= 8, 'els itineraris de cada grup-classe estan vinculats');
    await clicAuto(p, 'hb'); await p.waitForTimeout(150);
    ok(/Cap bloc nou/.test(await p.textContent('#gsToast')), 'tornar-hi no en crea més');
    await p.click('[data-h2="desa"]'); await p.waitForTimeout(250);
    const E = x.srv.conf.h2;
    ok(JSON.stringify(E).indexOf('1r ESO A · G1') >= 0, 'es desa');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });

  await prova('3 · Currículum 2: «Actualitza les dades» torna a llegir', async () => {
    const x = await obre({ modul: 'curriculum2' }); const p = x.page; await p.waitForSelector('[data-c2="actualitza"]');
    const n0 = x.srv.crides.filter((c) => c.accio === 'c2_dades').length;
    await p.click('[data-c2="actualitza"]'); await p.waitForTimeout(250);
    ok(x.srv.crides.filter((c) => c.accio === 'c2_dades').length === n0 + 1, 'una crida nova a c2_dades');
    ok(/Dades actualitzades/.test(await p.textContent('#gsToast')), 'toast «Dades actualitzades»');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });
  await prova('4 · Selecció (PAS 172): Ctrl+clic afegeix o treu; Maj+clic, l’interval', async () => {
    const x = await obre(); const p = x.page; await p.waitForSelector('[data-h2="buida"]'); await totAlTaulell(p);
    const C = p.locator('#gsH2Taulell article[data-h2t]'), n = () => p.locator('#gsH2Taulell article.is-sel, #gsH2Taulell article[aria-selected="true"]').count();
    const sel = () => p.evaluate(() => (document.querySelector('.gs-h2__selb b') || { textContent: '0' }).textContent);
    await C.nth(0).click({ modifiers: ['Control'] }); await C.nth(2).click({ modifiers: ['Control'] });
    ok(/^2 /.test(await sel()), 'Ctrl+clic a dues targetes: 2 seleccionades (' + await sel() + ')');
    await C.nth(2).click({ modifiers: ['Control'] }); ok(/^1 /.test(await sel()), 'Ctrl+clic a una de seleccionada la treu');
    await C.nth(1).click({ modifiers: ['Control'] });
    await C.nth(4).click({ modifiers: ['Shift'] }); ok(/^5 /.test(await sel()), 'Maj+clic: de l’última clicada (2a) a la 5a, més la 1a: 5 seleccionades (' + await sel() + ')');
    await C.nth(0).click(); ok(/^5 /.test(await sel()), 'un clic normal no toca la selecció');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); void n;
  });

  await prova('5 · Espais… de la selecció (PAS 172): espai i espais alternatius', async () => {
    const x = await obre(); const p = x.page; await p.waitForSelector('[data-h2="buida"]'); await totAlTaulell(p);
    const C = p.locator('#gsH2Taulell article[data-h2t]:not(.gs-h2__bloc)'), ids = [await C.nth(0).getAttribute('data-h2t'), await C.nth(1).getAttribute('data-h2t')];
    await C.nth(0).click({ modifiers: ['Control'] }); await C.nth(1).click({ modifiers: ['Control'] });
    await p.click('[data-h2="sel-espai"]'); await p.waitForSelector('#h2AltM');
    ok(await p.locator('[data-h2alt]:not([data-h2alt^="a:"])').count() === 3 && await p.locator('[data-h2alt^="a:"]').count() > 0, 'surten els 3 conjunts d’aules alternatives (i, plegades, les aules soltes: PAS 185)');
    await p.selectOption('#h2EspS', 'A101'); await p.selectOption('#h2AltM', 'posa'); await p.check('[data-h2alt="C1"]'); await p.check('[data-h2alt="C3"]');
    await p.locator('#gsModalBtns button', { hasText: 'D’acord' }).click(); await p.waitForTimeout(150);
    await p.click('[data-h2="desa"]'); await p.waitForTimeout(200);
    const P = x.srv.conf.h2['1r ESO'].pos;
    ok(ids.every((k) => P[k].espai === 'A101' && JSON.stringify(P[k].alt) === '["C1","C3"]'), 'les dues: espai A101 i alternatius C1, C3');
    await p.click('[data-h2="sel-espai"]'); await p.waitForSelector('#h2AltM');
    await p.selectOption('#h2AltM', 'treu'); await p.check('[data-h2alt="C1"]');
    await p.locator('#gsModalBtns button', { hasText: 'D’acord' }).click(); await p.waitForTimeout(150); await p.click('[data-h2="desa"]'); await p.waitForTimeout(200);
    const Q = x.srv.conf.h2['1r ESO'].pos;
    ok(ids.every((k) => Q[k].espai === 'A101' && JSON.stringify(Q[k].alt) === '["C3"]'), '«Treu els marcats» treu C1; l’espai no canvia («no el canviïs»)');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });
  await prova('6 · Hover de l’espai (PAS 173): espai i espais alternatius', async () => {
    const x = await obre(); const p = x.page; await p.waitForSelector('[data-h2="buida"]'); await totAlTaulell(p);
    const C = p.locator('#gsH2Taulell article[data-h2t]:not(.gs-h2__bloc)');
    await C.nth(0).click({ modifiers: ['Control'] }); await p.click('[data-h2="sel-espai"]'); await p.waitForSelector('#h2AltM');
    await p.selectOption('#h2EspS', 'A101'); await p.selectOption('#h2AltM', 'posa'); await p.check('[data-h2alt="C3"]'); await p.check('[data-h2alt="C1"]');
    await p.locator('#gsModalBtns button', { hasText: 'D’acord' }).click(); await p.waitForTimeout(150);
    const t = await C.nth(0).locator('.gs-h2__esp').getAttribute('title');
    ok(/Espai: Aula 101/.test(t) && /1\. Desdoblaments: Desdoblament 1, Desdoblament 2/.test(t) && /2\. Aules ordinàries/.test(t), 'el títol diu l’espai i els alternatius per ordre, amb les aules (' + t.replace(/\n/g, ' | ') + ')');
    const t2 = await C.nth(1).locator('.gs-h2__esp').getAttribute('title');
    ok(/Espai: cap/.test(t2) && /Sense espais alternatius/.test(t2), 'sense espai ni alternatius, també ho diu');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });

  await prova('6b · Una aula sola com a espai alternatiu (PAS 185): «Espais…», fitxa, hover i exportació', async () => {
    const fs = require('fs');
    const x = await obre(); const p = x.page; await p.waitForSelector('[data-h2="buida"]'); await totAlTaulell(p);
    const C = p.locator('#gsH2Taulell article[data-h2t]:not(.gs-h2__bloc)'), id = await C.nth(0).getAttribute('data-h2t');
    await C.nth(0).click({ modifiers: ['Control'] }); await p.click('[data-h2="sel-espai"]'); await p.waitForSelector('#h2AltM');
    await p.click('.gs-h2__altau summary');
    const aula = (await p.getAttribute('[data-h2alt^="a:"]:not([data-h2alt="a:A101"]) >> nth=0', 'data-h2alt')).slice(2);
    await p.selectOption('#h2EspS', 'A101'); await p.selectOption('#h2AltM', 'posa'); await p.check('[data-h2alt="C1"]'); await p.check('[data-h2alt="a:' + aula + '"]');
    await p.locator('#gsModalBtns button', { hasText: 'D’acord' }).click(); await p.waitForTimeout(150);
    await p.click('[data-h2="desa"]'); await p.waitForTimeout(200);
    ok(JSON.stringify(x.srv.conf.h2['1r ESO'].pos[id].alt) === JSON.stringify(['C1', 'a:' + aula]), 'alternatius: el conjunt C1 i l’aula ' + aula);
    const t = await C.nth(0).locator('.gs-h2__esp').getAttribute('title');
    ok(/1\. Desdoblaments/.test(t) && /2\. aula /.test(t), 'hover: «2. aula …» (' + t.replace(/\n/g, ' | ') + ')');
    // fitxa (doble clic): la llista i el desplegable amb «Una aula»
    await C.nth(0).dblclick(); await p.waitForSelector('#h2Fitxa');
    ok(await p.locator('#h2Fitxa .gs-h2__falts li').count() === 2 && /una sola aula/.test(await p.textContent('#h2Fitxa .gs-h2__falts')), 'fitxa: els 2 alternatius (un és «una sola aula»)');
    ok(await p.locator('#h2EspAlt optgroup[label="Una aula"] option').count() > 0 && !(await p.locator('#h2EspAlt option[value="a:' + aula + '"]').count()), 'fitxa: es poden afegir aules soltes (sense la ja triada)');
    await p.locator('#gsModalBtns button', { hasText: 'Cancel·la' }).click(); await p.waitForTimeout(150);
    // exportació: les aules del conjunt i, després, l'aula sola
    const [dl] = await Promise.all([p.waitForEvent('download'), (async () => { await p.click('[data-h2="exporta"]'); await p.waitForTimeout(150); if (await p.isVisible('[data-h2exp]')) { await p.locator('#gsModalBtns button', { hasText: /^Exporta$/ }).click(); await p.waitForTimeout(200); } if (await p.isVisible('#gsModal')) await p.locator('#gsModalBtns button', { hasText: 'Exporta igualment' }).click(); })()]);
    const J = JSON.parse(fs.readFileSync(await dl.path(), 'utf8')), s0 = J.s0.filter((q) => q.id === '1r ESO|' + id)[0], al = s0 ? s0.alternatius_aules : [];
    ok(al.length >= 2 && al[al.length - 1] === aula, 'exportació: alternatius_aules acaba amb l’aula ' + aula + ' (' + al.join(', ') + ')');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });
  await prova('7 · Exporta per al motor (PAS 173): hores per grup-classe sense comptar dues vegades la codocència, i amb el detall', async () => {
    const x = await obre(); const p = x.page; await p.waitForSelector('[data-h2="buida"]'); await totAlTaulell(p); await p.click('[data-h2="desa"]'); await p.waitForTimeout(200);
    await p.click('[data-h2="exporta"]'); await p.waitForSelector('[data-h2exp]'); await p.locator('#gsModalBtns button', { hasText: /^Exporta$/ }).click(); await p.waitForSelector('.gs-h2__avs');
    const li = (await p.$$eval('#gsModalText li', (L) => L.map((l) => l.textContent))).filter((t) => /franges lectives/.test(t));
    const A = li.find((t) => /^1r ESO A:/.test(t)) || '', B = li.find((t) => /^1r ESO B:/.test(t)) || '', txt = li.join(' ');
    ok(/^1r ESO A: 19 h al Taulell \(12 h grup sencer \+ 1 h codocència \+ 2 h hores B sense bloc \+ 4 h optatives sense bloc\)/.test(A), '1r ESO A: la tutoria en codocència compta 1 h, no 2 (' + A + ')');
    ok(/^1r ESO B: 19 h al Taulell \(13 h grup sencer \+ 2 h hores B sense bloc \+ 4 h optatives sense bloc\)/.test(B), '1r ESO B: 19 h (' + B + ')');
    ok(!/ajunteu-los en blocs/.test(txt), 'amb menys hores que franges no cal el consell dels blocs');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });
  await prova('8 · Exporta per al motor (PAS 174): tria de nivells (un, uns quants o tots)', async () => {
    const x = await obre(); const p = x.page; await p.waitForSelector('[data-h2="buida"]'); await totAlTaulell(p); await p.click('[data-h2="desa"]'); await p.waitForTimeout(200);
    await p.click('[data-h2="niv"][data-n="2n ESO"]'); await p.waitForTimeout(150); await totAlTaulell(p); await p.click('[data-h2="desa"]'); await p.waitForTimeout(200);
    await p.click('[data-h2="exporta"]'); await p.waitForSelector('[data-h2exp]');
    const marcats = await p.$$eval('[data-h2exp]', (L) => L.filter((c) => c.checked).map((c) => c.dataset.h2exp));
    ok(marcats.join() === '2n ESO', 'per defecte, el nivell obert (' + marcats + ')');
    await p.check('#h2ExpTots'); ok((await p.$$eval('[data-h2exp]', (L) => L.every((c) => c.checked))), '«Tots els nivells» els marca tots');
    await p.uncheck('[data-h2exp="3r ESO"]').catch(() => {}); await p.uncheck('[data-h2exp="4t ESO"]').catch(() => {});
    for (const n of ['1r BAT', '2n BAT']) await p.uncheck('[data-h2exp="' + n + '"]').catch(() => {});
    ok(!(await p.isChecked('#h2ExpTots')), 'en desmarcar-ne un, «Tots» es desmarca');
    const fet = async () => { const [dl] = await Promise.all([p.waitForEvent('download'), (async () => { await p.locator('#gsModalBtns button', { hasText: /^Exporta$/ }).click(); await p.waitForTimeout(250); if (await p.isVisible('#gsModal')) await p.locator('#gsModalBtns button', { hasText: 'Exporta igualment' }).click(); })()]);
      return { nom: dl.suggestedFilename(), J: JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8')) }; };
    const r = await fet();
    const nivs = [...new Set(r.J.s0.map((z) => z.id.split('|')[0]))].sort();
    ok(nivs.join() === '1r ESO,2n ESO', 'S0 de 1r i 2n ESO (' + nivs + ')');
    ok(r.J.filtre.nivell === '1r ESO, 2n ESO' && r.J.filtre.tots === false, 'filtre: els dos nivells, no tots (' + JSON.stringify(r.J.filtre) + ')');
    ok(/^planificador2-motor-1resO-2nesO|^planificador2-motor-1reso-2neso/i.test(r.nom), 'nom del fitxer amb els nivells (' + r.nom + ')');
    await p.click('[data-h2="exporta"]'); await p.waitForSelector('[data-h2exp]');
    ok((await p.$$eval('[data-h2exp]', (L) => L.filter((c) => c.checked).map((c) => c.dataset.h2exp))).join() === '1r ESO,2n ESO', 'recorda l’última tria');
    await p.check('#h2ExpTots'); const t = await fet();
    ok(t.J.filtre.nivell === '' && t.J.filtre.tots === true && /-tots-/.test(t.nom), 'tots els nivells: filtre buit (regla «cada dia») i fitxer «tots»');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });

  await prova('9 · En tornar a carregar, el Planificador 2 obre l’últim nivell (PAS 174)', async () => {
    const x = await obre(); const p = x.page; await p.waitForSelector('[data-h2="buida"]');
    await p.click('[data-h2="niv"][data-n="2n ESO"]'); await p.waitForTimeout(150);
    await p.reload(); await p.waitForSelector('[data-h2="buida"]');
    ok((await p.textContent('.gs-c2__nivs .is-on')).trim() === '2n ESO', 'continua a 2n ESO');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });
  await prova('10 · Codocència dins d’un bloc simultani (PAS 175): es manté i s’exporta com una sola sessió amb dos docents', async () => {
    const x = await obre(); const p = x.page; await p.waitForSelector('[data-h2="buida"]'); await totAlTaulell(p);
    const T = p.locator('#gsH2Taulell article.is-codo:not(.gs-h2__bloc)', { hasText: 'Tutoria' });
    ok(await T.count() === 2, 'les dues targetes de la tutoria de 1r ESO A (codocència)');
    await T.nth(0).click({ modifiers: ['Control'] });
    await T.nth(1).click({ modifiers: ['Control'] }); await p.click('[data-h2="sel-bloc"][data-t="codo"]'); await p.waitForTimeout(150);
    const C = p.locator('#gsH2Taulell article.gs-h2__bloc--codo'); ok(await C.count() === 1, 'codocència creada');
    const tec = p.locator('#gsH2Taulell article[data-h2t]:not(.gs-h2__bloc)', { hasText: 'G1-A-B' }).first();
    await C.click({ modifiers: ['Control'] }); await tec.click({ modifiers: ['Control'] });
    await p.click('[data-h2="sel-bloc"][data-t="manual"]'); await p.waitForTimeout(150);
    const B = p.locator('#gsH2Taulell article.gs-h2__bloc--manual', { hasText: 'Tutoria' });
    ok(await B.count() === 1, 'bloc simultani creat');
    ok(await B.locator('li.gs-h2__fcodo').count() === 1 && /Codocència/.test(await B.locator('li.gs-h2__fcodo').textContent()), 'dins del bloc, la codocència és una sola fila marcada «Codocència»');
    ok(await B.locator('ul.gs-h2__fills > li').count() === 2, 'el bloc té 2 files: la codocència i Tecnologia');
    await p.click('[data-h2="desa"]'); await p.waitForTimeout(200);
    const [dl] = await Promise.all([p.waitForEvent('download'), (async () => { await p.click('[data-h2="exporta"]'); await p.waitForTimeout(150); if (await p.isVisible('[data-h2exp]')) { await p.locator('#gsModalBtns button', { hasText: /^Exporta$/ }).click(); await p.waitForTimeout(200); } if (await p.isVisible('#gsModal')) await p.locator('#gsModalBtns button', { hasText: 'Exporta igualment' }).click(); })()]);
    const J = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
    const bl = J.s0.find((z) => z.tipus === 'bloc_simultani' && z.sessions.some((q) => q.codocencia));
    const q = bl && bl.sessions.find((z) => z.codocencia);
    ok(q && q.codocencia.length === 2 && q.docents.length === 2 && q.codocencia.every((z) => z.docents.length === 1 && z.espai === q.espai), 'exportació: la sessió de codocència porta les dues sessions (un docent cadascuna, la mateixa aula)');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });
  await prova('11 · Arrossegant (PAS 175): la codocència tampoc es desfà en fer el bloc simultani', async () => {
    for (const cas of ['codo sobre targeta', 'targeta sobre codo', 'codo sobre bloc']) {
      const x = await obre(); const p = x.page; await p.waitForSelector('[data-h2="buida"]'); await totAlTaulell(p);
      const T = p.locator('#gsH2Taulell article.is-codo:not(.gs-h2__bloc)', { hasText: 'Tutoria' });
      await T.nth(0).click({ modifiers: ['Control'] }); await T.nth(1).click({ modifiers: ['Control'] }); await p.click('[data-h2="sel-bloc"][data-t="codo"]'); await p.waitForTimeout(150);
      const C = p.locator('#gsH2Taulell article.gs-h2__bloc--codo').first(), BTNx = (t) => p.locator('#gsModalBtns button', { hasText: t });
      const tec = () => p.locator('#gsH2Taulell article[data-h2t]:not(.gs-h2__bloc)', { hasText: 'G1-A-B' }).first();
      const tec2 = () => p.locator('#gsH2Taulell article[data-h2t]:not(.gs-h2__bloc)', { hasText: 'G1-B-B' }).first();
      if (cas === 'codo sobre targeta') { await C.dragTo(tec()); await BTNx(/^Bloc simultani$/).click(); }
      if (cas === 'targeta sobre codo') { await tec().dragTo(C); await BTNx(/^Bloc simultani$/).click(); }
      if (cas === 'codo sobre bloc') {   // primer un bloc Tec G1-A-B + Tec G1-B-B (docents diferents?) i després la codocència a sobre
        await tec().dragTo(tec2()); await BTNx(/^Bloc simultani$/).click(); await p.waitForTimeout(150);
        const B0 = p.locator('#gsH2Taulell article.gs-h2__bloc--manual').first(); await C.dragTo(B0); await BTNx(/^Bloc simultani$/).click(); }
      await p.waitForTimeout(200);
      const B = p.locator('#gsH2Taulell article.gs-h2__bloc--manual', { hasText: 'Tutoria' });
      const t = (await p.textContent('#gsToast').catch(() => '')) || '';
      ok(await B.count() === 1 && await B.locator('li.gs-h2__fcodo').count() === 1, cas + ': el bloc té la codocència sencera (una fila «Codocència») ' + (/Bloc simultani creat/.test(t) ? '' : '[' + t + ']'));
      ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
    }
  });
  await prova('12 · Sessions lectives (PAS 176): les 5 fases, es pot anar a qualsevol i es ressalten les eines', async () => {
    const x = await obre(); const p = x.page; await p.waitForSelector('[data-h2="buida"]');
    ok(await p.locator('[data-h2="fase"]').count() === 6, '6 fases (PAS 184: la 1, Distribució matèries)');
    const noms = await p.$$eval('[data-h2="fase"] b', (L) => L.map((b) => b.firstChild.textContent.trim()));
    ok(noms.join('|') === 'Distribució matèries|Espais|Blocs i codocències|Dies|Itineraris|Exportació', 'noms: ' + noms.join(' · '));
    ok(/^2 · Espais/.test(await p.textContent('.gs-h2__fasep')), 'per defecte, la fase 2 (Espais)');
    await p.click('[data-h2="fase"][data-n="4"]'); await p.waitForTimeout(100);
    ok(await p.$eval('#gsTaula', (t) => t.classList.contains('gs-h2--f4')) && /^5 · Itineraris/.test(await p.textContent('.gs-h2__fasep')), 'directament a la fase 5 · Itineraris (sense passar per les altres)');
    await p.click('[data-h2="fase"][data-n="2"]'); await p.waitForTimeout(100);
    ok(await p.$eval('[data-h2="auto"][data-t="hb"]', (b) => getComputedStyle(b).boxShadow !== 'none'), 'a la fase 2 es ressalten les eines de blocs');
    await totAlTaulell(p);
    ok(/sense espai/.test(await p.textContent('[data-h2="fase"][data-n="1"]')) && /sense bloc/.test(await p.textContent('[data-h2="fase"][data-n="2"]')), 'estat: targetes sense espai i sense bloc');
    // PAS 184: la fase 1 és Distribució matèries (la pestanya «Sessions lectives» continua marcada)
    await p.click('[data-h2="fase"][data-n="0"]'); await p.waitForSelector('[data-h2="ec4-dist"]');
    ok(await p.getAttribute('[data-h2="tab"][data-t="ses"]', 'aria-selected') === 'true' && await p.getAttribute('[data-h2="fase"][data-n="0"]', 'aria-pressed') === 'true' && !(await p.locator('[data-h2="tab"][data-t="materies"]').count()), 'fase 1 · Distribució matèries, dins de Sessions lectives');
    await p.click('[data-h2="fase"][data-n="1"]'); await p.waitForSelector('[data-h2="buida"]');
    ok(/^2 · Espais/.test(await p.textContent('.gs-h2__fasep')), 'i d’allà, al Taulell (fase 2)');
    await p.reload(); await p.waitForSelector('[data-h2="buida"]');
    ok(/^2 · Espais/.test(await p.textContent('.gs-h2__fasep')), 'recorda la fase en tornar a carregar');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });

  await prova('13 · Regles (PAS 176): «Mitja hora de descans»', async () => {
    const x = await obre(); const p = x.page; await p.waitForSelector('[data-h2="buida"]');
    await p.click('[data-h2="tab"][data-t="regles"]'); await p.waitForSelector('input[data-t="mitja_hora_descans_actiu"]');
    ok(!(await p.isChecked('input[data-t="mitja_hora_descans_actiu"]')), 'per defecte, desactivada');
    await p.click('input[data-t="mitja_hora_descans_actiu"]'); await p.click('[data-h2="desa-hor"]'); await p.waitForTimeout(250);
    const d = x.srv.crides.filter((c) => c.accio === 'h2_desa' && c.cos.regles).pop();
    ok(d && d.cos.regles.toves.mitja_hora_descans_actiu === true, 'es desa a regles.toves.mitja_hora_descans_actiu');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });
  await prova('14 · Regles (PAS 177): «classe cada dia» (jornada sencera i tot el professorat) i PDF de les regles', async () => {
    const x = await obre(); const p = x.page; await p.waitForSelector('[data-h2="buida"]');
    await p.click('[data-h2="tab"][data-t="regles"]'); await p.waitForSelector('input[data-t="classe_cada_dia_sencera"]');
    ok(await p.isChecked('input[data-t="classe_cada_dia_sencera"]') && await p.isChecked('input[data-t="classe_cada_dia_tots"]'), 'per defecte, totes dues actives');
    const llista = () => p.textContent('.gs-hor__regles');
    ok(/Tot el professorat fa alguna classe/.test(await llista()), 'a la llista d’obligatòries: tot el professorat');
    await p.click('input[data-t="classe_cada_dia_tots"]'); await p.waitForTimeout(150);
    ok(/Cap docent amb jornada sencera/.test(await llista()) && !/Tot el professorat fa alguna classe/.test(await llista()), 'sense «tot el professorat», hi surt la de jornada sencera (abans de desar)');
    await p.click('input[data-t="mitja_hora_descans_actiu"]'); await p.waitForTimeout(150);
    ok(/Mitja hora de descans/.test(await llista()), 'les opcionals actives també hi surten');
    await p.evaluate(() => { window.__obert = []; window.open = (u) => { window.__obert.push(String(u)); return {}; }; });
    await p.click('[data-a="regles-pdf"]'); await p.waitForFunction(() => window.__obert.length > 0, null, { timeout: 20000 });
    ok(/^blob:/.test(await p.evaluate(() => window.__obert[0])), 'el PDF de les regles s’obre en una pestanya nova');
    await p.click('[data-h2="desa-hor"]'); await p.waitForTimeout(250);
    const d = x.srv.crides.filter((c) => c.accio === 'h2_desa' && c.cos.regles).pop();
    ok(d && d.cos.regles.toves.classe_cada_dia_tots === false && d.cos.regles.toves.classe_cada_dia_sencera !== false, 'es desa (classe_cada_dia_tots = false)');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });
  await prova('15 · Avisos dins la pantalla i comprovació prèvia (PAS 178)', async () => {
    const x = await obre(); const p = x.page; await p.waitForSelector('[data-h2="buida"]'); await p.click('[data-h2="autodesa"]'); await totAlTaulell(p);
    await p.click('[data-h2="fase"][data-n="2"]'); await p.waitForTimeout(100);
    const av = await p.textContent('.gs-h2__avs2');
    ok(/codocència sense «Codocència»/.test(av), 'codocència desfeta (la tutoria de 1r ESO A)');
    ok(/hores B sense bloc/.test(av) && /optativa sense bloc/.test(av), 'hores B i optatives sense bloc');
    ok(/h al Taulell/.test(av), 'hores del grup-classe respecte a les franges');
    ok(await p.locator('.gs-h2__g .gs-h2__gav').count() >= 2, 'al costat de cada grup-classe, el nombre d’avisos (⚠)');
    ok(/\d/.test(await p.textContent('[data-h2="fase"][data-n="2"] .gs-h2__fav')), 'la fase 2 en mostra el nombre');
    // es resolen: la codocència de la tutoria
    const T = p.locator('#gsH2Taulell article.is-codo:not(.gs-h2__bloc)', { hasText: 'Tutoria' });
    await T.nth(0).click({ modifiers: ['Control'] }); await T.nth(1).click({ modifiers: ['Control'] }); await p.click('[data-h2="sel-bloc"][data-t="codo"]'); await p.waitForTimeout(150);
    ok(!/codocència sense «Codocència»/.test(await p.textContent('.gs-h2__avs2')), 'fet el bloc «Codocència», l’avís desapareix');
    // itineraris vinculats amb hores diferents
    await p.click('[data-h2="nou-itin"][data-g="A"]'); await p.click('[data-h2="nou-itin"][data-g="A"]'); await p.waitForTimeout(100);
    await p.click('[data-h2="fase"][data-n="4"]'); await p.waitForTimeout(100);
    ok(/itinerari buit/.test(await p.textContent('.gs-h2__avs2')), 'fase 4: itineraris buits');
    await p.click('[data-h2="fase"][data-n="1"]'); await p.waitForTimeout(100);
    ok(/sense espai/.test(await p.textContent('.gs-h2__avs2')), 'fase 1: targetes sense espai');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });

  await prova('16 · Desament automàtic del Taulell (PAS 178)', async () => {
    const x = await obre(); const p = x.page; await p.waitForSelector('[data-h2="buida"]');
    ok(await p.isChecked('[data-h2="autodesa"]'), 'per defecte, activat');
    const n0 = x.srv.crides.filter((c) => c.accio === 'h2_desa' && c.cos.nivell).length;
    await p.click('[data-h2="buida"]'); await p.waitForTimeout(300);
    ok(await p.isVisible('.gs-c2__brut'), 'just després del canvi: «Canvis sense desar»');
    await p.waitForTimeout(3200);
    ok(x.srv.crides.filter((c) => c.accio === 'h2_desa' && c.cos.nivell).length === n0 + 1, 'uns segons després, es desa sol');
    ok(!(await p.isVisible('.gs-c2__brut')) && /Desat sol a les/.test(await p.textContent('.gs-h2__autoh')), 'i ho diu («Desat sol a les …»)');
    // canvi i, de seguida, canvi de nivell: es desa i es canvia sense preguntar
    await p.locator('#gsH2Taulell article[data-h2t]').first().click({ modifiers: ['Control'] }); await p.click('[data-h2="sel-repo"]'); await p.waitForTimeout(100);
    await p.click('[data-h2="niv"][data-n="2n ESO"]'); await p.waitForTimeout(400);
    ok(!(await p.isVisible('#gsModal')) && (await p.textContent('.gs-c2__nivs .is-on')).trim() === '2n ESO', 'en canviar de nivell, es desa i es canvia (sense avís)');
    ok(x.srv.crides.filter((c) => c.accio === 'h2_desa' && c.cos.nivell === '1r ESO').length === n0 + 2, 'amb els canvis de 1r ESO desats');
    // desactivat: no es desa sol
    await p.click('[data-h2="autodesa"]'); await p.click('[data-h2="buida"]'); await p.waitForTimeout(3200);
    ok(x.srv.crides.filter((c) => c.accio === 'h2_desa' && c.cos.nivell === '2n ESO').length === 0, 'desactivat, no es desa sol');
    await p.reload(); await p.waitForSelector('[data-h2="buida"]');
    ok(!(await p.isChecked('[data-h2="autodesa"]')), 'i es recorda');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });
  await prova('17 · Plantilles per nivell (PAS 178): desar el Taulell en un fitxer i aplicar-lo en un altre curs', async () => {
    const x = await obre(); const p = x.page; await p.waitForSelector('[data-h2="buida"]'); await p.click('[data-h2="autodesa"]'); await totAlTaulell(p);
    // codocència de la tutoria, blocs d'hores B, un itinerari i un espai
    const T = p.locator('#gsH2Taulell article.is-codo:not(.gs-h2__bloc)', { hasText: 'Tutoria' });
    await T.nth(0).click({ modifiers: ['Control'] }); await T.nth(1).click({ modifiers: ['Control'] }); await p.click('[data-h2="sel-bloc"][data-t="codo"]'); await p.waitForTimeout(100);
    await clicAuto(p, 'hb'); await p.waitForTimeout(100);
    await p.click('[data-h2="nou-itin"][data-g="B"]'); await p.waitForTimeout(100);
    const C = p.locator('#gsH2Taulell article[data-h2t]:not(.gs-h2__bloc)').first(); await C.click({ modifiers: ['Control'] });
    await p.click('[data-h2="sel-espai"]'); await p.waitForSelector('#h2EspS'); await p.selectOption('#h2EspS', 'A101'); await p.locator('#gsModalBtns button', { hasText: 'D’acord' }).click(); await p.waitForTimeout(100);
    await p.click('[data-h2="desa"]'); await p.waitForTimeout(200);
    const abans = JSON.parse(JSON.stringify(x.srv.conf.h2['1r ESO']));
    const nb = (E) => Object.values(E.n).filter((z) => z.t === 'bloc').length;
    const [dl] = await Promise.all([p.waitForEvent('download'), menu(p, 'Plantilles').then(() => p.click('[data-h2="plantilla"]'))]);
    const fit = await dl.path(); const J = JSON.parse(require('fs').readFileSync(fit, 'utf8'));
    ok(J.format === 'planificador2-plantilla' && J.nivell === '1r ESO' && Object.keys(J.claus).length > 5 && !Object.values(J.claus).some((c) => /^b:/.test(c)), 'el fitxer identifica les S0 per matèria · agrupament · subgrup (' + Object.values(J.claus)[0] + ')');
    ok(/^plantilla-planificador2-1reso-/.test(dl.suggestedFilename()), 'nom del fitxer: ' + dl.suggestedFilename());
    // «curs nou»: un servidor sense res desat i les S0 amb identificadors diferents (les EC canvien cada curs)
    const s2 = servidor(), C2n = s2.cursos[s2.actual].C2, nouId = (v) => 'N' + v;
    C2n.ec1.forEach((e) => { e.id = nouId(e.id); }); C2n.codo = C2n.codo.map(nouId);
    C2n.ec3.forEach((y3) => { y3.ec2 = nouId(y3.ec2); }); C2n.ec4.forEach((z4) => { z4.ec3 = nouId(z4.ec3); });
    const y = await obre({ srv: s2 }); const q = y.page; await q.waitForSelector('[data-h2="buida"]');
    const [fc] = await Promise.all([q.waitForEvent('filechooser'), menu(q, 'Plantilles').then(() => q.click('[data-h2="aplica-plantilla"]'))]); await fc.setFiles(fit);
    await q.waitForSelector('#gsModal:not([hidden])'); const txt = await q.textContent('#gsModalText');
    ok(/Substitueix el Taulell de 1r ESO/.test(txt) && /codocències/.test(txt), 'abans d’aplicar-la, resum i confirmació');
    await q.locator('#gsModalBtns button', { hasText: /^Aplica$/ }).click(); await q.waitForTimeout(200);
    await q.click('[data-h2="desa"]'); await q.waitForTimeout(250);
    const nou = y.srv.conf.h2['1r ESO'];
    ok(nb(nou) === nb(abans) && nb(nou) > 0, 'els mateixos blocs i codocències (' + nb(nou) + ')');
    ok(Object.values(nou.n).every((z) => (z.fills || [z.de]).every((f) => !/^b:/.test(f) || /^b:N/.test(f))), 'amb les S0 del curs nou (identificadors diferents: b:N…)');
    ok(nou.itin.length === abans.itin.length && Object.values(nou.pos).some((z) => z.espai === 'A101'), 'l’itinerari i l’espai');
    await q.locator('#gsH2Taulell article[data-h2t]').first().waitFor();
    ok(await q.locator('#gsH2Taulell .gs-h2__bloc--codo').count() === 1, 'al Taulell: la codocència de la tutoria');
    // a un altre nivell: avisa que és d'un nivell diferent i que les S0 no hi són
    await q.click('[data-h2="niv"][data-n="2n ESO"]'); await q.waitForTimeout(200);
    const [fc2] = await Promise.all([q.waitForEvent('filechooser'), menu(q, 'Plantilles').then(() => q.click('[data-h2="aplica-plantilla"]'))]); await fc2.setFiles(fit);
    await q.waitForSelector('#gsModal:not([hidden])'); const t2 = await q.textContent('#gsModalText');
    ok(/nivell diferent/.test(t2) && /no hi són/.test(t2), 'en un altre nivell: «nivell diferent» i les S0 que no hi són');
    await q.locator('#gsModalBtns button', { hasText: 'Cancel·la' }).click();
    ok(!x.errors.length && !y.errors.length, 'sense errors de JavaScript ' + x.errors.concat(y.errors).join(' | ')); await y.tanca();
  });
  await prova('18 · Capçalera compacta (PAS 179)', async () => {
    const x = await obre(); const p = x.page; await p.setViewportSize({ width: 1900, height: 1000 }); await p.waitForSelector('[data-h2="buida"]');
    ok(await p.locator('.gs-h2__pest [data-h2="fase"]').count() === 6, 'les fases, a la fila de les seccions');
    ok(await p.locator('.gs-h2__fila2 .gs-h2__fasep').count() === 1 && await p.locator('.gs-h2__fila2 .gs-c2__kpis').count() === 1, 'l’explicació de la fase i els comptadors, a la mateixa fila');
    ok(await p.evaluate(() => { const b = document.querySelector('.gs-h2__barra'), n = b && b.querySelector('.gs-c2__nivs'), d = b && b.querySelector('[data-h2="buida"]'); return !!(n && d && (n.compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING)); }), 'els nivells, a l’esquerra de «Buida repositori»');
    ok(!(await p.isVisible('[data-h2="auto"][data-t="codo"]')), 'els blocs automàtics, plegats en un menú');
    await menu(p, 'Blocs'); ok(await p.isVisible('[data-h2="auto"][data-t="codo"]'), 'el menú s’obre');
    await p.click('.gs-h2__fasep'); ok(!(await p.isVisible('[data-h2="auto"][data-t="codo"]')), 'i es tanca en clicar a fora');
    const top = await p.evaluate(() => document.getElementById('gsH2Taulell').getBoundingClientRect().top - document.querySelector('.gs-h2__pest').getBoundingClientRect().top);
    ok(top < 190, 'el Taulell comença a menys de 190 px de les seccions (' + Math.round(top) + ' px)');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });
  resum();
})();

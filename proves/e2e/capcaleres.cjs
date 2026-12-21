// PAS 180 · Adreça #planificador2 i les mateixes icones i «Desa sol» a Currículum 2, Desiderata 2 i Horaris · editor.
// Dades INVENTADES. Ús: /home/claude/pw.sh proves/e2e/capcaleres.cjs
'use strict';
/* global document */
const { obre, ok, prova, resum, servidor } = require('./entorn.cjs');
const FIX = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'horari-inventat.json'), 'utf8'));
const ICONES = async (p, quins) => {
  const r = {};
  for (const [k, sel] of Object.entries(quins)) { const b = p.locator(sel).first(); r[k] = (await b.count()) ? (await b.innerText()).trim() : '(cap)'; }
  return r;
};

(async () => {
  await prova('1 · L’adreça del Planificador 2 és #planificador2', async () => {
    const x = await obre({ modul: 'planificador2' }); const p = x.page; await p.waitForSelector('[data-h2="buida"]');
    ok(/#planificador2$/.test(p.url()), '#planificador2 obre el Planificador 2');
    await p.goto('http://gestio.prova/gestio/#horaris2'); await p.waitForSelector('[data-h2="buida"]');
    ok(/#planificador2$/.test(p.url()), 'l’adreça antiga (#horaris2) també funciona i passa a #planificador2');
    await p.goto('http://gestio.prova/gestio/#'); await p.waitForSelector('.gs-mod');
    ok(await p.locator('a.gs-mod[href="#planificador2"]').count() === 1 && !(await p.locator('a.gs-mod[href="#horaris2"]').count()), 'a la portada, l’enllaç és #planificador2');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });

  await prova('2 · Currículum 2 i Desiderata 2: ⛶ i ⟳ com al Planificador 2, «Desa sol»', async () => {
    const x = await obre({ modul: 'curriculum2' }); const p = x.page; await p.waitForSelector('[data-c2="actualitza"]');
    const i = await ICONES(p, { max: '#gsEines [data-gsmax]', act: '[data-c2="actualitza"]' });
    ok(i.max === '⛶' && i.act === '⟳', 'Currículum 2: ⛶ i ⟳ (' + JSON.stringify(i) + ')');
    ok(/Actualitza les dades/.test(await p.getAttribute('[data-c2="actualitza"]', 'title')), 'amb el nom al títol');
    ok(await p.locator('[data-gsauto="curriculum2"]').count() === 1 && await p.isChecked('[data-gsauto="curriculum2"]'), '«Desa sol» (activat)');
    const y = await obre({ modul: 'desiderata2' }); const q = y.page; await q.waitForSelector('[data-d2="actualitza"]');
    const j = await ICONES(q, { max: '#gsEines [data-gsmax]', act: '[data-d2="actualitza"]' });
    ok(j.max === '⛶' && j.act === '⟳', 'Desiderata 2: ⛶ i ⟳ (' + JSON.stringify(j) + ')');
    ok(!x.errors.length && !y.errors.length, 'sense errors de JavaScript ' + x.errors.concat(y.errors).join(' | ')); await y.tanca();
  });

  await prova('3 · Horaris · editor: ⛶ ⟳ ↶, Ctrl+Z i «Desa sol»', async () => {
    const srv = servidor(); srv.horariEditor = JSON.parse(JSON.stringify(FIX));
    Object.assign(srv.usuari, { email: 'prova@exemple.cat', nivells: { horaris_editor: 'admin' } });
    const x = await obre({ modul: 'horaris_editor', srv }); const p = x.page; await p.setViewportSize({ width: 1500, height: 1000 });
    await p.waitForSelector('select[data-he="tipus"]');
    const i = await ICONES(p, { max: '#gsEines [data-gsmax]', act: '#gsEines [data-accio="mod-actualitza"]', des: '[data-he="desfes"]' });
    ok(i.max === '⛶' && i.act === '⟳' && i.des === '↶', '⛶ ⟳ ↶ (' + JSON.stringify(i) + ')');
    ok(await p.locator('[data-gsauto="horaris_editor"]').count() === 1 && !(await p.isChecked('[data-gsauto="horaris_editor"]')), '«Desa sol», desactivat per defecte (l’horari el veu tothom)');
    // un moviment directe (sense conflictes) i Ctrl+Z
    await p.selectOption('select[data-he="tipus"]', 'guardies'); await p.waitForTimeout(200);
    const fet = async () => { const dies = ['dilluns', 'dimarts', 'dimecres', 'dijous', 'divendres'], fr = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6'];
      for (let k = 0; k < 40; k++) { const G = p.locator('.gs-he__g[data-u]'); await G.nth((k * 3) % (await G.count())).dragTo(p.locator('td[data-pos="' + dies[k % 5] + '|' + fr[(k * 5) % 6] + '"]').first());
        await p.waitForTimeout(250); if (await p.isVisible('#gsModal')) { const m = p.locator('#gsModalBtns button', { hasText: 'Mou igualment' }); if (await m.count()) await m.click(); else { await p.locator('#gsModalBtns button', { hasText: 'Cancel·la' }).click(); continue; } await p.waitForTimeout(200); }
        if (await p.locator('[data-he="desa"]:not([disabled])').count()) return true; } return false; };
    ok(await fet(), 'un moviment directe deixa canvis sense desar');
    await p.locator('#gsTaula').click({ position: { x: 5, y: 5 } }).catch(() => {}); await p.keyboard.press('Control+z'); await p.waitForTimeout(200);
    ok(await p.locator('[data-he="desa"][disabled]').count() === 1, 'Ctrl+Z el desfà');
    await p.click('[data-gsauto="horaris_editor"]'); await p.waitForTimeout(100);
    ok(await fet(), 'un altre moviment');
    await p.waitForTimeout(4000);
    ok(srv.desatsHE === 1 && await p.locator('[data-he="desa"][disabled]').count() === 1, 'amb «Desa sol», es desa uns segons després (' + srv.desatsHE + ')');
    ok(/Desat sol a les/.test(await p.textContent('.gs-auto__h')), '«Desat sol a les …»');
    await p.reload(); await p.waitForSelector('select[data-he="tipus"]');
    ok(await p.isChecked('[data-gsauto="horaris_editor"]'), 'i es recorda');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });
  resum();
})();

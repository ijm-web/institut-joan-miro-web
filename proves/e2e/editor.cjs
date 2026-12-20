// PAS 177 · Horaris · editor: l'assistent de moviments s'obre de seguida i els clics a dins no tornen a cercar.
// Horari INVENTAT (proves/e2e/horari-inventat.json: l'escola d'exemple del generador). Ús: /home/claude/pw.sh proves/e2e/editor.cjs
'use strict';
/* global document */
const { obre, ok, prova, resum, servidor } = require('./entorn.cjs');
const FIX = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'horari-inventat.json'), 'utf8'));

async function editor() {
  const srv = servidor(); srv.horariEditor = JSON.parse(JSON.stringify(FIX));
  Object.assign(srv.usuari, { email: 'prova@exemple.cat', nivells: { horaris_editor: 'admin' } });
  const x = await obre({ modul: 'horaris_editor', srv }); await x.page.setViewportSize({ width: 1500, height: 1000 });
  await x.page.waitForSelector('select[data-he="tipus"]'); return x;
}
// mou guàrdies fins que surt l'assistent amb solucions
async function obreAssistent(p) {
  await p.selectOption('select[data-he="tipus"]', 'guardies'); await p.waitForTimeout(200);
  const dies = ['dilluns', 'dimarts', 'dimecres', 'dijous', 'divendres'], fr = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6'];
  for (let i = 0; i < 40; i++) {
    const G = p.locator('.gs-he__g[data-u]'), n = await G.count(); const g = G.nth((i * 5) % n);
    const t0 = Date.now(); await g.dragTo(p.locator('td[data-pos="' + dies[i % 5] + '|' + fr[(i * 7) % 6] + '"]').first());
    const vis = await p.waitForSelector('#gsModal:not([hidden]) #gsHeSol', { timeout: 1500 }).then(() => true).catch(() => false);
    if (!vis) { if (await p.locator('[data-he="desfes"]').count()) await p.click('[data-he="desfes"]').catch(() => {}); continue; }
    const tObre = Date.now() - t0;
    await p.waitForFunction(() => !/Cercant/.test(document.getElementById('gsHeSol').textContent) && document.getElementById('gsHeSol').textContent.length > 0, null, { timeout: 20000 });
    if (await p.locator('#gsHeSol [data-pas]').count() >= 2) return tObre;
    await p.locator('#gsModalBtns button', { hasText: 'Cancel·la' }).click(); await p.waitForTimeout(80);
  }
  return -1;
}

(async () => {
  await prova('1 · L’assistent s’obre de seguida i els clics no tornen a cercar', async () => {
    const x = await editor(); const p = x.page;
    const t = await obreAssistent(p);
    ok(t >= 0, 'una guàrdia moguda obre l’assistent amb solucions');
    ok(t < 1500, 'l’assistent s’obre en menys d’1,5 s (' + t + ' ms)');
    // instrumentació: es compten les cerques (cada cerca escriu «Cercant solucions…»)
    await p.evaluate(() => { window.__cerques = 0; new MutationObserver(() => { if (document.querySelector('#gsHeSol .gs-he__cerca')) window.__cerques++; }).observe(document.getElementById('gsHeSol'), { childList: true, subtree: true }); });
    const abans = await p.textContent('#gsHeSol');
    await p.locator('#gsHeSol [data-pas]').nth(1).click(); await p.waitForTimeout(150);
    const r = p.locator('#gsHeSol input[name="gsHeSol"]'); if (await r.count() > 1) { await r.nth(1).check(); await p.waitForTimeout(150); }
    ok(await p.evaluate(() => window.__cerques) === 0, 'clicar un pas o una altra solució no torna a cercar');
    ok((await p.textContent('#gsHeSol')).replace(/\s+/g, '').length >= abans.replace(/\s+/g, '').length - 5, 'les solucions continuen a la llista');
    await p.selectOption('#gsHeMax', '2'); await p.waitForTimeout(50);
    ok(await p.evaluate(() => window.__cerques) === 1, 'canviar el màxim de moviments sí que torna a cercar («Cercant solucions…»)');
    await p.waitForFunction(() => !/Cercant/.test(document.getElementById('gsHeSol').textContent), null, { timeout: 20000 });
    ok(/Solucions|Cap solució/.test(await p.textContent('#gsHeSol')), 'i mostra el resultat');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });
  resum();
})();

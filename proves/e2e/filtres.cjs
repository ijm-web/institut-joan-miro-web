// Proves e2e dels filtres de capçalera de les graelles (desplegable de valors). Ús: vegeu README.md
'use strict';
/* global document */   // dins de page.evaluate (s'executa al navegador)
const { obre, ok, prova, resum } = require('./entorn.cjs');

(async () => {
  for (const [w, h] of [[1280, 720], [1600, 900], [800, 950], [1100, 520]]) {
    await prova('Desplegable del filtre dins de la finestra (' + w + '×' + h + ')', async () => {
      const x = await obre({ modul: 'pas', amplada: w, alcada: h }); const p = x.page;
      await p.waitForSelector('.tabulator .gs-filtre__embut');
      const emb = p.locator('.tabulator-col', { hasText: 'Grup-Classe' }).locator('.gs-filtre__embut');
      await emb.scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 3)); await emb.click();
      const r = await p.evaluate(() => { const q = document.querySelector('.gs-popover'), b = q.querySelector('.gs-popover__btns').getBoundingClientRect(), c = q.getBoundingClientRect();
        return { top: c.top, bottom: b.bottom, vh: document.documentElement.clientHeight }; });
      ok(r.top >= 0 && r.bottom <= r.vh, 'el desplegable i els botons hi caben (de ' + Math.round(r.top) + ' a ' + Math.round(r.bottom) + ' px; finestra ' + r.vh + ')');
      await p.click('.gs-popover [data-b="cap"]'); await p.click('.gs-popover label >> nth=0'); await p.click('.gs-popover [data-b="ok"]');
      ok(await p.locator('.tabulator-row').count() === 1, 'Accepta funciona (1 fila)');
      await p.setViewportSize({ width: w, height: 420 }); await emb.click(); await p.waitForTimeout(100);
      const r2 = await p.evaluate(() => { const q = document.querySelector('.gs-popover'), b = q.querySelector('.gs-popover__btns').getBoundingClientRect(); return { top: q.getBoundingClientRect().top, bottom: b.bottom, vh: document.documentElement.clientHeight }; });
      ok(r2.top >= 0 && r2.bottom <= r2.vh, 'amb la finestra baixa (420 px), també (de ' + Math.round(r2.top) + ' a ' + Math.round(r2.bottom) + ')');
      ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
    });
  }
  resum();
})();

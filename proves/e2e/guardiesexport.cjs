// PAS 197 · Exportació per al motor d'uns quants nivells: hi van TOTS els docents amb guàrdies, també els que no fan classe als
// nivells exportats (si no, el Generador comptava menys guàrdies que el Planificador). Dades INVENTADES.
'use strict';
const fs = require('fs');
const { obre, ok, prova, resum, servidor } = require('./entorn.cjs');
const BTN = (p, t) => p.locator('#gsModalBtns button', { hasText: t });
const G = { P01: { o: 2, b: 0, p: 1 }, P05: { o: 1, b: 1, p: 0 }, P12: { o: 3, b: 0, p: 1 } };
const suma = (docs, t) => Object.values(docs).reduce((s, d) => s + Number((d.guardies || {})[t] || 0), 0);
(async () => {
  await prova('1 · Exportació només de 1r ESO amb les guàrdies de tot el professorat', async () => {
    const srv = servidor(); srv.conf.h2_prof = {}; Object.keys(G).forEach((k) => { srv.conf.h2_prof[k] = { guardies: G[k] }; });
    const x = await obre({ srv }); const p = x.page; await p.waitForSelector('[data-h2="buida"]');
    const [dl] = await Promise.all([p.waitForEvent('download'), (async () => { await p.click('[data-h2="exporta"]'); await p.waitForTimeout(150);
      if (await p.isVisible('[data-h2exp]')) { for (const n of ['1r ESO', '2n ESO', '3r ESO', '4t ESO', '1r BAT', '2n BAT']) { const c = p.locator('[data-h2exp="' + n + '"]'); if (await c.count() && (await c.isChecked()) !== (n === '1r ESO')) await c.click(); } await BTN(p, /^Exporta$/).click(); await p.waitForTimeout(200); }
      if (await p.isVisible('#gsModal')) await BTN(p, 'Exporta igualment').click(); })()]);
    const J = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    const amb = J.s0.map((s) => s.docents || []).flat();
    ok(J.filtre && J.filtre.nivells.join() === '1r ESO', 'exportació només de 1r ESO');
    ok(!amb.includes('P12') && J.docents.P12 && J.docents.P12.guardies.o === 3, 'P12 no fa classe a 1r ESO però hi és, amb les seves guàrdies');
    ok(suma(J.docents, 'o') === 6 && suma(J.docents, 'b') === 1 && suma(J.docents, 'p') === 2, 'les guàrdies de l’exportació = les del Planificador (6 · 1 · 2)');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  resum();
})();

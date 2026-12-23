// PAS 188 · Currículum 2 amb 8 fases: la 2 (Agrupaments) es parteix en 2 Agrupaments i 3 Matèria-Agrupament (EC1).
// Migració de l'estat de les fases (c2_fases, v 142 → 188) amb les funcions REALS del Code.gs (simulador gas.cjs).
// Ús: node proves/gas/c2-fases.cjs
'use strict';
const { carrega } = require('./gas.cjs');
let n = 0, ko = 0;
const ok = (c, t) => { n++; if (!c) ko++; console.log((c ? '  ✓ ' : '  ✗ ') + t); };
const sec = (t) => console.log('• ' + t);
const G = carrega({ ara: '2026-12-23 10:00:00' }), F = G.f, ss = { getSheetByName: (nom) => G.fulls[nom] || null };
const posa = (o) => { const sh = G.fulls.config; for (let i = sh.v.length - 1; i > 0; i--) if (sh.v[i][0] === 'c2_fases') sh.v.splice(i, 1); sh.appendRow(['c2_fases', JSON.stringify(o), '']); };

sec('Constants');
ok(JSON.stringify(F.C2_FASES_) === '[1,2,3,4,5,6,7,8]', '8 fases');
ok(F.C2_F_.agr === 2 && F.C2_F_.ec1 === 3 && F.C2_F_.codo === 4 && F.C2_F_.esp === 5 && F.C2_F_.ofe === 6 && F.C2_F_.rep === 7 && F.C2_F_.g7 === 8, 'números per nom (agr 2, ec1 3 … g7 8)');

sec('Migració des del PAS 142 (7 fases)');
posa({ v: 142, 1: 'tancada', 2: 'tancada', 3: 'tancada', 4: 'tancada', 5: 'tancada', 6: 'oberta', 7: 'oberta' });
let f = F.c2Fases_(ss);
ok(f[1] === 'tancada' && f[2] === 'tancada' && f[3] === 'tancada', 'la 2 tancada → 2 i 3 tancades');
ok(f[4] === 'tancada' && f[5] === 'tancada' && f[6] === 'tancada' && f[7] === 'oberta' && f[8] === 'oberta', 'les altres es desplacen (+1): codocències 4, especialitats 5, hores 6, tauler 7, grups 8');
posa({ v: 142, 1: 'tancada', 2: 'oberta', 3: 'oberta' });
f = F.c2Fases_(ss);
ok(f[1] === 'tancada' && f[2] === 'oberta' && f[3] === 'oberta' && f[4] === 'oberta' && f[8] === 'oberta', 'la 2 oberta → 2 i 3 obertes');

sec('Ja migrat (v 188): no es torna a desplaçar');
F.c2DesaFases_(ss, { 1: 'tancada', 2: 'tancada', 3: 'oberta', 4: 'oberta', 5: 'oberta', 6: 'oberta', 7: 'oberta', 8: 'oberta' });
ok(JSON.parse(G.files('config').find((r) => r.clau === 'c2_fases').valor).v === 188, 'es desa amb v 188');
f = F.c2Fases_(ss);
ok(f[2] === 'tancada' && f[3] === 'oberta', 'llegit tal com és (2 tancada, 3 oberta)');

console.log('\n' + (n - ko) + ' correctes, ' + ko + ' errors'); process.exit(ko ? 1 : 0);

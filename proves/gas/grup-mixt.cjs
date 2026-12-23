// PAS 190 · GRUP MIXT ENTRE NIVELLS: subgrups ESO-BAT amb grups-classe de diversos nivells (funcions REALS del Code.gs).
// Dades INVENTADES. Ús: node proves/gas/grup-mixt.cjs
'use strict';
const { carrega } = require('./gas.cjs');
let n = 0, ko = 0;
const ok = (c, t) => { n++; if (!c) ko++; console.log((c ? '  ✓ ' : '  ✗ ') + t); };
const sec = (t) => console.log('• ' + t);
const F = carrega({ ara: '2026-12-23 10:00:00' }).f;
const gcs = []; F.NIVELLS_ESO.concat(F.NIVELLS_BAT).forEach((nv) => ['A', 'B', 'C'].forEach((l) => gcs.push({ id: 'G-' + nv + l, nivell: nv, tipus: 'grup_classe', nom: l, clau: '', grups: [], itineraris: [] })));
const mixt = (grups) => gcs.concat([{ id: 'SMX', nivell: 'ESO-BAT', tipus: 'diversitat', nom: 'GM 1A-2C', clau: '', grups, itineraris: [] }]);

sec('Noms dels grups-classe');
ok(F.c2GcMixt_('1r eso a') === '1r ESO A' && F.c2GcMixt_(' 2n ESO  c ') === '2n ESO C' && F.c2GcMixt_('1r BAT B') === '1r BAT B', 'es normalitzen (nivell + lletra)');
ok(F.c2PartGcMixt_('5è ESO A') === null && F.c2PartGcMixt_('1r ESO') === null, 'un nivell desconegut o sense lletra no és cap grup-classe');

sec('Validació (fase 2)');
ok(F.c2ValidaAgr_(mixt(['1r ESO A', '2n ESO C']), []).length === 0, 'grup mixt amb 1r ESO A i 2n ESO C: correcte');
ok(F.c2ValidaAgr_(mixt([]), []).length === 0, 'un subgrup ESO-BAT sense grups-classe (Atenció individual) continua sent correcte');
const e = F.c2ValidaAgr_(mixt(['1r ESO A', '2n ESO F']), []);
ok(e.length === 1 && /2n ESO F no existeix/.test(e[0]), 'un grup-classe que no existeix: error (' + e.join(' | ') + ')');

console.log('\n' + (n - ko) + ' correctes, ' + ko + ' errors'); process.exit(ko ? 1 : 0);

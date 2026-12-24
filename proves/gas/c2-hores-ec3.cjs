// PAS 191 · Currículum 2: una EC3 sense dividir pren sempre les hores de la fase 3 (que surten de la fase 1); només les parts
// fetes amb les tisores conserven les seves. Funcions REALS del Code.gs (simulador gas.cjs), dades INVENTADES.
// Ús: node proves/gas/c2-hores-ec3.cjs
'use strict';
const { carrega } = require('./gas.cjs');
let n = 0, ko = 0;
const ok = (c, t) => { n++; if (!c) ko++; console.log((c ? '  ✓ ' : '  ✗ ') + t); };
const G = carrega({ ara: '2026-12-24 08:00:00' }), F = G.f, ss = G.ss;
const CAP = { c2_materies: ['id', 'nivell', 'materia', 'tipus', 'hores_a', 'hores_b', 'especialitat_propia', 'clau_clickedu', 'origen', 'observacions', 'ordre'],
  c2_agrupaments: ['id', 'nivell', 'tipus', 'nom', 'clau_clickedu', 'grups_classe', 'itineraris', 'ordre'], c2_ec1_agr: ['id', 'id_ec0', 'id_agr', 'part', 'hores'],
  c2_ec3_esp: ['id_ec2', 'sub', 'hores', 'especialitat', 'separat', 'observacions'] };
const posa = (nom, cap, files) => { const sh = G.fulls[nom] || ss.insertSheet(nom); sh.appendRow(cap); files.forEach((r) => sh.appendRow(cap.map((c) => (r[c] === undefined ? '' : r[c])))); };
posa('c2_materies', CAP.c2_materies, [{ id: 'M1', nivell: 'ESO-BAT', materia: 'Lectura (grup mixt)', tipus: 'diversitat', hores_a: 1, hores_b: 0, especialitat_propia: 'Orientació' },
  { id: 'M2', nivell: 'ESO-BAT', materia: 'Projecte (grup mixt)', tipus: 'diversitat', hores_a: 2, hores_b: 0, especialitat_propia: 'Orientació' }]);
posa('c2_agrupaments', CAP.c2_agrupaments, [{ id: 'S1', nivell: 'ESO-BAT', tipus: 'diversitat', nom: 'GR12', grups_classe: '1r ESO A|2n ESO C' }]);
posa('c2_ec1_agr', CAP.c2_ec1_agr, [{ id: 'E1', id_ec0: 'M1', id_agr: 'S1', part: 'A', hores: 1 }, { id: 'E2', id_ec0: 'M2', id_agr: 'S1', part: 'A', hores: 2 }]);
// EC3 desades amb hores antigues: la de Lectura sense dividir (2 h); la de Projecte dividida en dues parts (2 + 1 = 3 h)
posa('c2_ec3_esp', CAP.c2_ec3_esp, [{ id_ec2: 'E1', sub: '', hores: 2, especialitat: 'Orientació' },
  { id_ec2: 'E2', sub: 'S1', hores: 2, especialitat: 'Orientació' }, { id_ec2: 'E2', sub: 'S2', hores: 1, especialitat: 'Orientació' }]);
const D = F.c2Llegeix_(ss), e1 = D.ec3.filter((x) => x.ec2 === 'E1'), e2 = D.ec3.filter((x) => x.ec2 === 'E2');
console.log('• Lectura·GR12 sense dividir');
ok(e1.length === 1 && e1[0].hores === 1, 'pren l’hora de la fase 3 (1 h), no la desada (2 h)');
console.log('• Projecte·GR12 dividit amb ✂');
ok(e2.length === 2 && e2[0].hores + e2[1].hores === 3, 'les parts conserven les seves hores (2 + 1)');
const err = F.c2ValidaEc3_(D.ec3, D, [], true);
ok(err.length === 1 && /Projecte \(grup mixt\) · GR12: les parts \(✂\) sumen 3 h i la matèria en té 2 \(fases 1 i 3\)/.test(err[0]), 'l’únic avís és el de les parts, amb el text nou (' + err.join(' | ') + ')');
console.log('\n' + (n - ko) + ' correctes, ' + ko + ' errors'); process.exit(ko ? 1 : 0);

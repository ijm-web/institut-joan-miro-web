// PAS 205 · Codocència parcial: la ② (2n docent) només té les hores de codocència (c2_ec2_codo › hores); la ① les té totes.
// Funcions REALS del Code.gs (simulador gas.cjs), dades INVENTADES. Ús: node proves/gas/c2-codo-parcial.cjs
'use strict';
const { carrega } = require('./gas.cjs');
let n = 0, ko = 0;
const ok = (c, t) => { n++; if (!c) ko++; console.log((c ? '  ✓ ' : '  ✗ ') + t); };
const G = carrega({ ara: '2026-12-26 10:00:00' }), F = G.f, ss = G.ss;
const posa = (nom, cap, files) => { const sh = G.fulls[nom] || ss.insertSheet(nom); sh.appendRow(cap); files.forEach((r) => sh.appendRow(cap.map((c) => (r[c] === undefined ? '' : r[c])))); };
posa('c2_materies', ['id', 'nivell', 'materia', 'tipus', 'hores_a', 'hores_b', 'especialitat_propia'], [{ id: 'M1', nivell: '4t ESO', materia: 'Llengua prova', tipus: 'comuna', hores_a: 3, especialitat_propia: 'Català' },
  { id: 'M2', nivell: '4t ESO', materia: 'Tutoria', tipus: 'comuna', hores_a: 1, especialitat_propia: 'Orientació' }]);
posa('c2_agrupaments', ['id', 'nivell', 'tipus', 'nom', 'grups_classe'], [{ id: 'S1', nivell: '4t ESO', tipus: 'diversitat', nom: 'AB-DIV', grups_classe: 'A|B' }, { id: 'G1', nivell: '4t ESO', tipus: 'grup_classe', nom: 'A' }]);
posa('c2_ec1_agr', ['id', 'id_ec0', 'id_agr', 'part', 'hores'], [{ id: 'E1', id_ec0: 'M1', id_agr: 'S1', part: 'A', hores: 3 }, { id: 'E2', id_ec0: 'M2', id_agr: 'G1', part: 'A', hores: 1 }]);
posa('c2_ec2_codo', ['id_ec1', 'docents', 'hores'], [{ id_ec1: 'E1', docents: 2, hores: 1 }, { id_ec1: 'E2', docents: 2, hores: '' }]);
const D = F.c2Llegeix_(ss), e2 = (id) => D.ec2.filter((x) => x.id === id)[0], e3 = (id) => D.ec3.filter((x) => x.ec2 === id);
console.log('• Codocència parcial (1 de 3 h)');
ok(e2('E1').hores === 3 && e2('E1~2').hores === 1 && e2('E1~2').parcial === true, 'EC2: la ① 3 h, la ② 1 h (parcial)');
ok(e3('E1~2').length === 1 && e3('E1~2')[0].hores === 1 && e3('E1')[0].hores === 3, 'EC3 (Especialitats): la ② 1 h, la ① 3 h');
ok(D.codo_h.E1 === 1 && D.codo_h.E2 === undefined, 'codo_h només per a les parcials');
console.log('• Codocència sencera');
ok(e2('E2~2').hores === 1 && !e2('E2~2').parcial, 'Tutoria: la ② té totes les hores');
console.log('• Parts (✂) de la ②');
const err = F.c2ValidaEc3_([{ ec2: 'E1', sub: '', hores: 3, especialitat: 'Català' }, { ec2: 'E1~2', sub: 'S1', hores: 1, especialitat: 'Català' }, { ec2: 'E1~2', sub: 'S2', hores: 1, especialitat: 'Català' },
  { ec2: 'E2', sub: '', hores: 1, especialitat: 'Orientació' }, { ec2: 'E2~2', sub: '', hores: 1, especialitat: 'Orientació' }], D, []);
ok(err.length === 1 && /codocència 2: les parts \(✂\) sumen 2 h i la codocència parcial en té 1/.test(err[0]), 'les parts de la ② es comparen amb les seves hores (' + err.join(' | ') + ')');
console.log('\n' + (n - ko) + ' correctes, ' + ko + ' errors'); process.exit(ko ? 1 : 0);

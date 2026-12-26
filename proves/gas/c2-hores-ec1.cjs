// PAS 203 · Currículum 2: les hores de cada associació matèria-agrupament (EC1, fase 3) surten SEMPRE de la fase 1 (les desades
// no compten), i per tant també les d'Especialitats (EC3). Funcions REALS del Code.gs (simulador gas.cjs), dades INVENTADES.
// Ús: node proves/gas/c2-hores-ec1.cjs
'use strict';
const { carrega } = require('./gas.cjs');
let n = 0, ko = 0;
const ok = (c, t) => { n++; if (!c) ko++; console.log((c ? '  ✓ ' : '  ✗ ') + t); };
const G = carrega({ ara: '2026-12-26 08:00:00' }), F = G.f, ss = G.ss;
const CAP = { c2_materies: ['id', 'nivell', 'materia', 'tipus', 'hores_a', 'hores_b', 'especialitat_propia', 'clau_clickedu', 'origen', 'observacions', 'ordre'],
  c2_agrupaments: ['id', 'nivell', 'tipus', 'nom', 'clau_clickedu', 'grups_classe', 'itineraris', 'ordre'], c2_ec1_agr: ['id', 'id_ec0', 'id_agr', 'part', 'hores'] };
const posa = (nom, cap, files) => { const sh = G.fulls[nom] || ss.insertSheet(nom); sh.appendRow(cap); files.forEach((r) => sh.appendRow(cap.map((c) => (r[c] === undefined ? '' : r[c])))); };
posa('c2_materies', CAP.c2_materies, [{ id: 'M1', nivell: 'ESO-BAT', materia: 'Aula d’acollida', tipus: 'diversitat', hores_a: 14, hores_b: 0, especialitat_propia: 'Orientació' },
  { id: 'M2', nivell: '1r ESO', materia: 'Anglès', tipus: 'comuna', hores_a: 2, hores_b: 2, especialitat_propia: 'Anglès' },
  { id: 'M3', nivell: '1r ESO', materia: 'Tecnologia', tipus: 'comuna', hores_a: 1, hores_b: 3, especialitat_propia: 'Tecnologia' },
  { id: 'M4', nivell: '1r ESO', materia: 'Optativa buida', tipus: 'optativa', hores_a: 2, hores_b: 0, especialitat_propia: 'Música' }]);
posa('c2_agrupaments', CAP.c2_agrupaments, [{ id: 'S1', nivell: 'ESO-BAT', tipus: 'diversitat', nom: 'X' }, { id: 'G1', nivell: '1r ESO', tipus: 'grup_classe', nom: 'A' },
  { id: 'B1', nivell: '1r ESO', tipus: 'hores_b', nom: '1r ESO A_G1', grups_classe: 'A' }, { id: 'B2', nivell: '1r ESO', tipus: 'hores_b', nom: '1r ESO A_G2', grups_classe: 'A' },
  { id: 'G2', nivell: '1r ESO', tipus: 'grup_classe', nom: 'B' }, { id: 'BU', nivell: '1r ESO', tipus: 'buit', nom: 'Buit' }]);
posa('c2_ec1_agr', CAP.c2_ec1_agr, [{ id: 'E1', id_ec0: 'M1', id_agr: 'S1', part: 'A', hores: 18 },
  { id: 'E2', id_ec0: 'M2', id_agr: 'G1', part: 'A', hores: 2 }, { id: 'E3', id_ec0: 'M2', id_agr: 'B1', part: 'B', hores: 2 }, { id: 'E4', id_ec0: 'M2', id_agr: 'B2', part: 'B', hores: 2 },
  { id: 'E5', id_ec0: 'M3', id_agr: 'G2', part: 'B', hores: 9 }, { id: 'E6', id_ec0: 'M4', id_agr: 'BU', part: 'A', hores: 0 }]);
const D = F.c2Llegeix_(ss), h = (id) => D.ec1.filter((x) => x.id === id)[0].hores, h3 = (id) => D.ec3.filter((x) => x.ec2 === id)[0].hores;
console.log('• Hores de l’EC1 (fase 3) = les de la fase 1');
ok(h('E1') === 14 && h3('E1') === 14, 'Acollida: 14 h (no les 18 desades), també a Especialitats');
ok(h('E2') === 2, 'Anglès 1r ESO A (part A): 2 h');
ok(h('E3') === 1 && h('E4') === 1, 'Anglès 1r ESO A_G1 i A_G2 (part B): 1 h cadascun (2 h B repartides)');
ok(h('E5') === 3, 'Tecnologia part B al grup-classe B (sense subgrups d’hores B): 3 h');
ok(h('E6') === 2, 'el Buit: les hores de la matèria');
console.log('\n' + (n - ko) + ' correctes, ' + ko + ' errors'); process.exit(ko ? 1 : 0);

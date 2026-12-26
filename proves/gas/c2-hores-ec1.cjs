// PAS 202 · Currículum 2: en desar les matèries (fase 1) amb unes hores noves, les associacions matèria-agrupament (EC1, fase 3)
// que tenien les hores d'abans passen a les noves (i, per tant, Especialitats també). Funcions REALS del Code.gs, dades INVENTADES.
// Ús: node proves/gas/c2-hores-ec1.cjs
'use strict';
const { carrega } = require('./gas.cjs');
let n = 0, ko = 0;
const ok = (c, t) => { n++; if (!c) ko++; console.log((c ? '  ✓ ' : '  ✗ ') + t); };
const G = carrega({ ara: '2026-12-26 08:00:00' }), F = G.f, ss = G.ss;
const CAP = { c2_materies: ['id', 'nivell', 'materia', 'tipus', 'hores_a', 'hores_b', 'especialitat_propia', 'clau_clickedu', 'origen', 'observacions', 'ordre'],
  c2_agrupaments: ['id', 'nivell', 'tipus', 'nom', 'clau_clickedu', 'grups_classe', 'itineraris', 'ordre'], c2_ec1_agr: ['id', 'id_ec0', 'id_agr', 'part', 'hores'] };
const posa = (nom, cap, files) => { const sh = G.fulls[nom] || ss.insertSheet(nom); sh.appendRow(cap); files.forEach((r) => sh.appendRow(cap.map((c) => (r[c] === undefined ? '' : r[c])))); };
const MAT = [{ id: 'M1', nivell: 'ESO-BAT', materia: 'Aula d’acollida', tipus: 'diversitat', hores_a: 18, hores_b: 0, especialitat_propia: 'Orientació' },
  { id: 'M2', nivell: '1r ESO', materia: 'Tecnologia', tipus: 'comuna', hores_a: 1, hores_b: 2, especialitat_propia: 'Tecnologia' },
  { id: 'M3', nivell: '1r ESO', materia: 'Música', tipus: 'comuna', hores_a: 2, hores_b: 0, especialitat_propia: 'Música' }];
posa('c2_materies', CAP.c2_materies, MAT);
posa('c2_agrupaments', CAP.c2_agrupaments, [{ id: 'S1', nivell: 'ESO-BAT', tipus: 'diversitat', nom: 'X' }, { id: 'G1', nivell: '1r ESO', tipus: 'grup_classe', nom: 'A' },
  { id: 'S2', nivell: '1r ESO', tipus: 'hores_b', nom: 'A_G1' }]);
posa('c2_ec1_agr', CAP.c2_ec1_agr, [{ id: 'E1', id_ec0: 'M1', id_agr: 'S1', part: 'A', hores: 18 }, { id: 'E2', id_ec0: 'M2', id_agr: 'G1', part: 'A', hores: 1 },
  { id: 'E3', id_ec0: 'M2', id_agr: 'S2', part: 'B', hores: 2 }, { id: 'E4', id_ec0: 'M3', id_agr: 'G1', part: 'A', hores: 3 }]);
const D0 = F.c2Llegeix_(ss);
const nous = MAT.map((m) => Object.assign({}, m, m.id === 'M1' ? { hores_a: 14 } : m.id === 'M2' ? { hores_b: 3 } : m.id === 'M3' ? { hores_a: 1 } : {}));
F.c2Escriu_(ss, 'c2_materies', CAP.c2_materies, nous, 'prova@exemple.cat');   // com c2_materies_desa
const r = F.c2SincEc1_(ss, D0, nous, 'prova@exemple.cat');
const D = F.c2Llegeix_(ss), h = (id) => D.ec1.filter((x) => x.id === id)[0].hores, h3 = (id) => D.ec3.filter((x) => x.ec2 === id)[0].hores;
console.log('• Hores canviades a la fase 1');
ok(h('E1') === 14 && h3('E1') === 14, 'Acollida: 18 h → 14 h a l’EC1 i a Especialitats (EC3)');
ok(h('E3') === 3 && h('E2') === 1, 'Tecnologia: la part B (2 → 3 h) canvia i la part A (1 h) no');
console.log('• Hores diferents a propòsit');
ok(h('E4') === 3, 'Música: l’EC1 tenia 3 h (no les 2 d’abans): no es toca');
ok(r.fetes === 2 && r.diferents === 1, 'compte: 2 actualitzades i 1 diferent (' + JSON.stringify(r) + ')');
console.log('\n' + (n - ko) + ' correctes, ' + ko + ' errors'); process.exit(ko ? 1 : 0);

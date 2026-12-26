// PAS 196 · Taulell de regles del Planificador 2: Code.gs el desa net (columnes permeses, valors dins del rang).
// Funció REAL del Code.gs (simulador gas.cjs), dades INVENTADES. Ús: node proves/gas/taulell-regles.cjs
'use strict';
const { carrega } = require('./gas.cjs');
let n = 0, ko = 0;
const ok = (c, t) => { n++; if (!c) ko++; console.log((c ? '  ✓ ' : '  ✗ ') + t); };
const G = carrega({ ara: '2026-12-25 08:00:00' }), F = G.f;
const T = F.c2TauNet_({ versio: 1, migrat: true, regles: [
  { id: 'forats', col: 'flexible', limit: 2.7, marge: 150, mitjana: '2.5', pes: 12 },
  { id: 'max_diaria', col: 'obligatoria', limit: 6, pes: 3 },
  { id: 'classe_cada_dia', col: 'obligatoria', qui: 'altres' },
  { id: 'mates_pati', col: 'flexible', marge: 10, ultima: 1, pes: 4 },
  { id: 'inventada', col: 'tova' }, { id: 'forats', col: 'tova' }] });
const r = (id) => T.regles.filter((x) => x.id === id)[0];
console.log('• Valors i columnes');
ok(r('forats').col === 'flexible' && r('forats').limit === 2.5 && r('forats').marge === 100 && r('forats').mitjana === 2.5 && r('forats').pes === 10, 'Forats: límit de 0,5 en 0,5, marge ≤ 100 %, pes ≤ 10');
ok(r('max_diaria').col === null, 'Ocupació diària no pot ser obligatòria: al repositori');
ok(r('classe_cada_dia').qui === 'tots' && r('mates_pati').ultima === true, 'opcions: «qui» i «13:45»');
console.log('• Regles');
ok(T.regles.length === 10 && !T.regles.some((x) => x.id === 'inventada') && T.regles.filter((x) => x.id === 'forats').length === 1, 'les 10 del catàleg, sense desconegudes ni repetides');
ok(r('aula').col === null && r('aula').pes === 3, 'les que no hi eren, al repositori amb els valors per defecte');
ok(T.migrat === undefined && T.versio === 1, 'sense la marca de conversió');
ok(r('ultima_hora').col === 'obligatoria', 'PAS 201: la regla nova «cap matèria amb totes les hores a les 13:45» entra a Obligatòries');
console.log('\n' + (n - ko) + ' correctes, ' + ko + ' errors'); process.exit(ko ? 1 : 0);

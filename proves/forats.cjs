// PAS 176/177 · Comptatge de forats de l'editor (foratsDiaHE), amb els casos de les captures del PAS 176 (dies inventats:
// només el patró d'ocupació). Ús: node proves/forats.cjs. F1 F2 F3 · esbarjo · F4 F5 F6; ocupació real = no reducció.
'use strict';
const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'assets', 'js', 'gestio.js'), 'utf8');
const f = new Function(src.slice(src.indexOf('  function foratsDiaHE('), src.indexOf('  function statsDocentHE(')) + '; return foratsDiaHE;')();
const E = [0, 0, 0, 1, 0, 0, 0].map(Boolean), b = (s) => s.split('').map((c) => c === '1');
const dia = (o, r) => f(b(o), b(r || o), E);
let ok = 0, ko = 0; const prova = (t, v, e) => { if (Math.abs(v - e) < 1e-9) ok++; else { ko++; console.log('✗ ' + t + ': ' + v + ' (calia ' + e + ')'); } };
// Captura 1: dijous guàrdia de biblioteca i F6 → 2; dimecres F2 F3 _ _ F5 F6 → 1; amb la guàrdia a dimecres → 0,5
prova('C1 dijous', dia('0001001'), 2); prova('C1 dimecres', dia('0110011'), 1); prova('C1 dimecres amb guàrdia', dia('0111011'), 0.5);
// Captura 2: dilluns guàrdia + F6 → 2; dimecres F2 · guàrdia · F5 → 1,5; dimarts guàrdia + F4 → 0
prova('C2 dilluns', dia('0001001'), 2); prova('C2 dimecres', dia('0101010'), 1.5); prova('C2 dimarts amb guàrdia', dia('0001100'), 0);
// Captura 3: dimarts guàrdia + F6 → 2; dimecres F2 F3 · F6 → 2; amb la guàrdia → 1,5
prova('C3 dimarts', dia('0001001'), 2); prova('C3 dimecres', dia('0110001'), 2); prova('C3 dimecres amb guàrdia', dia('0111001'), 1.5);
// reducció just abans de la guàrdia: no és ocupació real → el descans no cal
prova('reducció abans', dia('0011010', '0001010'), 1);
console.log(ok + ' correctes, ' + ko + ' errors'); process.exit(ko ? 1 : 0);

// PAS 169 · Comprovació estàtica: cada acció que crida gestio.js (api('…')) ha de ser a la llista de la funció de Netlify
// (netlify/functions/gestio-api.mjs) i al Code.gs (case '…'). Si no, en producció respon «accio_desconeguda» (al PAS 160 i
// al PAS 165 va passar amb h2_dades i cursos_*, i les proves e2e no ho podien veure perquè simulen el servidor).
'use strict';
const fs = require('fs'), path = require('path');
const A = path.resolve(__dirname, '..', '..');
const llegeix = (f) => fs.readFileSync(path.join(A, f), 'utf8');
const js = llegeix('src/assets/js/gestio.js'), gs = llegeix('apps-script/gestio_db/Code.gs'), nf = llegeix('netlify/functions/gestio-api.mjs');
const N = new Set([...nf.split('const ACCIONS = [')[1].split('];')[0].matchAll(/'([a-z0-9_]+)'/g)].map((m) => m[1]));
const C = new Set([...gs.matchAll(/case '([a-z0-9_]+)'|req\.action === '([a-z0-9_]+)'/g)].map((m) => m[1] || m[2]));
const J = [...new Set([...js.matchAll(/\bapi\('([a-z0-9_]+)'/g)].map((m) => m[1]))].sort();
let ko = 0;
J.forEach((a) => { const f = []; if (!N.has(a)) f.push('gestio-api.mjs'); if (!C.has(a)) f.push('Code.gs'); if (f.length) { ko++; console.log('  ✗ ' + a + ': falta a ' + f.join(' i ')); } });
console.log((J.length - ko) + ' de ' + J.length + ' accions correctes'); if (ko) process.exitCode = 1;

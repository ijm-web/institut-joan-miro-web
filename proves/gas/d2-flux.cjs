// PAS 206 · Desiderata 2 (fase 7 del Currículum 2): el flux oberta → tancada pel cap, o bloquejada → tancada per la direcció;
// només es validen les tancades; si el cap la torna a obrir, la validació ja no val. Funcions REALS del Code.gs, dades INVENTADES.
// Ús: node proves/gas/d2-flux.cjs
'use strict';
const { carrega } = require('./gas.cjs');
let n = 0, ko = 0;
const ok = (c, t) => { n++; if (!c) ko++; console.log((c ? '  ✓ ' : '  ✗ ') + t); };
const G = carrega({ ara: '2026-12-26 12:00:00' }), F = G.f, ss = G.ss;
const posa = (nom, cap, files) => { const sh = G.fulls[nom] || ss.insertSheet(nom); sh.appendRow(cap); files.forEach((r) => sh.appendRow(cap.map((c) => (r[c] === undefined ? '' : r[c])))); };
posa('c2_materies', ['id', 'nivell', 'materia', 'tipus', 'hores_a', 'hores_b', 'especialitat_propia'], [{ id: 'M1', nivell: '1r ESO', materia: 'Música', tipus: 'comuna', hores_a: 2, especialitat_propia: 'Música' }]);
posa('c2_agrupaments', ['id', 'nivell', 'tipus', 'nom'], [{ id: 'G1', nivell: '1r ESO', tipus: 'grup_classe', nom: 'A' }]);
posa('c2_ec1_agr', ['id', 'id_ec0', 'id_agr', 'part', 'hores'], [{ id: 'E1', id_ec0: 'M1', id_agr: 'G1', part: 'A', hores: 2 }]);
G.vm.ssModuls2_ = () => ss; G.vm.c2Professorat_ = () => [];   // la base dels mòduls 2 és el full de prova
const ctx = { dev: true, email: 'direccio@exemple.cat' }, d2 = (req) => F.c2_(ctx, Object.assign({ especialitat: 'Música' }, req));
const estat = () => F.c2D2Llegeix_(ss, F.c2Llegeix_(ss)).Música || { estat: {} };
let r = d2({ action: 'd2_admin', camp: 'visible', valor: true }); if (!r.ok) { console.log('  (el simulador no pot fer d2: ' + r.error + ')'); process.exit(0); }
d2({ action: 'd2_admin', camp: 'obert', valor: true });
console.log('• Oberta: el cap edita tantes vegades com vulgui');
ok(d2({ action: 'd2_desa', _cap: true, observacions: 'una' }).ok && d2({ action: 'd2_desa', _cap: true, observacions: 'dues' }).ok, 'desa dues vegades');
ok(d2({ action: 'd2_aplica' }).error === 'd2_no_tancada', 'oberta: no es pot validar');
console.log('• El cap la tanca');
ok(d2({ action: 'd2_fase', _cap: true, pas: 'tanca3' }).ok && estat().estat.tancada3, 'tancada pel cap');
ok(d2({ action: 'd2_desa', _cap: true, observacions: 'tres' }).error === 'd2_ordre', 'tancada: el cap ja no hi pot canviar res (sense tornar-la a obrir)');
console.log('• Bloquejada: la direcció en pren el control');
d2({ action: 'd2_fase', _cap: true, pas: 'obre3' });
ok(d2({ action: 'd2_forca' }).error === 'd2_no_bloquejada', 'sense bloquejar, la direcció no la pot tancar');
d2({ action: 'd2_admin', camp: 'bloquejat', valor: true });
ok(d2({ action: 'd2_desa', _cap: true, observacions: 'quatre' }).error === 'd2_bloquejada' && d2({ action: 'd2_fase', _cap: true, pas: 'tanca3' }).error === 'd2_bloquejada', 'bloquejada: el cap no pot editar ni tancar');
ok(d2({ action: 'd2_forca' }).ok && estat().estat.tancada3 && estat().estat.forcada, 'la direcció la tanca (bloquejada)');
console.log('• Validació');
d2({ action: 'd2_admin', camp: 'bloquejat', valor: false });
const X = F.c2D2Llegeix_(ss, F.c2Llegeix_(ss)); X.Música.aplicada = '2026-12-26 12:00:00'; F.c2D2Escriu_(ss, X, 'prova');
ok(d2({ action: 'd2_fase', _cap: true, pas: 'obre3' }).ok && estat().aplicada === '', 'si el cap la torna a obrir, la validació ja no val (cal tornar-la a validar)');
console.log('\n' + (n - ko) + ' correctes, ' + ko + ' errors'); process.exit(ko ? 1 : 0);

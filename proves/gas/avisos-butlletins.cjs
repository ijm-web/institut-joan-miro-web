// PAS 169 · Proves de les funcions REALS del Code.gs (Avisos i Butlletins) amb el simulador de l'Apps Script (gas.cjs).
// Dades inventades. Ús: node proves/gas/avisos-butlletins.cjs
'use strict';
const { carrega } = require('./gas.cjs');
let n = 0, ko = 0;
const ok = (c, t) => { n++; if (!c) ko++; console.log((c ? '  ✓ ' : '  ✗ ') + t); };
const sec = (t) => console.log('• ' + t);

const G = carrega({ ara: '2026-12-21 09:00:00' });   // dilluns
const F = G.f;
F.fullText_('historial', ['data', 'usuari', 'accio', 'taula', 'id', 'detall']);   // el full d'historial ja existeix al nucli

const ADM = G.ctx('adm@exemple.cat', { avisos: 'admin', butlletins: 'admin' });
const DOC = G.ctx('docent@exemple.cat', { butlletins: 'consulta' });
const DOC2 = G.ctx('altre@exemple.cat', {});
const desa = (o) => F.avisosAccio_(ADM, Object.assign({ action: 'avisos_desa' }, o));

sec('Ocurrència d’un avís');
const av = (o) => Object.assign({ actiu: 'sí', tipus: 'puntual', data_inici: '2026-12-21', data_fi: '', dies: '' }, o);
ok(F.ocurrenciaAvis_(av({}), '2026-12-21') === '2026-12-21', 'puntual: surt el mateix dia');
ok(F.ocurrenciaAvis_(av({}), '2026-12-20') === '', 'puntual: no surt abans');
ok(F.ocurrenciaAvis_(av({ data_fi: '2026-12-22' }), '2026-12-23') === '', 'puntual: no surt després de «fins al»');
ok(F.ocurrenciaAvis_(av({ actiu: 'no' }), '2026-12-21') === '', 'desactivat: no surt');
ok(F.ocurrenciaAvis_(av({ tipus: 'periodic', dies: '1', data_inici: '2026-12-01' }), '2026-12-23') === '2026-12-21', 'periòdic (dilluns): dimecres, l’ocurrència és la del dilluns');
ok(F.ocurrenciaAvis_(av({ tipus: 'periodic', dies: '1|4', data_inici: '2026-12-01' }), '2026-12-25') === '2026-12-24', 'periòdic (dilluns i dijous): divendres, la del dijous');
ok(F.ocurrenciaAvis_(av({ tipus: 'periodic', dies: '3', data_inici: '2026-12-22' }), '2026-12-21') === '', 'periòdic: res abans de l’inici');
ok(F.diaSetmanaIso_('2026-12-27') === 7 && F.diaSetmanaIso_('2026-12-21') === 1, 'dies de la setmana: dilluns = 1, diumenge = 7');

sec('Validació i permisos');
let r = desa({ text: '<b>hola</b>', tipus: 'puntual', data_inici: '2026-12-21' });
ok(!r.ok && r.errors.some((e) => /HTML/.test(e)), 'no admet HTML');
r = desa({ text: 'Mireu [això](http://x.cat)', tipus: 'puntual', data_inici: '2026-12-21' });
ok(!r.ok && r.errors.some((e) => /https/.test(e)), 'els enllaços han de ser https');
r = desa({ text: 'Periòdic', tipus: 'periodic', data_inici: '2026-12-21', dies: [] });
ok(!r.ok && r.errors.some((e) => /dia de la setmana/.test(e)), 'periòdic sense dies: error');
r = desa({ text: 'x', tipus: 'puntual', data_inici: '2026-12-21', data_fi: '2026-12-01' });
ok(!r.ok && r.errors.some((e) => /fins al/.test(e)), '«fins al» anterior a l’inici: error');
ok(F.avisosAccio_(DOC, { action: 'avisos_desa', text: 'x', data_inici: '2026-12-21' }).error === 'sense_permis', 'sense nivell admin no es pot desar');
ok(F.avisosDades_(DOC).error === 'sense_permis', 'el professorat no veu el mòdul Avisos');

sec('Avisos per a cada persona i «No tornis a mostrar l’avís»');
r = desa({ text: 'Claustre dijous. [Ordre del dia](https://docs.google.com/document/d/prova)', tipus: 'puntual', data_inici: '2026-12-21' });
ok(r.ok && r.avisos.length === 1 && r.avisos[0].id === 'AVI-00001' && r.avisos[0].ocurrencia === '2026-12-21', 'avís puntual creat (AVI-00001), es mostra avui');
r = desa({ text: 'Cada dilluns: reviseu el correu.', tipus: 'periodic', data_inici: '2026-12-01', dies: [1] });
r = desa({ text: 'Futur', tipus: 'puntual', data_inici: '2027-01-10' });
ok(r.avisos.length === 3 && r.avisos.filter((a) => a.ocurrencia).length === 2, 'tres avisos, dos de vigents');
ok(F.avisosPersona_(DOC2).length === 2, 'qualsevol persona (sense cap permís) els rep: 2');
ok(F.avisosVist_(DOC2, { id: 'AVI-00001', ocurrencia: '2026-12-21' }).ok && F.avisosPersona_(DOC2).length === 1, 'marcat el primer: ja no li surt');
F.avisosVist_(DOC2, { id: 'AVI-00001', ocurrencia: '2026-12-21' });
ok(G.files('avisos_vistos').length === 1, 'marcar-lo dues vegades no duplica la fila');
ok(F.avisosPersona_(DOC).length === 2, 'a una altra persona encara li surten els dos');
F.avisosVist_(DOC2, { id: 'AVI-00002', ocurrencia: '2026-12-21' });
ok(F.avisosPersona_(DOC2).length === 0, 'el periòdic marcat: aquesta setmana ja no surt');
G.rellotge.ara = '2026-12-28 08:00:00';
ok(F.avisosPersona_(DOC2).map((a) => a.id).join() === 'AVI-00002', 'el dilluns següent, el periòdic torna a sortir (ocurrència nova)');
G.rellotge.ara = '2026-12-21 09:00:00';
ok(F.avisosVist_(G.ctx('x@exemple.cat', {}, { comA: { id: 'P1' } }), { id: 'AVI-00001', ocurrencia: '2026-12-21' }).ok && G.files('avisos_vistos').length === 2, 'amb «Entra com a» no es desa res');
ok(!F.avisosVist_(DOC, { id: 'xx', ocurrencia: 'ahir' }).ok, 'petició invàlida: error');
r = F.avisosDades_(ADM);
ok(r.avisos.filter((a) => a.id === 'AVI-00001')[0].vistos === 1, 'l’administració veu quantes persones l’han marcat');
r = desa({ id: 'AVI-00001', text: 'Claustre dijous (canviat)', tipus: 'puntual', data_inici: '2026-12-21', actiu: false });
ok(r.ok && !r.avisos.filter((a) => a.id === 'AVI-00001')[0].actiu && F.avisosPersona_(DOC).length === 1, 'desactivat: ja no surt a ningú');
r = F.avisosAccio_(ADM, { action: 'avisos_esborra', id: 'AVI-00001' });
ok(r.ok && r.avisos.length === 2 && !G.files('avisos_vistos').some((x) => x.id_avis === 'AVI-00001'), 'esborrat, amb les seves marques');
ok(G.files('historial').some((h) => h.accio === 'avis_esborra'), 'queda a l’historial');

sec('Butlletins');
const bd = (o) => F.butllAccio_(ADM, Object.assign({ action: 'butlletins_desa' }, o));
r = bd({ curs: '2026-2027', titol: 'Butlletí 1', data_inici: '2026-12-07', data_fi: '2026-12-20', url: 'https://docs.google.com/document/d/b1', estat: 'publicat' });
ok(r.ok && r.butlletins.length === 1 && r.butlletins[0].id === 'BUT-0001' && r.butlletins[0].publicat, 'butlletí publicat (BUT-0001)');
r = bd({ curs: '2026-2027', titol: 'Butlletí 2', data_inici: '2026-12-21', data_fi: '2027-01-10', url: 'https://docs.google.com/document/d/b2' });
ok(r.ok && r.butlletins[0].id === 'BUT-0002' && r.butlletins[0].estat === 'esborrany', 'esborrany (BUT-0002), el primer de la llista (més recent)');
ok(r.cursos.indexOf('2027-2028') >= 0, 'l’administració pot triar el curs següent');
r = F.butllDades_(DOC, {});
ok(r.ok && r.curs === '2026-2027' && r.butlletins.map((b) => b.id).join() === 'BUT-0001' && !r.pot_gestionar, 'el professorat només veu el publicat del curs actual');
r = bd({ curs: '2026-2027', titol: 'x', data_inici: '2026-12-21', url: 'ftp://x' });
ok(!r.ok && r.errors.some((e) => /enllaç/.test(e)), 'l’enllaç ha de ser https');
ok(F.butllAccio_(DOC, { action: 'butlletins_desa' }).error === 'sense_permis', 'el professorat no en pot desar');
r = F.butllAccio_(ADM, { action: 'butlletins_avis', id: 'BUT-0002', data: '2026-12-28' });
ok(r.error === 'butlleti_no_publicat', 'l’avís només es pot fer d’un butlletí publicat');
r = F.butllAccio_(ADM, { action: 'butlletins_publica', id: 'BUT-0002', publicat: true });
ok(F.butllDades_(DOC, {}).butlletins.map((b) => b.id).join() === 'BUT-0002,BUT-0001', 'publicat: el professorat el veu de seguida (memòria cau buidada), el primer');
r = F.butllAccio_(ADM, { action: 'butlletins_avis', id: 'BUT-0002', data: '2026-12-28' });
const b2 = r.butlletins.filter((b) => b.id === 'BUT-0002')[0];
ok(r.ok && b2.avis && b2.avis.data === '2026-12-28' && b2.avis.actiu, 'avís creat per al dilluns 28/12');
const a2 = F.avisosDades_(ADM).avisos.filter((a) => a.id === b2.avis.id)[0];
ok(a2 && a2.origen === 'butlleti:BUT-0002' && a2.data_fi === '2027-01-10' && /\[Obre el butlletí\]\(https:\/\/docs\.google\.com\/document\/d\/b2\)/.test(a2.text), 'l’avís: origen el butlletí, fins al final del període i amb l’enllaç');
ok(!F.avisosPersona_(DOC).some((a) => a.id === a2.id), 'avui (21/12) encara no surt');
G.rellotge.ara = '2026-12-28 08:00:00';
ok(F.avisosPersona_(DOC).some((a) => a.id === a2.id), 'el 28/12 surt a tothom');
r = F.butllAccio_(ADM, { action: 'butlletins_avis', id: 'BUT-0002', data: '2026-12-29', text: 'Nou butlletí! https://docs.google.com/document/d/b2' });
ok(r.butlletins.filter((b) => b.id === 'BUT-0002')[0].avis.id === a2.id && F.avisosDades_(ADM).avisos.length === 3, 'tornar a avisar actualitza el mateix avís (no en fa un altre)');
r = F.butllAccio_(ADM, { action: 'butlletins_publica', id: 'BUT-0002', publicat: false });
ok(!r.butlletins.filter((b) => b.id === 'BUT-0002')[0].avis.actiu && F.butllDades_(DOC, {}).butlletins.length === 1, 'retirat: el professorat ja no el veu i l’avís es desactiva');
r = bd({ id: 'BUT-0001', curs: '2026-2027', titol: 'Butlletí 1 (revisat)', data_inici: '2026-12-07', data_fi: '2026-12-20', url: 'https://docs.google.com/document/d/b1', estat: 'publicat' });
ok(F.butllDades_(DOC, {}).butlletins[0].titol === 'Butlletí 1 (revisat)', 'una modificació arriba al professorat (memòria cau buidada)');
r = F.butllAccio_(ADM, { action: 'butlletins_esborra', id: 'BUT-0002' });
ok(r.ok && r.butlletins.length === 1, 'esborrat');
r = bd({ curs: '2025-2026', titol: 'Antic', data_inici: '2026-03-02', data_fi: '2026-03-15', url: 'https://docs.google.com/document/d/b0', estat: 'publicat' });
const rd = F.butllDades_(DOC, { curs: '2025-2026' });
ok(rd.curs === '2025-2026' && rd.butlletins.length === 1 && rd.cursos.join() === '2026-2027,2025-2026', 'el professorat pot triar un curs anterior');

sec('Butlletins: data de publicació (PAS 170)');
G.rellotge.ara = '2026-12-21 09:00:00';
r = bd({ curs: '2026-2027', titol: 'Programat', data_inici: '2027-01-11', data_fi: '2027-01-24', url: 'https://docs.google.com/document/d/bp', estat: 'publicat', data_publicacio: '2027-01-08' });
const bp = r.butlletins.filter((b) => b.titol === 'Programat')[0];
ok(r.ok && bp.estat === 'publicat' && bp.data_publicacio === '2027-01-08', 'butlletí programat per al 08/01/2027');
ok(!F.butllDades_(DOC, {}).butlletins.some((b) => b.id === bp.id), 'abans de la data, el professorat no el veu');
G.rellotge.ara = '2027-01-08 07:00:00';
ok(F.butllDades_(DOC, {}).butlletins[0].id === bp.id, 'el dia de publicació ja el veu (i és el primer), sense cap canvi ni memòria cau a buidar');
G.rellotge.ara = '2026-12-21 09:00:00';
r = F.butllAccio_(ADM, { action: 'butlletins_avis', id: bp.id, data: '2027-01-04' });
ok(r.error === 'avis_abans_publicacio', 'l’avís no pot sortir abans de la publicació');
r = F.butllAccio_(ADM, { action: 'butlletins_avis', id: bp.id, data: '2027-01-08' });
ok(r.ok && r.butlletins.filter((b) => b.id === bp.id)[0].avis.data === '2027-01-08', 'avís el dia de publicació');
r = bd({ id: bp.id, curs: '2026-2027', titol: 'Programat', data_inici: '2027-01-11', data_fi: '2027-01-24', url: 'https://docs.google.com/document/d/bp', estat: 'publicat', data_publicacio: '2026-12-01' });
ok(r.butlletins.filter((b) => b.id === bp.id)[0].data_publicacio === '' && F.butllDades_(DOC, {}).butlletins.some((b) => b.id === bp.id), 'una data de publicació passada = publicat ara');
r = bd({ id: bp.id, curs: '2026-2027', titol: 'Programat', data_inici: '2027-01-11', data_fi: '2027-01-24', url: 'https://docs.google.com/document/d/bp', estat: 'esborrany', data_publicacio: '2027-02-01' });
ok(r.butlletins.filter((b) => b.id === bp.id)[0].data_publicacio === '', 'un esborrany no té data de publicació');

sec('Amagats a «Ocult» (PAS 169c)');
const H = carrega({ ara: '2026-12-21 09:00:00', visibles: 'desiderata2' });
H.f.avisosAccio_(H.ctx('dev@exemple.cat', { avisos: 'admin' }, { dev: true }), { action: 'avisos_desa', text: 'Prova', tipus: 'puntual', data_inici: '2026-12-21' });
ok(H.f.amagat_('avisos') && H.f.amagat_('butlletins'), 'Avisos i Butlletins són amagats si no es mostren');
ok(H.f.avisosPersona_(H.ctx('docent@exemple.cat', {})).length === 0, 'amagat: els avisos no surten al professorat');
ok(H.f.avisosPersona_(H.ctx('dev@exemple.cat', {}, { dev: true })).length === 1, 'amagat: el desenvolupador sí que els veu');

sec('Mòduls ocults: el desenvolupador decideix quins mòduls reals són amagats (PAS 169d)');
const M = carrega({ visibles: 'desiderata2' });
const sm = M.f.fullText_('moduls', M.f.CAP.moduls); M.f.MODULS_PER_DEFECTE.forEach((r) => sm.appendRow(r));
const DEV = M.ctx('dev@exemple.cat', {}, { dev: true });
ok(M.f.modulsOcults_(M.ctx('x@exemple.cat', {})).error === 'sense_permis', 'només el desenvolupador');
let mo = M.f.modulsOcults_(DEV, {});
const reals = mo.moduls.filter((m) => m.tipus === 'real');
ok(reals.length === M.f.MODULS_PER_DEFECTE.filter((m) => m[0] !== 'sistema' && M.f.IDS_OCULTS_.indexOf(m[0]) < 0).length && !reals.some((m) => m.id === 'sistema'), 'surten tots els mòduls reals menys Administració del sistema (l’Ocupació, que és en desenvolupament, va a part)');
ok(!reals.filter((m) => m.id === 'avisos')[0].visible && reals.filter((m) => m.id === 'professorat')[0].visible, 'de partida: amagats els de la llista per defecte (Avisos), visibles la resta (Professorat)');
const vis = mo.moduls.filter((m) => m.visible).map((m) => m.id).filter((id) => id !== 'professorat').concat(['avisos', 'curriculum2']);
mo = M.f.modulsOcults_(DEV, { visibles: vis });
ok(M.f.amagat_('professorat') && !M.f.amagat_('avisos') && M.f.amagat_('butlletins'), 'amago Professorat i mostro Avisos: queda així');
ok(!M.f.ocultMod_('curriculum2') && M.f.ocultMod_('horaris2'), 'en desenvolupament: Currículum 2 es mostra, el Planificador 2 no');
ok(M.files('config').filter((r) => r.clau === 'moduls_amagats')[0].valor.split(',').indexOf('professorat') >= 0, 'es desa a config › moduls_amagats');
mo = M.f.modulsOcults_(DEV, { visibles: [] });
ok(!M.f.amagat_('sistema') && M.f.amagat_('professorat'), 'Administració del sistema no s’amaga mai');

console.log('\n' + (n - ko) + ' correctes, ' + ko + ' errors'); if (ko) process.exitCode = 1;

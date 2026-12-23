// PAS 186 · Mòduls DESTACATS i NOTÍCIES amb les funcions REALS del Code.gs (simulador gas.cjs). Dades INVENTADES.
// Ús: node proves/gas/destacats-noticies.cjs
'use strict';
const { carrega } = require('./gas.cjs');
let n = 0, ko = 0;
const ok = (c, t) => { n++; if (!c) ko++; console.log((c ? '  ✓ ' : '  ✗ ') + t); };
const sec = (t) => console.log('• ' + t);
const G = carrega({ ara: '2026-12-23 10:00:00' }), F = G.f;
F.fullText_('historial', ['data', 'usuari', 'accio', 'taula', 'id', 'detall']);
const ED = G.ctx('editora@exemple.cat', { destacats: 'edicio', noticies: 'edicio' }), CON = G.ctx('lectora@exemple.cat', { destacats: 'consulta', noticies: 'consulta' }), RES = G.ctx('ningu@exemple.cat', {});
const acc = (ctx, a, o) => F.webAccio_(ctx, Object.assign({ action: a }, o));

sec('Contingut inicial (configura, una sola vegada)');
F.webInicial_();
let d = F.webDades_(CON, 'destacats'), q = F.webDades_(CON, 'noticies');
ok(d.ok && d.files.length === 2 && d.files[0].titol.ca && d.files.some((x) => x.titol.ca === 'Reunió de famílies' && x.fins_a === '2027-01-20'), 'dos destacats: benvinguda i reunió de famílies (fins al 20/1)');
ok(q.ok && q.files.length === 1 && q.files[0].titol === 'Inici de classes (després de Nadal)' && q.files[0].data === '2026-12-23', 'una notícia: inici de classes, amb data d’avui');
acc(ED, 'noticiesweb_esborra', { id: 'NOT-0001' }); F.webInicial_();
ok(F.webDades_(ED, 'noticies').files.length === 0, 'si s’esborra, no torna (configura no la recrea)');

sec('Permisos');
ok(F.webDades_(RES, 'destacats').error === 'sense_permis', 'sense permís: no hi entra');
ok(d.pot_editar === false && F.webDades_(ED, 'destacats').pot_editar === true, 'consulta no edita; edició sí');
ok(acc(CON, 'noticiesweb_desa', { data: '2026-12-23', titol: 'X', text: 'Y' }).error === 'sense_permis', 'consulta: no pot desar');

sec('Notícies');
let r = acc(ED, 'noticiesweb_desa', { data: '', titol: '', text: '', imatge: 'http://x' });
ok(!r.ok && r.errors.length === 4, 'valida data, títol, text i imatge https (' + (r.errors || []).length + ')');
r = acc(ED, 'noticiesweb_desa', { data: '2026-12-20', titol: 'Notícia vella', text: 'Primer paràgraf.\n\n\n\nSegon.' });
ok(r.ok && r.id === 'NOT-0002' && r.files[0].text === 'Primer paràgraf.\n\nSegon.', 'alta (NOT-0002) i text net');
acc(ED, 'noticiesweb_desa', { data: '2026-12-23', titol: 'Notícia d’avui', text: 'Text.', imatge: 'https://exemple.cat/foto.jpg' });
acc(ED, 'noticiesweb_desa', { data: '2027-01-08', titol: 'Programada', text: 'Encara no.' });
let P = F.webPublics_('noticies');
ok(P.ok && P.files.map((x) => x.titol).join('|') === 'Notícia d’avui|Notícia vella', 'públiques: les d’avui o abans, les més noves primer (la programada encara no)');
ok(!('id' in P.files[0]) && P.files[0].imatge === 'https://exemple.cat/foto.jpg', 'sense codis interns, amb la imatge');
r = acc(ED, 'noticiesweb_desa', { id: 'NOT-0002', data: '2026-12-21', titol: 'Notícia vella (editada)', text: 'Nou text.' });
ok(r.ok && F.webPublics_('noticies').files[1].titol === 'Notícia vella (editada)', 'modificació: el web la veu de seguida (memòria cau buidada)');
ok(acc(ED, 'noticiesweb_esborra', { id: 'NOT-0099' }).error === 'no_trobat', 'esborrar-ne una que no existeix: no_trobat');
acc(ED, 'noticiesweb_esborra', { id: 'NOT-0002' });
ok(F.webPublics_('noticies').files.length === 1, 'baixa');

sec('Destacats');
r = acc(ED, 'destacatsweb_desa', { data: '2026-12-23', titol_ca: 'Només en català', text_ca: 'Text', titol_es: 'Solo título' });
ok(!r.ok && r.errors.some((e) => /Castellà/.test(e)), 'traducció a mitges: cal el títol i el text (o cap)');
r = acc(ED, 'destacatsweb_desa', { data: '2026-12-23', fins_a: '2026-12-01', titol_ca: 'X', text_ca: 'Y' });
ok(!r.ok && r.errors.some((e) => /fins a/.test(e)), '«fins a» abans de la data: error');
r = acc(ED, 'destacatsweb_desa', { data: '2026-12-10', fins_a: '2026-12-22', titol_ca: 'Caducat', text_ca: 'Ja no surt' });
ok(r.ok && r.id === 'DES-0003', 'alta DES-0003');
P = F.webPublics_('destacats');
ok(P.files.length === 2 && !P.files.some((x) => x.titol.ca === 'Caducat') && P.files[0].titol.es && P.files[0].text.en, 'públics: el caducat no surt; amb les traduccions');
ok(G.fulls.historial.v.filter((x) => /^(destacats|noticies)_/.test(x[2])).length >= 6, 'tot queda a l’historial');
ok(F.publics_('destacats').ok && F.publics_('noticies').ok, 'publics_ respon per a «destacats» i «noticies»');
console.log('\n' + (n - ko) + ' correctes, ' + ko + ' errors'); if (ko) process.exitCode = 1;

// PAS 181 · Proves de les funcions REALS del Code.gs amb el simulador de l'Apps Script (gas.cjs): mòdul REVISTA (dades,
// alta/modificació/baixa d'enllaços, text, permisos i dades públiques) i AMONESTACIONS amb diversos alumnes a la vegada.
// Dades INVENTADES. Ús: node proves/gas/revista-amonestacions.cjs
'use strict';
const { carrega } = require('./gas.cjs');
let n = 0, ko = 0;
const ok = (c, t) => { n++; if (!c) ko++; console.log((c ? '  ✓ ' : '  ✗ ') + t); };
const sec = (t) => console.log('• ' + t);

const G = carrega({ ara: '2026-12-21 09:00:00' });
const F = G.f;
F.fullText_('historial', ['data', 'usuari', 'accio', 'taula', 'id', 'detall']);

// ---------------------------------------------------------------- REVISTA
const EDI = G.ctx('editora@exemple.cat', { revista: 'edicio' });
const CON = G.ctx('lectora@exemple.cat', { revista: 'consulta' });
const RES = G.ctx('ningu@exemple.cat', {});
const acc = (ctx, a, o) => F.revistaAccio_(ctx, Object.assign({ action: a }, o));

sec('Revista · permisos i dades');
ok(F.revistaDades_(RES).error === 'sense_permis', 'sense permís: no hi entra');
let r = F.revistaDades_(CON);
ok(r.ok && r.pot_editar === false && r.text === '' && r.enllacos.length === 0, 'consulta: ho veu (buit) però no pot editar');
ok(F.revistaDades_(EDI).pot_editar === true, 'edició: pot editar');
ok(acc(CON, 'revista_desa', { titol: 'X', url: 'https://exemple.cat/a.pdf' }).error === 'sense_permis', 'consulta: no pot afegir enllaços');

sec('Revista · enllaços');
r = acc(EDI, 'revista_desa', { titol: '', url: 'http://exemple.cat/a.pdf' });
ok(!r.ok && r.error === 'dades_invalides' && r.errors.length === 2, 'valida el títol i l’enllaç https');
r = acc(EDI, 'revista_desa', { titol: 'Número 1', data_publicacio: '2026-06-15', url: 'https://exemple.cat/n1.pdf', descripcio: 'Final de curs' });
ok(r.ok && r.id === 'REV-0001' && r.enllacos.length === 1, 'alta: REV-0001');
r = acc(EDI, 'revista_desa', { titol: 'Número 2', data_publicacio: '2026-12-18', url: 'https://exemple.cat/n2.pdf' });
r = acc(EDI, 'revista_desa', { titol: 'Especial sense data', url: 'https://exemple.cat/esp.pdf' });
ok(r.enllacos.map((e) => e.id).join() === 'REV-0002,REV-0001,REV-0003', 'ordre: els més nous primer, els que no tenen data al final');
r = acc(EDI, 'revista_desa', { id: 'REV-0001', titol: 'Número 1 (juny)', data_publicacio: '2026-06-15', url: 'https://exemple.cat/n1b.pdf', descripcio: '' });
ok(r.ok && r.enllacos.filter((e) => e.id === 'REV-0001')[0].url === 'https://exemple.cat/n1b.pdf' && r.enllacos.length === 3, 'modificació');
ok(acc(EDI, 'revista_desa', { id: 'REV-0099', titol: 'X', url: 'https://x.cat' }).error === 'no_trobat', 'modificar un enllaç que no existeix: no_trobat');
const pub0 = F.revistaPublics_();
ok(pub0.ok && pub0.enllacos.length === 3 && !('id' in pub0.enllacos[0]), 'dades públiques: els 3 enllaços (sense codis interns)');
r = acc(EDI, 'revista_esborra', { id: 'REV-0003' });
ok(r.ok && r.enllacos.length === 2, 'baixa');
ok(F.revistaPublics_().enllacos.length === 2, 'en desar, la memòria cau del web es buida (ja no hi surt)');

sec('Revista · text de presentació');
r = acc(EDI, 'revista_text_desa', { text: 'La revista de l’institut.\r\n\r\n\r\n\r\nFeta per l’**alumnat**.  ' });
ok(r.ok && r.text === 'La revista de l’institut.\n\nFeta per l’**alumnat**.' && r.text_data === '2026-12-21 09:00:00', 'es desa net (salts de línia i espais)');
r = acc(EDI, 'revista_text_desa', { text: 'Text nou' });
ok(r.text === 'Text nou' && G.fulls.revista_text.getLastRow() === 2, 'es reescriu (una sola fila)');
ok(acc(EDI, 'revista_text_desa', { text: 'x'.repeat(5001) }).error === 'dades_invalides', 'com a molt 5.000 caràcters');
ok(F.revistaPublics_().text === 'Text nou', 'el web veu el text nou');
ok(F.publics_('revista').ok === true, 'publics_(«revista») respon');
ok(G.fulls.historial.v.filter((x) => /^revista_/.test(x[2])).length >= 6, 'tot queda a l’historial');

// ---------------------------------------------------------------- AMONESTACIONS amb diversos alumnes
sec('Amonestacions · diversos alumnes');
F.fullText_('config', ['clau', 'valor', 'descripcio']).appendRow(['db_alumnat', 'alumnat-prova-0123456789abcdefghij', '']);
const camps = F.fullText_('camps', F.CAP.camps);
F.CAMPS_AMONESTACIONS.forEach((c, i) => camps.appendRow(['amonestacions', c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], i + 1, 'si']));
const alu = F.fullText_('alumnes', ['id_alumne', 'nom', 'cognom1', 'cognom2', 'nivell', 'grup_actual', 'estat']);
[['ALU-00001', 'Anna', 'Inventada', 'Prova', '2n ESO', '2n ESO A', ''], ['ALU-00002', 'Biel', 'Suposat', '', '2n ESO', '2n ESO B', ''], ['ALU-00003', 'Carla', 'Fictícia', '', '3r ESO', '3r ESO A', ''],
  ['ALU-00004', 'Dani', 'Baixa', '', '3r ESO', '3r ESO A', 'baixa']].forEach((x) => alu.appendRow(x));
F.fullText_('professorat', ['id_professor', 'nom', 'cognom1', 'cognom2', 'estat']).appendRow(['PRO-0001', 'Pere', 'Docent', 'Exemple', 'actiu']);
const DOC = G.ctx('docent@exemple.cat', { amonestacions: 'consulta' }, { persona: { id: 'PRO-0001' } });
const FETS = 'Durant la classe de matemàtiques han llançat paper a la pissarra repetidament.';
const nova = (o) => F.amonestacioNova_(DOC, Object.assign({ data_fets: '2026-12-18', fets: FETS, pdf_despres: true }, o));
r = nova({ id_alumne: 'ALU-00001', id_alumnes: ['ALU-00001', 'ALU-00002', 'ALU-00003', 'ALU-00002'] });
ok(r.ok && r.files.length === 3 && r.repetides === 0, 'tres alumnes (un de repetit a la llista): tres amonestacions');
ok(r.files.map((f) => f.id).join() === 'AMO-00001,AMO-00002,AMO-00003', 'cadascuna amb el seu codi');
ok(r.files.every((f) => f.fets === r.files[0].fets && f.data_fets === '2026-12-18' && f.id_professor === 'PRO-0001'), 'mateix contingut (data, fets i professor/a)');
ok(r.files.map((f) => f.grup).join() === '2n ESO A,2n ESO B,3r ESO A', 'el grup de cada alumne/a');
ok(G.fulls.amonestacions.getLastRow() === 4, 'tres files al full');
r = nova({ id_alumnes: ['ALU-00001', 'ALU-00002'] });
ok(r.ok && r.repetides === 2 && r.files.every((f) => f.repetida), 'doble clic: no es dupliquen');
ok(nova({ id_alumnes: ['ALU-00001', 'ALU-00004'] }).error === 'alumne_invalid' && G.fulls.amonestacions.getLastRow() === 4, 'un alumne de baixa (o que no existeix): no es desa cap');
ok(nova({ id_alumnes: Array.from({ length: 31 }, (_, i) => 'ALU-' + i) }).error === 'massa_alumnes', 'com a molt 30 alumnes');
ok(nova({ id_alumnes: [] }).error === 'alumne_invalid', 'cap alumne: alumne_invalid');
r = nova({ id_alumne: 'ALU-00003', fets: FETS + ' (una altra vegada)' });
ok(r.ok && r.fila && r.fila.id === 'AMO-00004' && !r.files, 'un sol alumne (id_alumne): com sempre (fila)');

console.log('\n' + (n - ko) + ' correctes, ' + ko + ' errors'); if (ko) process.exitCode = 1;

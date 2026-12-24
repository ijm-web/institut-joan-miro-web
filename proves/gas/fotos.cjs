// PAS 193 · Mòdul FOTOS amb les funcions REALS del Code.gs (simulador gas.cjs: Drive i UrlFetchApp en memòria). Dades INVENTADES.
// Ús: node proves/gas/fotos.cjs
'use strict';
const { carrega } = require('./gas.cjs');
let n = 0, ko = 0;
const ok = (c, t) => { n++; if (!c) ko++; console.log((c ? '  ✓ ' : '  ✗ ') + t); };
const sec = (t) => console.log('• ' + t);
const G = carrega({ ara: '2026-12-24 10:00:00' }), F = G.f;
const ED = G.ctx('e@exemple.cat', { fotos: 'edicio' }), CO = G.ctx('c@exemple.cat', { fotos: 'consulta' });
const B64 = (t) => Buffer.from(t).toString('base64');
const acc = (action, req, ctx) => F.fotosAccio_(ctx || ED, Object.assign({ action }, req));

sec('Àlbum nou (esborrany) i fotos');
let r = acc('fotos_album_desa', { data: '2026-12-20', titol_ca: 'Festa de Nadal', estat: 'publicat' });
ok(r.ok && r.id === 'ALB-0001' && r.albums[0].slug === 'festa-de-nadal' && r.albums[0].estat === 'esborrany', 'es crea com a esborrany (sense fotos no es pot publicar) i fa l’adreça sola');
const A = r.id;
ok(acc('fotos_album_desa', { id: A, data: '2026-12-20', titol_ca: 'Festa de Nadal', estat: 'publicat' }).errors[0].indexOf('primer cal pujar-hi fotos') > 0, 'no es publica sense fotos');
['u', 'dos', 'tres'].forEach((t) => acc('fotos_puja', { album: A, gran: B64('GRAN ' + t), mini: B64('MINI ' + t) }));
r = F.fotosAlbum_(CO, { id: A });
ok(r.ok && r.fotos.length === 3 && Buffer.from(r.fotos[1].mini, 'base64').toString() === 'MINI dos', 'tres fotos, amb la miniatura (consulta)');
ok(Object.keys(G.drive.fitxers).length === 6, 'a Drive: gran i mini de cada foto');
ok(acc('fotos_puja', { album: A, gran: '<script>', mini: B64('x') }).error === 'imatge_invalida', 'una imatge que no és base64: refusada');
ok(F.fotosAccio_(CO, { action: 'fotos_puja', album: A, gran: B64('x'), mini: B64('x') }).error === 'sense_permis', 'consulta: no pot pujar');
const ids = r.fotos.map((f) => f.id);

sec('Ordre, portada i publicació');
ok(acc('fotos_ordre', { album: A, ordre: [ids[2], ids[0], ids[1]] }).ok, 'nou ordre');
ok(acc('fotos_ordre', { album: A, ordre: [ids[0]] }).ok === false, 'un ordre incomplet: refusat');
ok(acc('fotos_portada', { album: A, foto: ids[1] }).ok, 'portada: la segona');
ok(F.fotosPublics_().albums.length === 0, 'esborrany: el web no el veu');
r = acc('fotos_album_desa', { id: A, data: '2026-12-20', titol_ca: 'Festa de Nadal', titol_es: 'Fiesta de Navidad', estat: 'publicat' });
let P = F.fotosPublics_();
ok(r.ok && P.albums.length === 1 && P.albums[0].fotos.join() === [ids[2], ids[0], ids[1]].join() && P.albums[0].portada === ids[1] && P.albums[0].titol.es === 'Fiesta de Navidad', 'publicat: el web el veu, amb l’ordre, la portada i el títol en castellà');
acc('fotos_album_desa', { data: '2027-01-15', titol_ca: 'Futur', estat: 'esborrany' });
const fut = F.fotosDades_(ED).albums.filter((a) => a.titol.ca === 'Futur')[0].id; acc('fotos_puja', { album: fut, gran: B64('g'), mini: B64('m') });
acc('fotos_album_desa', { id: fut, data: '2027-01-15', titol_ca: 'Futur', estat: 'publicat' });
ok(F.fotosPublics_().albums.length === 1, 'amb una data futura encara no surt');

sec('Foto pública (per a /api/gestio-foto)');
r = F.fotoPublica_({ f: ids[0], m: 'g' });
ok(r.ok && Buffer.from(r.b64, 'base64').toString() === 'GRAN u', 'gran d’un àlbum publicat');
ok(Buffer.from(F.fotoPublica_({ f: ids[0], m: 'm' }).b64, 'base64').toString() === 'MINI u', 'mini');
const idFut = F.fotosAlbum_(ED, { id: fut }).fotos[0].id;
ok(F.fotoPublica_({ f: idFut, m: 'g' }).error === 'no_trobat' && F.fotoPublica_({ f: '../x' }).error === 'peticio_invalida', 'la d’un àlbum no publicat, no; un identificador estrany, tampoc');

sec('Esborrar');
ok(acc('fotos_foto_esborra', { album: A, foto: ids[0] }).ok && G.drive.fitxers[Object.keys(G.drive.fitxers)[0]].paperera, 'foto esborrada (els fitxers, a la paperera)');
ok(F.fotoPublica_({ f: ids[0], m: 'g' }).ok === false, 'i el web ja no la dona');
r = acc('fotos_album_esborra', { id: A });
ok(r.ok && !r.albums.some((a) => a.id === A) && F.fotosPublics_().albums.length === 0, 'àlbum esborrat');

sec('Importa de Sanity');
G.op.fetch = (u) => {
  if (/apicdn\.sanity\.io/.test(u)) return { text: JSON.stringify({ result: [{ title: 'Castanyada', slug: 'castanyada', date: '2026-10-30', portada: 'https://cdn.sanity.io/images/abc123/production/p1-10x10.jpg', fotos: ['https://cdn.sanity.io/images/abc123/production/p1-10x10.jpg', 'https://cdn.sanity.io/images/abc123/production/p2-10x10.jpg', 'https://exemple.cat/no.jpg'] }] }) };
  if (/cdn\.sanity\.io\/images/.test(u)) return { bytes: Buffer.from((/w=480/.test(u) ? 'MINI ' : 'GRAN ') + u.split('/').pop().split('?')[0]) };
  return { codi: 404 };
};
r = acc('fotos_importa', { pas: 'llista', projecte: 'abc123', dataset: 'production' });
ok(r.ok && r.albums.length === 1 && r.albums[0].n === 2 && !r.albums[0].importat, 'llista: 1 àlbum amb 2 fotos (la que no és de Sanity no compta)');
ok(acc('fotos_importa', { pas: 'llista', projecte: 'ABC!', dataset: 'production' }).ok === false, 'un projecte no vàlid: refusat');
r = acc('fotos_importa', { pas: 'album', slug: 'castanyada', projecte: 'abc123', dataset: 'production' });
P = F.fotosPublics_();
ok(r.ok && r.importades === 2 && P.albums.length === 1 && P.albums[0].slug === 'castanyada' && P.albums[0].data === '2026-10-30' && P.albums[0].fotos.length === 2, 'importat i publicat (2 fotos, la data i l’adreça de Sanity)');
ok(Buffer.from(F.fotoPublica_({ f: P.albums[0].portada, m: 'm' }).b64, 'base64').toString() === 'MINI p1-10x10.jpg', 'la portada és la de Sanity (mini 480×480)');
ok(acc('fotos_importa', { pas: 'album', slug: 'castanyada', projecte: 'abc123', dataset: 'production' }).ja === true && acc('fotos_importa', { pas: 'llista', projecte: 'abc123', dataset: 'production' }).albums[0].importat, 'no es repeteix');

console.log('\n' + (n - ko) + ' correctes, ' + ko + ' errors'); process.exit(ko ? 1 : 0);

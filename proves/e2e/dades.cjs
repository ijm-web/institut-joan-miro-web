// Dades INVENTADES per a les proves e2e de GESTIO (cap nom ni dada real: no n'hi ha d'haver mai, en aquest directori).
// Genera el que tornen les accions del servidor que fa servir el Planificador 2: inici, c2_dades i horaris_dades.
'use strict';
const NIVELLS = ['1r ESO', '2n ESO', '3r ESO', '4t ESO', '1r BAT', '2n BAT', 'ESO-BAT'];
const DIES = ['dilluns', 'dimarts', 'dimecres', 'dijous', 'divendres'];
const MARC = { dies: DIES.slice(), franges: [
  { id: 'F1', inici: '08:00', fi: '09:00' }, { id: 'F2', inici: '09:00', fi: '10:00' }, { id: 'F3', inici: '10:00', fi: '11:00' },
  { id: 'E1', inici: '11:00', fi: '11:30', esbarjo: true }, { id: 'F4', inici: '11:30', fi: '12:30' }, { id: 'F5', inici: '12:30', fi: '13:30' },
  { id: 'E2', inici: '13:30', fi: '13:45', esbarjo: true }, { id: 'F6', inici: '13:45', fi: '14:45' }], no_lectives: {}, reunions: [] };
// docents inventats (cognoms de l'alfabet grec + «Prova»)
const PROFS = [['P01', 'Anna Alfa Prova', 'Català'], ['P02', 'Bernat Beta Prova', 'Català'], ['P03', 'Carla Gamma Prova', 'Castellà'], ['P04', 'David Delta Prova', 'Castellà'],
  ['P05', 'Elna Èpsilon Prova', 'Matemàtiques'], ['P06', 'Ferran Zeta Prova', 'Matemàtiques'], ['P07', 'Gina Eta Prova', 'Tecnologia'], ['P08', 'Hug Theta Prova', 'Tecnologia'],
  ['P09', 'Íria Iota Prova', 'Orientació'], ['P10', 'Jan Kappa Prova', 'Orientació'], ['P11', 'Laia Lambda Prova', 'Música'], ['P12', 'Marc Mu Prova', 'Educació Física']];
function c2() {
  const mat = [], agr = [], ec1 = [], codo = [], ec3 = [], ec4 = [];
  let nm = 0, na = 0, ne = 0;
  const M = (nivell, materia, ha, hb, tipus, esp) => { const x = { id: 'M' + (++nm), nivell, materia, tipus: tipus || 'comuna', hores_a: ha, hores_b: hb || 0, clau: '', especialitat_propia: esp, origen: '', observacions: '' }; mat.push(x); return x; };
  const A = (nivell, tipus, nom, grups) => { const x = { id: 'G' + (++na), nivell, tipus, nom, clau: '', grups: grups || [], itineraris: [] }; agr.push(x); return x; };
  const E = (m, a, hores, part) => { const x = { id: 'E' + (++ne), ec0: m.id, agr: a.id, part: part || 'A', hores }; ec1.push(x); return x; };
  const repart = {};   // especialitat → índex rotatiu de docent
  const docent = (esp, salta) => { const L = PROFS.filter((p) => p[2] === esp); if (!L.length) return ''; let i = repart[esp] || 0, p = L[i % L.length][0]; if (p === salta) { i++; p = L[i % L.length][0]; } repart[esp] = i + 1; return p; };
  const amb = (e1, esp, sub, hores) => { const y = { ec2: e1.id, sub: sub || '', hores: hores || e1.hores, especialitat: esp, separat: false, observacions: '', nou: false }; ec3.push(y); return y; };
  const grupsN = { '1r ESO': ['A', 'B', 'C', 'D'], '2n ESO': ['A', 'B'] };
  Object.keys(grupsN).forEach((niv) => {
    const GC = {}; grupsN[niv].forEach((g) => { GC[g] = A(niv, 'grup_classe', g); });
    const cat = M(niv, 'Català', 3, 0, 'comuna', 'Català'), cas = M(niv, 'Castellà', 3, 0, 'comuna', 'Castellà'), mates = M(niv, 'Matemàtiques', 4, 0, 'comuna', 'Matemàtiques');
    const tec = M(niv, 'Tecnologia', 2, 1, 'comuna', 'Tecnologia'), tut = M(niv, 'Tutoria', 1, 0, 'comuna', 'Orientació');
    const rob = M(niv, 'Optativa Robòtica', 2, 0, 'optativa', 'Tecnologia'), mus = M(niv, 'Optativa Música', 2, 0, 'optativa', 'Música');
    const gs = grupsN[niv], oR = A(niv, 'optativa', 'OPT-ROB', gs.slice()), oM = A(niv, 'optativa', 'OPT-MUS', gs.slice());
    const posa = (e1, esp, salta) => { const y = amb(e1, esp); const p = docent(esp, salta); if (p) ec4.push({ ec3: y.ec2 + '|' + y.sub, prof: p, observacions: '' }); return p; };
    gs.forEach((g) => {
      posa(E(cat, GC[g], 3), 'Català'); posa(E(cas, GC[g], 3), 'Castellà'); posa(E(mates, GC[g], 4), 'Matemàtiques'); posa(E(tec, GC[g], 2), 'Tecnologia');
      const g1 = A(niv, 'hores_b', 'G1-' + g + '-B', [g]), g2 = A(niv, 'hores_b', 'G2-' + g + '-B', [g]);
      posa(E(tec, g1, 1, 'B'), 'Tecnologia'); posa(E(tec, g2, 1, 'B'), 'Tecnologia');
      const et = E(tut, GC[g], 1), p1 = posa(et, 'Orientació');
      if (g === 'A') { codo.push(et.id); const y2 = amb({ id: et.id + '~2', hores: 1 }, 'Orientació'); ec4.push({ ec3: y2.ec2 + '|', prof: docent('Orientació', p1), observacions: '' }); }
    });
    posa(E(rob, oR, 2), 'Tecnologia'); posa(E(mus, oM, 2), 'Música');
  });
  const fases = {}; [1, 2, 3, 4, 5, 6, 7, 8].forEach((n) => { fases[n] = 'tancada'; });
  return { ok: true, fases, materies: mat, agrupaments: agr,
    carrecs: [{ id: 'CAR1', tipus: 'tutoria', nom: 'Tutors/es de 1r ESO', ambit: '1r ESO', profs: ['P01', 'P03'] }, { id: 'CAR2', tipus: 'coord_nivell', nom: 'Coordinació de 1r ESO', ambit: '1r ESO', profs: ['P09'] }],
    tutors_grup: [{ id: 'P05', nivell: '1r ESO', grup: 'C' }, { id: 'P02', nivell: '2n ESO', grup: 'A' }], ec1, codo, ec2: [], ec3, ec4, grups7: [], oferides: [], pcc4: {}, balanc_posicions: {},
    h2: {}, h2_marc: null, h2_aules: null, h2_prof: null, h2_guardies: null, h2_mat: null, h2_dist: null,
    aules: AULES.aules.map((a) => ({ id: a.id, nom: a.nom, tipus: a.tipus })),
    professorat: PROFS.map((p) => ({ id: p[0], nom: p[1], especialitat: p[2] })),
    professorat_hores: PROFS.map((p) => ({ id: p[0], nom: p[1], especialitat: p[2], carrec: '', jornada: 'completa', hores_lectives: 18 })),
    tipus_carrec: [], departaments: [], ambits_coord: [], organigrama: {}, cataleg_carrecs: [], nivells: NIVELLS, tipus: { ESO: ['comuna', 'diversitat', 'optativa'], BAT: ['comuna', 'modalitat', 'optativa'] },
    tipus_subgrup: ['diversitat', 'hores_b', 'optativa', 'altres', 'itinerari'], tipus_agr: { ESO: ['hores_b', 'diversitat', 'optativa', 'itinerari', 'altres'], BAT: ['modalitat', 'optativa', 'altres'], MULTI: ['hores_b', 'diversitat', 'optativa', 'itinerari', 'modalitat', 'altres'] },
    especialitats: ['Català', 'Castellà', 'Matemàtiques', 'Tecnologia', 'Orientació', 'Música', 'Educació Física'], sense_especialitat: 'Sense especialitat', importable: false, origen: 'copia' };
}
const AULES = { aules: [['A101', 'Aula 101', 'ordinaria'], ['A102', 'Aula 102', 'ordinaria'], ['A103', 'Aula 103', 'ordinaria'], ['A104', 'Aula 104', 'ordinaria'], ['TEC1', 'Taller 1', 'taller'],
  ['TEC2', 'Taller 2', 'taller'], ['INF1', 'Informàtica 1', 'informatica'], ['MUS1', 'Música', 'musica'], ['DES1', 'Desdoblament 1', 'desdoblament'], ['DES2', 'Desdoblament 2', 'desdoblament']]
  .map((a) => ({ id: a[0], nom: a[1], tipus: a[2], capacitat: 30, nom_clickedu: '', clau_clickedu: '' })),
  conjunts: [{ id: 'C1', nom: 'Desdoblaments', aules: ['DES1', 'DES2'] }, { id: 'C2', nom: 'Tallers', aules: ['TEC1', 'TEC2'] }, { id: 'C3', nom: 'Aules ordinàries', aules: ['A101', 'A102', 'A103', 'A104'] }] };
function horaris() {
  return { ok: true, esquema: {}, marc: JSON.parse(JSON.stringify(MARC)), per_defecte: false, nivells: ['1r ESO', '2n ESO', '3r ESO', '4t ESO', '1r BAT', '2n BAT', 'ESO-BAT'], dies: DIES.slice(), pot_desar: true,
    aules: JSON.parse(JSON.stringify(AULES)), aules_per_defecte: false, regles: { blocs_parallels: [], toves: { minimitzar_forats_docents: true, pesos: { forats: 3 } } }, regles_per_defecte: true,
    regles_motor: { obligatories: [{ text: 'Cap docent a dos llocs alhora', dades: 'professorat' }], toves: [{ regla: 'forats', text: 'Forats del professorat', unitat: 'forat', pes: 3 }] },
    tipus_aula: ['ordinaria', 'laboratori', 'informatica', 'idiomes', 'musica', 'gimnas', 'taller', 'dibuix', 'desdoblament', 'altres'], materies: [], sessions: [],
    professorat: PROFS.map((p) => ({ id: p[0], nom: p[1], especialitat: p[2], jornada: 'completa', hores_lectives: 18, hores_assignades: 0, fixes: [], prohibides: [], no_preferents: [], observacions: '', clau_clickedu: '', guardies: { o: 0, b: 0, p: 0 } })),
    subgrups: [], tipus_subgrup: ['diversitat', 'hores_b', 'optativa', 'altres', 'itinerari'], guardies: { demanda: {} }, tipus_guardia: { o: 'Ordinàries', b: 'Biblioteca', p: 'Pati' }, grups_nivell: {}, reunions: { reunions: [{ id: 'R1', nom: 'Reunió del planificador', nivell: '', hores: 1, franja: '', docents: ['P01', 'P02'] }] }, reunions_proposta: [] };
}
const INICI = { ok: true, email: 'prova@exemple.cat', nom: 'Usuari Prova', id_persona: 'P00', admin_global: true, dev: true, estat: 'obert', destacats: [], com_a: null, pot_entrar_com_a: false, avisos: { amonestacions: 0 },
  moduls: [{ id: 'horaris2', nom: 'Horaris · planificador 2', descripcio: '', ordre: 1, nivell: 'admin', grup: 'Ocult', ocult: true }, { id: 'pas', nom: 'PAS', descripcio: '', ordre: 2, nivell: 'consulta', grup: 'Personal' },
    { id: 'sistema', nom: 'Administració del sistema', descripcio: '', ordre: 99, nivell: 'admin', grup: 'Sistema' },
    // PAS 169 (el nivell real el posa el simulador segons srv.usuari)
    { id: 'avisos', nom: 'Avisos', descripcio: '', ordre: 30, nivell: 'admin', grup: 'Administració' }, { id: 'butlletins', nom: 'Butlletins', descripcio: '', ordre: 14, nivell: 'admin', grup: 'Comunicació' },
    { id: 'horaris_editor', nom: 'Horaris · editor', descripcio: '', ordre: 13, nivell: 'admin', grup: 'Horaris' },
    // PAS 181: Amonestacions i Revista
    { id: 'amonestacions', nom: 'Amonestacions', descripcio: '', ordre: 7, nivell: 'admin', grup: 'Alumnat' }, { id: 'revista', nom: 'Revista', descripcio: '', ordre: 31, nivell: 'admin', grup: 'Comunicació' },
    // PAS 186
    { id: 'destacats', nom: 'Destacats', descripcio: '', ordre: 29, nivell: 'admin', grup: 'Comunicació' }, { id: 'noticies', nom: 'Notícies', descripcio: '', ordre: 30, nivell: 'admin', grup: 'Comunicació' }, { id: 'fotos', nom: 'Fotos', descripcio: '', ordre: 31, nivell: 'admin', grup: 'Comunicació' },
    // PAS 170: Currículum 2 i Desiderata 2
    { id: 'curriculum2', nom: 'Currículum 2', descripcio: '', ordre: 901, nivell: 'admin', grup: 'Ocult', ocult: true }, { id: 'desiderata2', nom: 'Desiderata 2', descripcio: '', ordre: 902, nivell: 'admin', grup: 'Ocult', ocult: true }] };
// PAS 164: un mòdul de graella genèric (Tabulator amb els filtres de capçalera) amb un desplegable llarg (40 valors)
function graella() {
  const grups = []; ['1r ESO', '2n ESO', '3r ESO', '4t ESO', '1r BAT', '2n BAT'].forEach((n) => ['A', 'B', 'C', 'D', 'E', 'F', 'G'].forEach((l) => grups.push(n + ' ' + l)));
  const camps = [{ clau: 'nom', nom: 'Nom', tipus: 'text', valors: '', obligatori: 'si', visible: 'consulta' }, { clau: 'grup', nom: 'Grup-Classe', tipus: 'desplegable', valors: grups.join(','), obligatori: 'no', visible: 'consulta' }];
  const files = grups.map((g, i) => ({ id: 'PAS-' + (i + 1), data: '', desat_per: '', nom: 'Persona Prova ' + (i + 1), grup: g }));
  return { ok: true, modul: 'pas', nivell: 'consulta', obert: true, admin_global: false, amb_equips: false, nom_fila: 'persona', curs: '2026-2027', camps, files, versio: 1 };
}
module.exports = { c2, horaris, graella, INICI, PROFS, MARC };

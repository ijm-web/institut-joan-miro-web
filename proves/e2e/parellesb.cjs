// PAS 183 · Planificador 2 › «Parelles d'hores B…» (assistent): per a cada grup-classe, les maneres d'aparellar les matèries
// d'hores B, la puntuació (docents, aules, dies possibles, hores A) i, en muntar-les, els blocs X G1 + Y G2 i Y G1 + X G2 amb
// «el mateix dia». Dades INVENTADES. Ús: /home/claude/pw.sh proves/e2e/parellesb.cjs
'use strict';
/* global document */
const { obre, ok, prova, resum, servidor } = require('./entorn.cjs');

// 1r ESO: 4 matèries amb 1 h B (Tecnologia, de la base, i Anglès, Biologia i Projecte). A Projecte, el G2 el fa el mateix
// docent que el G1 d'Anglès (P01): la parella Anglès + Projecte és impossible (Anglès G1 + Projecte G2 alhora).
function ambHoresB() {
  const srv = servidor(), C = srv.C2;
  const nouId = (pre, L) => pre + (L.length + 900);
  const afegeix = (niv, materia, profs) => {
    const m = { id: nouId('M', C.materies), nivell: niv, materia, tipus: 'comuna', hores_a: 2, hores_b: 1, clau: '', especialitat_propia: 'Català', origen: '', observacions: '' }; C.materies.push(m);
    C.agrupaments.filter((a) => a.nivell === niv && a.tipus === 'hores_b').forEach((a, i) => {
      const e = { id: nouId('E', C.ec1), ec0: m.id, agr: a.id, part: 'B', hores: 1 }; C.ec1.push(e);
      C.ec3.push({ ec2: e.id, sub: '', hores: 1, especialitat: 'Català', separat: false, observacions: '', nou: false });
      C.ec4.push({ ec3: e.id + '|', prof: profs[i % 2], observacions: '' });
    });
  };
  [['Anglès', ['P01', 'P02']], ['Biologia', ['P03', 'P04']], ['Projecte', ['P05', 'P01']]].forEach((x) => afegeix('1r ESO', x[0], x[1]));
  return srv;
}
const menu = async (p, quin) => { await p.click('.gs-h2__menu > summary[title^="' + quin + '"]'); };
const totAlTaulell = async (p) => { for (let i = 0; i < 200; i++) { const b = p.locator('[data-h2="al-taulell"]').first(); if (!(await b.count())) break; await b.click(); } };
const obreAssistent = async (p) => { await menu(p, 'Blocs'); await p.click('[data-h2="parellesb"]'); await p.waitForSelector('.gs-h2__pbg'); };

(async () => {
  await prova('1 · L’assistent: opcions, impossibles i recomanada', async () => {
    const x = await obre({ srv: ambHoresB(), amplada: 1600 }); const p = x.page; await p.waitForSelector('[data-h2="buida"]');
    await totAlTaulell(p);
    await menu(p, 'Blocs'); await p.click('[data-h2="auto"][data-t="hb"]'); await p.waitForTimeout(150);   // primer, els itineraris automàtics (PAS 171)
    ok(await p.locator('#gsH2Taulell section[data-h2i]').count() >= 2, 'abans: itineraris automàtics G1/G2');
    await obreAssistent(p);
    const seccions = await p.locator('.gs-h2__pbg').count();
    ok(seccions >= 1, 'una secció per grup-classe (' + seccions + ')');
    const A = p.locator('.gs-h2__pbg').first();
    ok(/1r ESO A/.test(await A.locator('h4').textContent()), 'el primer, 1r ESO A');
    ok(await A.locator('tbody tr').count() === 4, '3 maneres d’aparellar 4 matèries (+ «No canviïs res»)');
    const imp = await A.locator('tr.is-imp').allTextContents();
    ok(imp.length === 1 && /Anglès \+ Projecte|Projecte \+ Anglès/.test(imp[0]) && /alhora/.test(imp[0]), 'Anglès + Projecte: impossible (el mateix docent alhora) · ' + (imp[0] || '').slice(0, 120));
    ok(await A.locator('tr.is-imp input[type=radio]').isDisabled(), 'la impossible no es pot triar');
    ok(await A.locator('tr.is-rec').count() === 1 && await A.locator('tr.is-rec input[type=radio]').isChecked(), 'una de recomanada, triada per defecte');
    ok(/5 · 5/.test(await A.locator('tr.is-rec .gs-h2__pbd').textContent()), 'dies possibles: 5 · 5 (cap franja prohibida)');
    await p.screenshot({ path: require('path').join(__dirname, 'sortida', 'parellesb.png') });
    ok(await p.locator('[data-pbtots]').count() === 3, '«La mateixa a tots els grups»: les 3 opcions');
    // «la mateixa a tots»: Tecnologia + Biologia · Anglès + Projecte no es pot (impossible a tots) → avís i no es tria
    const tots = p.locator('[data-pbtots]'); let tb = -1;
    for (let i = 0; i < 3; i++) if (/Anglès \+ Projecte|Projecte \+ Anglès/.test(await tots.nth(i).textContent())) tb = i;
    await tots.nth(tb).click(); await p.waitForTimeout(100);
    ok(/No es pot fer/.test(await p.textContent('#gsToast')), '«la mateixa a tots» amb una d’impossible: avisa');
    let bona = -1; for (let i = 0; i < 3; i++) if (/Tecnologia \+ Anglès|Anglès \+ Tecnologia/.test(await tots.nth(i).textContent())) bona = i;
    await tots.nth(bona).click(); await p.waitForTimeout(100);
    const triades = await p.$$eval('.gs-h2__pbg', (S) => S.map((s) => { const r = s.querySelector('input[type=radio]:checked'); return r ? r.closest('tr').textContent : ''; }));
    ok(triades.every((t) => /Tecnologia \+ Anglès|Anglès \+ Tecnologia/.test(t)), '«la mateixa a tots»: Tecnologia + Anglès · Biologia + Projecte a tots els grups');
    // munta
    await p.locator('#gsModalBtns button', { hasText: 'Munta les parelles' }).click(); await p.waitForTimeout(250);
    ok(/blocs d’hores B per parelles/.test(await p.textContent('#gsToast')), 'toast: ' + (await p.textContent('#gsToast')).slice(0, 100));
    await p.click('[data-h2="desa"]'); await p.waitForTimeout(300);
    const E = x.srv.conf.h2['1r ESO'];
    const blocs = Object.values(E.n).filter((z) => z.t === 'bloc' && z.cls === 'hb');
    ok(blocs.length === 4 * seccions, '4 blocs per grup-classe (' + blocs.length + ')');
    ok(!E.itin.some((it) => / · G\d$/.test(it.nom)) && !E.vinc.length, 'els itineraris automàtics s’han desfet');
    ok(E.mdia.length === 2 * seccions, '«el mateix dia»: 2 parelles per grup-classe (' + E.mdia.length + ')');
    const txt = await p.$$eval('#gsH2Taulell article.gs-h2__bloc--hb', (L) => L.map((a) => a.textContent));
    const A1 = txt.filter((t) => /G\d-A-B/.test(t));
    ok(A1.length === 4 && A1.filter((t) => /Tecnologia/.test(t) && /Anglès/.test(t)).length === 2 && A1.filter((t) => /Biologia/.test(t) && /Projecte/.test(t)).length === 2, '1r ESO A: 2 blocs Tecnologia+Anglès i 2 Biologia+Projecte');
    ok(await p.locator('#gsH2Taulell .gs-h2__rel--m').count() >= 2 * seccions, 'les targetes mostren la relació «=»');
    // es pot desfer d'un cop
    await p.click('[data-h2="undo"]'); await p.waitForTimeout(150);
    ok(await p.locator('#gsH2Taulell section[data-h2i]').count() >= 2, '↶ ho desfà (tornen els itineraris)');
    // tornar-hi: refà les parelles a partir de blocs «Hores B»
    await p.click('[data-h2="redo"]'); await p.waitForTimeout(150);
    await obreAssistent(p);
    ok(await p.locator('.gs-h2__pbg').first().locator('tbody tr').count() === 4, 'tornar-hi: també troba les S0 que ja són en blocs «Hores B»');
    await p.locator('#gsModalBtns button', { hasText: 'Cancel·la' }).click(); await p.waitForTimeout(100);
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });
  await prova('2 · Franges prohibides: menys dies possibles i avís', async () => {
    const srv = ambHoresB(), P01 = srv.H.professorat.filter((q) => q.id === 'P01')[0];
    P01.prohibides = ['dilluns', 'dimarts', 'dimecres', 'dijous'].flatMap((d) => (srv.H.marc.franges || []).filter((f) => !f.esbarjo).map((f) => d + ' ' + f.id));
    const x = await obre({ srv, amplada: 1600 }); const p = x.page; await p.waitForSelector('[data-h2="buida"]');
    await totAlTaulell(p); await obreAssistent(p);
    const A = p.locator('.gs-h2__pbg').first(), rec = A.locator('tr.is-rec');
    ok(await rec.count() === 1, 'n’hi ha una de recomanada');
    ok(/1 · 1/.test(await rec.locator('.gs-h2__pbd').textContent()), 'dies possibles: 1 · 1 (' + (await rec.locator('.gs-h2__pbd').textContent()) + ')');
    ok(/només 1 dia possible \(divendres\)/.test(await rec.textContent()), 'avís: «només 1 dia possible (divendres)»');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });
  resum();
})();

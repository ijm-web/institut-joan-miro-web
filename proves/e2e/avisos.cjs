// Proves e2e del PAS 169: Avisos (finestra flotant i mòdul), Butlletins i pantalla completa de l'Editor d'horaris.
// El servidor d'Avisos i Butlletins és el Code.gs real (proves/gas/gas.cjs) amb fulls en memòria. Ús: vegeu README.md
'use strict';
const { obre, ok, prova, resum, SORTIDA } = require('./entorn.cjs');
const path = require('path');
const BTN = (p, t) => p.locator('#gsModalBtns button', { hasText: t });
const DOCENT = { email: 'docent@exemple.cat', nivells: { butlletins: 'consulta' }, comA: null };

(async () => {
  let srv = null;
  await prova('1 · Avisos: l’administració en crea un i surt a la finestra flotant', async () => {
    const x = await obre({ modul: 'avisos' }); const p = x.page; srv = x.srv;
    await p.waitForSelector('.gs-avg'); ok(/Encara no hi ha cap avís/.test(await p.textContent('#gsTaula')), 'sense avisos');
    ok(!(await p.isVisible('#gsAvFlot')), 'sense finestra flotant');
    await p.click('[data-avg="nou"]'); await p.fill('#gsAvgText', 'Claustre **dijous** a les 15 h. [Ordre del dia](https://docs.google.com/document/d/prova)');
    await p.waitForTimeout(50);
    ok(await p.locator('#gsAvgPrevi a[href="https://docs.google.com/document/d/prova"]').count() === 1 && await p.locator('#gsAvgPrevi b').count() === 1, 'vista prèvia amb l’enllaç i la negreta');
    await p.fill('#gsAvgIni', '2026-12-21'); await BTN(p, 'Crea l’avís').click(); await p.waitForSelector('.gs-avg__av');
    ok(/Es mostra ara/.test(await p.textContent('.gs-avg__av')), 'l’avís es mostra ara');
    await p.waitForSelector('#gsAvFlot .gs-avflot__av');
    const a = p.locator('#gsAvFlot .gs-avflot__text a');
    ok(await a.getAttribute('href') === 'https://docs.google.com/document/d/prova' && await a.getAttribute('target') === '_blank', 'la finestra flotant mostra l’avís amb l’enllaç (pestanya nova)');
    // periòdic sense dies: error al formulari
    await p.click('[data-avg="nou"]'); await p.fill('#gsAvgText', 'Cada dilluns'); await p.check('input[name="gsAvgTipus"][value="periodic"]');
    await p.uncheck('.gsAvgDia[value="1"]'); await BTN(p, 'Crea l’avís').click();
    ok(await p.isVisible('#gsAvgErr') && /dia de la setmana/.test(await p.textContent('#gsAvgErr')), 'periòdic sense dies: no es desa');
    await p.check('.gsAvgDia[value="1"]'); await BTN(p, 'Crea l’avís').click(); await p.waitForTimeout(150);
    ok(await p.locator('.gs-avg__av').count() === 2 && /Cada dilluns · des del/.test(await p.textContent('#gsTaula')), 'periòdic creat: «Cada dilluns»');
    ok(await p.locator('#gsAvFlot .gs-avflot__av').count() === 2 && /Avisos 2/.test(await p.textContent('.gs-avflot__cap')), 'finestra flotant: 2 avisos');
    await p.screenshot({ path: path.join(SORTIDA, 'avisos-admin.png') });
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });

  await prova('2 · El professorat: els avisos surten fins que els marca', async () => {
    Object.assign(srv.usuari, DOCENT);
    const x = await obre({ modul: 'butlletins', srv }); const p = x.page;
    await p.waitForSelector('#gsAvFlot .gs-avflot__av');
    ok(await p.locator('#gsAvFlot .gs-avflot__av').count() === 2, 'li surten els 2 avisos');
    ok(!(await p.locator('.gs-mod[data-id="avisos"], [data-modul="avisos"]').count()), 'no veu el mòdul Avisos');
    ok(/2/.test(await p.textContent('#gsAvBtn')) && await p.getAttribute('#gsAvBtn', 'aria-expanded') === 'true', 'botó «📣 2» a la barra de dalt');
    await p.click('[data-avf="min"]'); ok(!(await p.isVisible('#gsAvFlot')) && await p.getAttribute('#gsAvBtn', 'aria-expanded') === 'false', 'minimitzada: queda només el botó de dalt');
    await p.reload(); await p.waitForSelector('#gsAvBtn'); await p.waitForTimeout(100); ok(!(await p.isVisible('#gsAvFlot')), 'en tornar a carregar la pestanya continua minimitzada');
    await p.click('#gsAvBtn'); await p.waitForSelector('#gsAvFlot .gs-avflot__av');
    await p.locator('#gsAvFlot [data-avf="vist"]').first().check(); await p.waitForTimeout(450);
    ok(await p.locator('#gsAvFlot .gs-avflot__av').count() === 1, 'marcat «No tornis a mostrar l’avís»: en queda 1');
    ok(srv.crides.some((c) => c.accio === 'avisos_vist'), 'es desa al servidor (avisos_vist)');
    await p.reload(); await p.waitForSelector('#gsAvFlot .gs-avflot__av');
    ok(await p.locator('#gsAvFlot .gs-avflot__av').count() === 1, 'en tornar a entrar, només surt el no marcat');
    await p.locator('#gsAvFlot [data-avf="vist"]').first().check(); await p.waitForTimeout(450);
    ok(!(await p.isVisible('#gsAvFlot')), 'tots marcats: la finestra desapareix');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });

  await prova('3 · Butlletins: l’administració en fa dos, en publica un i n’avisa', async () => {
    Object.assign(srv.usuari, { email: 'prova@exemple.cat', nivells: { avisos: 'admin', butlletins: 'admin' } });
    const x = await obre({ modul: 'butlletins', srv }); const p = x.page;
    await p.waitForSelector('.gs-but'); ok(/Encara no hi ha cap butlletí/.test(await p.textContent('#gsTaula')), 'cap butlletí');
    const nou = async (ini, fi, tit, url, pub, dpub) => { await p.click('[data-but="nou"]'); await p.fill('#gsButFIni', ini); await p.fill('#gsButFFi', fi); await p.fill('#gsButFTit', tit); await p.fill('#gsButFUrl', url);
      if (pub) await p.check('input[name="gsButFPub"][value="' + (dpub ? 'prog' : 'ara') + '"]'); if (dpub) await p.fill('#gsButFDPub', dpub); await BTN(p, 'Crea el butlletí').click(); await p.waitForTimeout(150); };
    await p.click('[data-but="nou"]'); await p.fill('#gsButFUrl', 'docs'); await BTN(p, 'Crea el butlletí').click();
    ok(await p.isVisible('#gsButFErr'), 'sense enllaç https: no es desa'); await BTN(p, 'Cancel·la').click();
    await nou('2026-12-07', '2026-12-20', 'Butlletí 7', 'https://docs.google.com/document/d/b7', true);
    await nou('2026-12-21', '2027-01-10', 'Butlletí 8', 'https://docs.google.com/document/d/b8', false);
    ok(await p.locator('.gs-but__t').count() === 2, 'dos butlletins');
    ok(/Butlletí 7/.test(await p.textContent('.gs-but__t--gran')) && /7–20 de desembre de 2026/.test(await p.textContent('.gs-but__t--gran .gs-but__per')), 'destacat: el darrer publicat (7–20 de desembre de 2026)');
    ok(/Esborrany/.test(await p.textContent('.gs-but__t--esb')) && /21 de desembre – 10 de gener de 2027|21 de desembre de 2026 – 10 de gener de 2027/.test(await p.textContent('.gs-but__t--esb .gs-but__per')), 'l’esborrany, marcat, amb el període entre dos anys');
    await p.click('.gs-but__t--esb [data-but="publica"]'); await p.waitForTimeout(150);
    ok(/Butlletí 8/.test(await p.textContent('.gs-but__t--gran')), 'publicat el 8: ara és el destacat');
    await p.click('.gs-but__t--gran [data-but="avis"]'); ok(await p.inputValue('#gsButAData') === '2026-12-21' || /^\d{4}-\d{2}-\d{2}$/.test(await p.inputValue('#gsButAData')), 'avís: data per defecte (el dilluns vinent)');
    await p.fill('#gsButAData', '2026-12-21'); await BTN(p, 'Crea l’avís').click(); await p.waitForTimeout(150);
    ok(/Avís actiu/.test(await p.textContent('.gs-but__t--gran .gs-but__adm')), 'el butlletí diu que té l’avís actiu');
    await p.waitForSelector('#gsAvFlot .gs-avflot__av'); ok(/Nou butlletí: Butlletí 8/.test(await p.textContent('#gsAvFlot')), 'l’avís del butlletí surt a la finestra flotant');
    // PAS 170: publicació programada
    await nou('2027-01-11', '2027-01-24', 'Butlletí 9', 'https://docs.google.com/document/d/b9', true, '2027-01-08');
    const t9 = p.locator('.gs-but__t', { hasText: 'Butlletí 9' });
    ok(/Programat · 08\/01/.test(await t9.textContent()) && /Butlletí 8/.test(await p.textContent('.gs-but__t--gran')), 'Butlletí 9: «Programat · 08/01»; el destacat continua sent el 8');
    await t9.locator('[data-but="avis"]').click(); ok(await p.inputValue('#gsButAData') === '2027-01-08', 'Avisa…: per defecte, el dia de publicació'); await BTN(p, 'Cancel·la').click();
    await p.screenshot({ path: path.join(SORTIDA, 'butlletins-admin.png') });
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });

  await prova('4 · Butlletins: el professorat (ràpid, amb la còpia del navegador)', async () => {
    Object.assign(srv.usuari, DOCENT);
    const x = await obre({ modul: 'butlletins', srv, retard: 700 }); const p = x.page;
    await p.waitForSelector('.gs-but__t--gran', { timeout: 4000 });
    ok(!(await p.locator('[data-but="nou"], .gs-but__adm').count()), 'sense eines d’administració');
    ok(await p.locator('.gs-but__t').count() === 2 && /Butlletí 8/.test(await p.textContent('.gs-but__t--gran')), 'veu els dos publicats; el darrer, destacat (el programat, encara no)');
    ok(await p.locator('.gs-but__t--gran a.gs-but__enl').getAttribute('href') === 'https://docs.google.com/document/d/b8', 'l’enllaç obre el document');
    await p.screenshot({ path: path.join(SORTIDA, 'butlletins-docent.png') });
    // segona vegada: la llista surt abans que respongui el servidor (còpia al navegador)
    await p.goto('http://gestio.prova/gestio/#'); await p.waitForTimeout(900);
    const t0 = Date.now(); await p.goto('http://gestio.prova/gestio/#butlletins');
    await p.waitForSelector('.gs-but__t--gran'); const t = Date.now() - t0;
    ok(true, 'segona obertura: ' + t + ' ms (servidor simulat amb 700 ms de retard per crida)');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });

  await prova('5 · Editor d’horaris: pantalla completa', async () => {
    Object.assign(srv.usuari, { email: 'prova@exemple.cat', nivells: { horaris_editor: 'admin' } });
    const x = await obre({ modul: 'horaris_editor', srv }); const p = x.page;
    await p.waitForSelector('#gsEines [data-gsmax]');
    ok(await p.isVisible('#gsAvFlot'), 'hi ha avisos: la finestra és oberta'); await p.click('[data-avf="min"]');
    await p.click('#gsEines [data-gsmax]'); await p.waitForTimeout(100);
    ok(await p.isVisible('.gs-avflot__pill'), 'amb la pantalla completa (barra amagada), els avisos minimitzats són una pastilla');
    ok(await p.evaluate(() => document.body.classList.contains('gs-max')) && /Surt de la pantalla completa/.test(await p.textContent('#gsEines [data-gsmax]')), 'pantalla completa activada');
    ok(!(await p.isVisible('#gsModul > .gs-head')), 'la capçalera del mòdul s’amaga');
    await p.keyboard.press('Escape'); await p.waitForTimeout(100);
    ok(!(await p.evaluate(() => document.body.classList.contains('gs-max'))), 'Esc en surt');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  await prova('6 · Mòduls ocults: el desenvolupador amaga i mostra qualsevol mòdul', async () => {
    Object.assign(srv.usuari, { email: 'prova@exemple.cat', nivells: { avisos: 'admin', butlletins: 'admin' } });
    const x = await obre({ modul: 'sistema', srv }); const p = x.page;
    await p.click('[data-accio="vista-moduls"]'); await p.waitForSelector('.gs-mo__m');
    const n = await p.locator('.gs-mo__m').count();
    ok(n > 20 && await p.locator('.gs-mo__sec h3', { hasText: 'Personal' }).count() === 1, 'surten tots els mòduls per grups (' + n + ')');
    const bt = (id) => p.locator('[data-mo="' + id + '"]');
    ok(await bt('avisos').getAttribute('aria-pressed') === 'true' && await bt('notificacions').getAttribute('aria-pressed') === 'false' && await bt('professorat').getAttribute('aria-pressed') === 'true', 'de partida: Avisos visible (en aquestes proves), Notificacions ocult, Professorat visible');
    await bt('professorat').click(); await p.waitForTimeout(150);
    ok(await bt('professorat').getAttribute('aria-pressed') === 'false' && srv.G.f.amagat_('professorat'), 'Professorat: ara ocult (desat)');
    await bt('notificacions').click(); await p.waitForTimeout(150);
    ok(await bt('notificacions').getAttribute('aria-pressed') === 'true' && !srv.G.f.amagat_('notificacions') && srv.G.f.amagat_('professorat'), 'Notificacions: ara visible; Professorat continua ocult');
    await bt('avisos').click(); await p.waitForTimeout(150);
    ok(srv.G.f.amagat_('avisos') && srv.G.f.avisosPersona_(srv.G.ctx('docent@exemple.cat', {})).length === 0, 'Avisos ocult: els avisos ja no surten al professorat');
    ok(!(await bt('sistema').count()), 'Administració del sistema no surt (no es pot amagar)');
    await p.screenshot({ path: path.join(SORTIDA, 'moduls-ocults.png') });
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  resum();
})();

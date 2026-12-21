// PAS 181 · Mòdul REVISTA (GESTIO i pàgina pública Projectes › Revista MésJoanmi) i AMONESTACIONS («Compactar alumnat» i
// diversos alumnes a «Nova amonestació»). Code.gs real (simulador gas.cjs) i dades INVENTADES.
// Ús: /home/claude/pw.sh proves/e2e/revista.cjs  (la pàgina pública necessita nunjucks: npm i nunjucks; si no hi és, se salta)
'use strict';
/* global document */
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const { obre, ok, prova, resum, servidor, SORTIDA } = require('./entorn.cjs');
const BTN = (p, t) => p.locator('#gsModalBtns button', { hasText: t });
const ARREL = path.resolve(__dirname, '..', '..');

(async () => {
  await prova('1 · GESTIO › Revista: enllaços (alta, modificació, baixa) i text de presentació', async () => {
    const x = await obre({ modul: 'revista' }); const p = x.page, srv = x.srv;
    await p.waitForSelector('[data-rev="nou"]');
    ok(/Encara no hi ha cap enllaç/.test(await p.textContent('#gsTaula')), 'buit: «Encara no hi ha cap enllaç»');
    ok(await p.getAttribute('#gsEines a[href="/projectes-revista-mesjoanmi.html"]', 'target') === '_blank', '«Veure al web» obre la pàgina pública en una pestanya nova');
    for (const [t, d, u] of [['Número 1', '2026-06-15', 'https://exemple.cat/n1.pdf'], ['Número 2', '2026-12-18', 'https://exemple.cat/n2.pdf']]) {
      await p.click('[data-rev="nou"]'); await p.waitForSelector('#gsRevFTit');
      await p.fill('#gsRevFTit', t); await p.fill('#gsRevFData', d); await p.fill('#gsRevFUrl', u);
      await BTN(p, 'Afegeix').click(); await p.waitForFunction((n) => document.querySelectorAll('.gs-rev__taula tbody tr').length === n, t === 'Número 1' ? 1 : 2);
    }
    ok((await p.locator('.gs-rev__taula tbody tr').first().textContent()).includes('Número 2'), 'llista: el més nou primer');
    ok(await p.getAttribute('.gs-rev__taula tbody tr:first-child a.gs-ico-btn', 'target') === '_blank', 'el PDF s’obre en una pestanya nova');
    // validació
    await p.click('[data-rev="nou"]'); await p.waitForSelector('#gsRevFTit'); await p.fill('#gsRevFTit', 'Sense enllaç'); await BTN(p, 'Afegeix').click();
    ok(await p.isVisible('#gsRevFErr') && /https/.test(await p.textContent('#gsRevFErr')), 'sense enllaç https: no es desa');
    await BTN(p, 'Cancel·la').click(); await p.waitForTimeout(150);
    // modificació
    await p.locator('.gs-rev__taula tbody tr', { hasText: 'Número 1' }).locator('[data-rev="edita"]').click(); await p.waitForSelector('#gsRevFTit');
    await p.fill('#gsRevFTit', 'Número 1 · Juny'); await p.fill('#gsRevFDesc', 'Especial final de curs'); await BTN(p, 'Desa').click();
    await p.waitForFunction(() => /Número 1 · Juny/.test(document.getElementById('gsTaula').textContent));
    ok(/Especial final de curs/.test(await p.textContent('#gsTaula')), 'modificació (títol i descripció)');
    // text de presentació amb previsualització
    ok(await p.isDisabled('[data-rev="desa-text"]'), '«Desa el text» desactivat sense canvis');
    await p.fill('#gsRevText', 'La revista de l’**institut**.\n\nFeta per l’alumnat. [Més](https://exemple.cat)');
    ok(await p.locator('#gsRevPrevi strong').count() === 1 && await p.locator('#gsRevPrevi p').count() === 2 && await p.getAttribute('#gsRevPrevi a', 'href') === 'https://exemple.cat', 'previsualització: paràgrafs, negreta i enllaç');
    ok(/canvis sense desar/.test(await p.textContent('#gsRevCompte')), 'comptador: «canvis sense desar»');
    await p.click('[data-rev="desa-text"]'); await p.waitForFunction(() => document.querySelector('[data-rev="desa-text"]').disabled);
    ok(/Feta per l’alumnat/.test(srv.G.f.revistaPublics_().text), 'el text desat és el que veu el web');
    // baixa
    await p.locator('.gs-rev__taula tbody tr', { hasText: 'Número 2' }).locator('[data-rev="esborra"]').click(); await BTN(p, 'Esborra').click();
    await p.waitForFunction(() => document.querySelectorAll('.gs-rev__taula tbody tr').length === 1);
    ok(srv.G.f.revistaPublics_().enllacos.length === 1, 'baixa: el web ja no el veu');
    await p.screenshot({ path: path.join(SORTIDA, 'revista-gestio.png') });
    // consulta: ho veu, però no ho pot canviar
    srv.usuari.nivells.revista = 'consulta';
    await p.click('[data-accio="mod-actualitza"]'); await p.waitForTimeout(300);
    ok(!(await p.locator('[data-rev="nou"], #gsRevText, [data-rev="edita"]').count()) && /Feta per l’alumnat/.test(await p.textContent('#gsRevPrevi')), 'consulta: veu el text i la llista, sense botons d’edició');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });

  await prova('2 · Pàgina pública Projectes › Revista MésJoanmi', async () => {
    let nunjucks; try { nunjucks = require('nunjucks'); } catch (e) { console.log('  (sense nunjucks: se salta)'); return; }
    const srv = servidor(), G = srv.G, ctx = G.ctx('e@exemple.cat', { revista: 'edicio' });
    G.f.revistaAccio_(ctx, { action: 'revista_text_desa', text: 'Benvinguts a la **Revista MésJoanmi**.\n\nLa fa l’alumnat. <script>alert(1)</script>' });
    G.f.revistaAccio_(ctx, { action: 'revista_desa', titol: 'Número 1', data_publicacio: '2026-06-15', url: 'https://exemple.cat/n1.pdf', descripcio: 'Final de curs' });
    G.f.revistaAccio_(ctx, { action: 'revista_desa', titol: 'Número 2 <b>nou</b>', data_publicacio: '2026-12-18', url: 'https://exemple.cat/n2.pdf' });
    G.f.revistaAccio_(ctx, { action: 'revista_desa', titol: 'Especial', url: 'https://exemple.cat/esp.pdf' });
    const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(path.join(ARREL, 'src', '_includes')));
    const cos = env.render('revista.njk', { lang: 'ca', heroTitle: 'Projectes', heroSubtitle: 'Revista MésJoanmi' });
    const css = ['projecte.css', 'revista.css'].map((f) => fs.readFileSync(path.join(ARREL, 'src', 'assets', 'css', f), 'utf8')).join('\n');
    const html = '<!doctype html><html lang="ca"><head><meta charset="utf-8"><style>:root{--color-blue:#1C0CBC;--color-orange:#E8600C;--color-border:#E9EAEE;--color-text-muted:#6b7280;--color-text:#1E1E2A}' +
      'body{margin:0;font-family:system-ui,sans-serif}.qs-hero{position:relative;height:220px;background:#1C0CBC;color:#fff}.qs-hero img{display:none}.qs-hero__box{padding:60px 48px}.qs-hero__title,.qs-hero__subtitle{display:block}' + css + '</style></head><body>' + cos + '</body></html>';
    const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1300, height: 1100 } }), errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    let falla = false;
    await page.route('**/*', (route) => { const u = new URL(route.request().url());
      if (u.pathname === '/projectes-revista-mesjoanmi.html') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html });
      if (u.pathname === '/assets/js/revista.js') return route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(path.join(ARREL, 'src', 'assets', 'js', 'revista.js')) });
      if (u.pathname === '/api/gestio-publics') return falla ? route.fulfill({ status: 502, contentType: 'application/json', body: '{"ok":false}' }) : route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(G.f.publics_(u.searchParams.get('quin'))) });
      return route.fulfill({ status: 204, body: '' }); });
    await page.goto('http://web.prova/projectes-revista-mesjoanmi.html'); await page.waitForSelector('.rv-num');
    ok(await page.locator('.rv-num').count() === 3, 'els tres números');
    ok((await page.locator('.rv-num').first().textContent()).includes('Número 2') && await page.locator('.rv-num--darrer').count() === 1, 'el més nou primer i destacat');
    ok(/18 de desembre del? 2026/.test(await page.textContent('.rv-num--darrer')), 'la data, en català (' + await page.textContent('.rv-num--darrer .rv-num__data') + ')');
    ok(await page.getAttribute('.rv-num__a', 'target') === '_blank' && await page.getAttribute('.rv-num__a', 'rel') === 'noopener', 'els PDF s’obren en una pestanya nova');
    ok(await page.locator('#rvPresentacio p').count() === 2 && await page.locator('#rvPresentacio strong').count() === 1, 'el text: paràgrafs i negreta');
    ok(!(await page.locator('#rvPresentacio script, .rv-num__tit b').count()) && /<b>nou<\/b>/.test(await page.textContent('.rv-num--darrer .rv-num__tit')), 'el contingut s’escapa (cap HTML de GESTIO s’executa)');
    await page.screenshot({ path: path.join(SORTIDA, 'revista-web.png'), fullPage: true });
    await page.setViewportSize({ width: 390, height: 900 }); await page.waitForTimeout(100);
    const amp = await page.evaluate(() => document.documentElement.scrollWidth); ok(amp <= 392, 'al mòbil, sense desplaçament horitzontal (' + amp + ' px)');
    await page.screenshot({ path: path.join(SORTIDA, 'revista-web-mobil.png'), fullPage: true });
    falla = true; await page.reload(); await page.waitForFunction(() => /no es pot mostrar/.test(document.getElementById('rvEstat').textContent));
    ok(true, 'si el servidor falla: «Ara mateix no es pot mostrar la revista…»');
    ok(!errs.length, 'sense errors de JavaScript ' + errs.join(' | ')); await b.close();
  });

  await prova('3 · Amonestacions: «Compactar alumnat»', async () => {
    const x = await obre({ modul: 'amonestacions', amplada: 1600 }); const p = x.page;
    await p.waitForSelector('#gsAmComp'); await p.waitForSelector('.tabulator-row');
    const ordre = await p.evaluate(() => { const e = document.getElementById('gsEines'), q = (s) => [].indexOf.call(e.querySelectorAll('*'), e.querySelector(s));
      return [q('[data-accio="amon-informes"]'), q('#gsAmComp'), q('[data-accio="recarrega"]')]; });
    ok(ordre[0] >= 0 && ordre[0] < ordre[1] && ordre[1] < ordre[2], 'el checkbox és entre «Informes setmanals» i «Actualitza»');
    const files = () => p.locator('.tabulator-row').count();
    ok(await files() === 5, 'sense compactar: les 5 del curs actual');
    await p.check('#gsAmComp'); await p.waitForTimeout(200);
    ok(await files() === 3, 'compactat: una fila per alumne/a (3)');
    const n = await p.$$eval('.tabulator-row', (rs) => rs.map((r) => { const b = r.querySelector('.gs-amon-n'); return (r.textContent.match(/Inventada|Suposat|Fictícia/) || [''])[0] + ':' + (b ? b.textContent : '-'); }).sort().join(' '));
    ok(n === 'Fictícia:1 Inventada:3 Suposat:1', 'comptadors: ' + n);
    ok(/01\/12\/2026/.test(await p.locator('.tabulator-row', { hasText: 'Inventada' }).textContent()), 'la fila d’Anna és la darrera (01/12/2026)');
    ok(/3 amonestacions .*període: curs 2026-2027/.test(await p.getAttribute('.tabulator-row:has-text("Inventada") .gs-amon-n', 'title')), 'hover: explica el comptador (segons el període)');
    // PAS 182: el doble clic obre la finestra amb TOTES les amonestacions de l'alumne/a (del període), no només la de la fila
    await p.locator('.tabulator-row', { hasText: 'Inventada' }).locator('.tabulator-cell[tabulator-field="alumne"]').dblclick(); await p.waitForSelector('.gs-amsan__llista');
    ok(await p.locator('.gs-amsan__llista > li').count() === 3 && /Amonestacions \(3\)/.test(await p.textContent('.gs-amsan__dre h4')), 'compactat: el doble clic mostra les 3 d’Anna (' + (await p.textContent('.gs-amsan__dre h4')).trim() + ')');
    await p.locator('#gsModalBtns button', { hasText: 'Tanca' }).click(); await p.waitForTimeout(150);
    await p.selectOption('#gsAmPer', 'tots'); await p.waitForTimeout(200);
    ok(await p.locator('.tabulator-row:has-text("Fictícia") .gs-amon-n').textContent() === '2', 'període «Tots»: Carla en té 2');
    await p.selectOption('#gsAmPer', 'curs'); await p.waitForTimeout(150);
    await p.reload(); await p.waitForSelector('.tabulator-row'); await p.waitForTimeout(200);
    ok(await p.isChecked('#gsAmComp') && await files() === 3, 'es recorda');
    await p.uncheck('#gsAmComp'); await p.waitForTimeout(200);
    ok(await files() === 5 && !(await p.locator('.gs-amon-n').count()), 'descompactat: les 5 i sense comptador');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });

  await prova('4 · Amonestacions: «Nova amonestació» amb diversos alumnes', async () => {
    const x = await obre({ modul: 'amonestacions', amplada: 1600 }); const p = x.page, srv = x.srv;
    await p.waitForSelector('.tabulator-row'); await p.click('[data-accio="amon-nova"]'); await p.waitForSelector('#gsAmCerca');
    for (const q of ['Imaginari', 'Suposat']) { await p.fill('#gsAmCerca', q); await p.waitForSelector('#gsAmLlista:not([hidden]) li[data-i]'); await p.keyboard.press('Enter'); }
    ok(await p.locator('.gs-amon__xip').count() === 2 && await p.inputValue('#gsAmCerca') === '', 'dos alumnes (xips), un darrere l’altre');
    ok(await p.inputValue('#gsAmGrup') === '3r ESO B, 2n ESO B', 'grup-classe: els de tots dos');
    ok(/2 alumnes/.test(await p.textContent('#gsModalTitol')), 'títol: «Nova amonestació (2 alumnes)»');
    await p.fill('#gsAmCerca', 'Inventada'); await p.waitForSelector('#gsAmLlista li[data-i]'); await p.keyboard.press('Enter');
    await p.click('.gs-amon__xip:has-text("Inventada") button'); ok(await p.locator('.gs-amon__xip').count() === 2, '× treu un alumne');
    await p.fill('#gsAmCerca', 'Imaginari'); await p.waitForTimeout(100);
    ok(/Cap alumne/.test(await p.textContent('#gsAmLlista')), 'un alumne ja triat no torna a sortir a la llista');
    await p.fill('#gsAmCerca', '');
    await p.fill('#gsAmFets', 'Han sortit de l’aula sense permís durant la classe de música.');
    await BTN(p, 'Desa').click();
    await p.waitForFunction(() => document.querySelectorAll('.tabulator-row').length === 7);
    const rows = srv.G.fulls.amonestacions.v.slice(1).filter((r) => /sense permís/.test(r.join('|')));
    ok(rows.length === 2, 'dues amonestacions desades (una per alumne/a), amb el mateix contingut');
    await p.waitForFunction(() => document.querySelectorAll('.tabulator-row a.gs-ico-btn[href*="AMO-00007"], .tabulator-row a.gs-ico-btn[href*="AMO-00008"]').length === 2, null, { timeout: 4000 }).catch(() => {});
    ok(await p.locator('.tabulator-row a.gs-ico-btn[href*="AMO-0000"]').count() >= 2, 'els PDF es fan en segon pla (un darrere l’altre)');
    ok(srv.crides.filter((c) => c.accio === 'amonestacio_nova').length === 1, 'una sola crida al servidor');
    // un sol alumne, com sempre
    await p.click('[data-accio="amon-nova"]'); await p.waitForSelector('#gsAmCerca');
    await p.fill('#gsAmCerca', 'Fictícia'); await p.waitForSelector('#gsAmLlista li[data-i]'); await p.keyboard.press('Enter');
    await p.fill('#gsAmFets', 'Ha fet servir el mòbil a classe sense permís del professor.'); await BTN(p, 'Desa').click();
    await p.waitForFunction(() => document.querySelectorAll('.tabulator-row').length === 8);
    ok(true, 'un sol alumne: també funciona');
    await p.screenshot({ path: path.join(SORTIDA, 'amonestacions-multi.png') });
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });
  resum();
})();

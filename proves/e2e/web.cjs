// PAS 186 · Mòduls DESTACATS i NOTÍCIES (GESTIO) i la portada i la pàgina Notícies del web (ca, es, en), amb el Code.gs real
// (simulador gas.cjs) i dades INVENTADES. La portada i la pàgina Notícies es proven amb el seu pageScript (front matter) en
// una pàgina mínima (sense la plantilla base). Ús: /home/claude/pw.sh proves/e2e/web.cjs
'use strict';
/* global document */
const path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const { obre, ok, prova, resum, servidor, SORTIDA } = require('./entorn.cjs');
const BTN = (p, t) => p.locator('#gsModalBtns button', { hasText: t });
const ARREL = path.resolve(__dirname, '..', '..');

// el front matter (YAML) de les 6 pàgines → { fitxer: { lang, script, body, css } }
function pagines() {
  const py = "import yaml,re,json,sys\no={}\nfor f in sys.argv[1:]:\n s=open(f,encoding='utf-8').read(); m=re.match(r'^---\\n(.*?)\\n---\\n(.*)$',s,re.S); fm=yaml.safe_load(m.group(1))\n o[f]={'lang':fm.get('lang','ca'),'script':fm.get('pageScript',''),'body':m.group(2),'css':fm.get('pageStyles','')}\nprint(json.dumps(o))";
  const fs = ['index.html', 'es/index.html', 'en/index.html', 'noticies.html', 'es/noticies.html', 'en/noticies.html'].map((f) => path.join(ARREL, 'src', f));
  const o = JSON.parse(execFileSync('python3', ['-c', py].concat(fs), { encoding: 'utf8' }));
  const r = {}; Object.keys(o).forEach((k) => { r[path.relative(path.join(ARREL, 'src'), k)] = o[k]; }); return r;
}

(async () => {
  await prova('1 · GESTIO › Destacats i Notícies: contingut inicial, alta, modificació, baixa i estat', async () => {
    const x = await obre({ modul: 'destacats', amplada: 1500 }); const p = x.page, srv = x.srv; srv.G.f.webInicial_();
    await p.click('[data-accio="mod-actualitza"]'); await p.waitForSelector('.gs-web__taula');
    ok(await p.locator('.gs-web__taula tbody tr').count() === 2, 'dos destacats inicials');
    ok(/Benvinguts/.test(await p.textContent('.gs-web__taula')) && /Reunió de famílies/.test(await p.textContent('.gs-web__taula')) && /fins al 20\/01\/2027/.test(await p.textContent('.gs-web__taula')), 'benvinguda i reunió (fins al 20/01/2027)');
    ok(await p.locator('.gs-web__taula tbody tr:first-child .gs-web__l.is-on').count() === 3, 'amb les tres versions (CA ES EN)');
    await p.click('[data-web="nou"]'); await p.waitForSelector('#gsWebTca');
    await p.fill('#gsWebD', '2027-01-10'); await p.fill('#gsWebTca', 'Jornada de portes obertes');
    await p.fill('#gsWebXca', 'Us hi esperem:\n\n- **Dissabte** al matí\n- [Inscripció](https://exemple.cat)');
    ok(await p.locator('#gsWebP ul li').count() === 2 && await p.locator('#gsWebP strong').count() === 1, 'previsualització: llista i negreta');
    ok(/Jornada de portes obertes/.test(await p.textContent('#gsWebP')), 'previsualització: també el títol');
    await p.click('.gs-web__trad summary'); await p.fill('#gsWebTes', 'Jornada de puertas abiertas'); await p.fill('#gsWebXes', 'Os esperamos.');
    ok(/puertas abiertas/.test(await p.textContent('#gsWebP')) && /castellà/.test(await p.textContent('#gsWebPl')), 'previsualització de la traducció que s’edita (castellà)');
    await p.fill('#gsWebXca', 'Us hi esperem:\n\n- **Dissabte** al matí\n- [Inscripció](https://exemple.cat)');
    ok(/català/.test(await p.textContent('#gsWebPl')), 'i torna al català en editar-lo');
    await BTN(p, 'Afegeix').click(); await p.waitForFunction(() => document.querySelectorAll('.gs-web__taula tbody tr').length === 3);
    ok(/Programat/.test(await p.textContent('.gs-web__taula tbody tr:first-child')), 'amb data futura: «Programat» (i el primer de la llista)');
    ok(srv.crides.some((c) => c.accio === 'destacatsweb_desa') && !srv.crides.some((c) => c.accio === 'destacats_desa'), 'PAS 186b: desa amb «destacatsweb_desa» (no amb «destacats_desa», que és l’estrella de la portada de GESTIO)');
    ok(!srv.G.f.webPublics_('destacats').files.some((d) => /portes obertes/.test(d.titol.ca)), 'el web encara no el veu');
    await p.locator('.gs-web__taula tbody tr', { hasText: 'portes obertes' }).locator('[data-web="edita"]').click(); await p.waitForSelector('#gsWebTca');
    await p.fill('#gsWebD', srv.G.f.avuiWeb_()); await BTN(p, 'Desa').click(); await p.waitForTimeout(250);
    ok(srv.G.f.webPublics_('destacats').files.length === 3, 'amb la data d’avui: publicat');
    await p.locator('.gs-web__taula tbody tr', { hasText: 'portes obertes' }).locator('[data-web="esborra"]').click(); await BTN(p, 'Esborra').click();
    await p.waitForFunction(() => document.querySelectorAll('.gs-web__taula tbody tr').length === 2);
    ok(true, 'baixa');
    await p.screenshot({ path: path.join(SORTIDA, 'web-destacats.png') });
    // Notícies
    await p.goto('http://gestio.prova/gestio/#noticies'); await p.waitForSelector('.gs-web__taula');
    ok(await p.locator('.gs-web__taula tbody tr').count() === 1 && /Inici de classes \(després de Nadal\)/.test(await p.textContent('.gs-web__taula')), 'una notícia inicial: inici de classes');
    await p.click('[data-web="nou"]'); await p.waitForSelector('#gsWebTca');
    ok(await p.locator('#gsWebI').count() === 1 && !(await p.locator('#gsWebTes').count()), 'notícia: amb imatge i sense traduccions');
    await p.fill('#gsWebTca', ''); await BTN(p, 'Afegeix').click();
    ok(await p.isVisible('#gsWebErr'), 'sense títol: no es desa'); await BTN(p, 'Cancel·la').click();
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | '));
  });

  await prova('2 · Web: portada (2 destacats i notícies) i pàgina Notícies, en català, castellà i anglès', async () => {
    const srv = servidor(), G = srv.G, F = G.f; F.webInicial_();
    const ED = G.ctx('e@exemple.cat', { destacats: 'edicio', noticies: 'edicio' });
    const AV = F.avuiWeb_(), ahir = new Date(new Date(AV + 'T12:00:00').getTime() - 864e5).toISOString().slice(0, 10);
    F.webAccio_(ED, { action: 'destacatsweb_desa', data: ahir, titol_ca: 'Un de més antic', text_ca: 'No ha de sortir a la portada (només 2).' });
    F.webAccio_(ED, { action: 'noticiesweb_desa', data: ahir, titol: 'Notícia <b>amb</b> HTML', text: 'Primer.\n\n<script>alert(1)</script>', imatge: 'https://exemple.cat/foto.jpg' });
    const P = pagines(); let falla = false;
    const b = await chromium.launch(); const errs = [];
    for (const f of ['index.html', 'es/index.html', 'en/index.html', 'noticies.html', 'es/noticies.html', 'en/noticies.html']) {
      const pg = P[f], page = await b.newPage({ viewport: { width: 1300, height: 1000 } }); page.on('pageerror', (e) => errs.push(f + ': ' + e.message));
      const html = '<!doctype html><html lang="' + pg.lang + '"><head><meta charset="utf-8"><style>' + (pg.css || '') + '</style></head><body>' + pg.body + '<script>' + pg.script + '</script></body></html>';
      await page.route('**/*', (route) => { const u = new URL(route.request().url());
        if (u.pathname === '/pagina.html') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html });
        if (u.pathname === '/api/gestio-publics') return falla ? route.fulfill({ status: 502, contentType: 'application/json', body: '{"ok":false}' }) : route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(F.publics_(u.searchParams.get('quin'))) });
        return route.fulfill({ status: 204, body: '' }); });
      await page.goto('http://web.prova/pagina.html');
      if (/index/.test(f)) {
        await page.waitForSelector('.destacat-card'); await page.waitForSelector('.noticia-card');
        const tit = await page.$$eval('.destacat-card__title', (L) => L.map((t) => t.textContent));
        const esp = { ca: /Benvinguts/, es: /Bienvenidos/, en: /Welcome/ }[pg.lang];
        ok(tit.length === 2 && tit.some((t) => esp.test(t)) && !tit.some((t) => /més antic/.test(t)), f + ': 2 destacats en el seu idioma (' + tit.join(' · ') + ')');
        ok(/(desembre|diciembre|December)/.test(await page.textContent('.destacat-card__date')), f + ': la data, en el seu idioma (' + await page.textContent('.destacat-card__date') + ')');
        ok(await page.locator('.noticia-card').count() === 2 && /&lt;b&gt;|<b>amb<\/b>/.test(await page.innerHTML('.noticies-grid')) && !(await page.locator('.noticia-card h3 b').count()), f + ': notícies, amb el títol escapat');
        ok((await page.getAttribute('.noticia-card__btn', 'href')).startsWith('noticies.html#noticia-' + AV + '-inici-de-classes'), f + ': +INFO enllaça a la notícia');
        if (f === 'index.html') await page.screenshot({ path: path.join(SORTIDA, 'web-portada.png'), fullPage: true });
      } else {
        await page.waitForSelector('.noticia-item');
        ok(await page.locator('.noticia-item').count() === 2 && await page.locator('#noticia-' + AV + '-inici-de-classes-despres-de-nadal').count() === 1, f + ': les 2 notícies, amb l’ancoratge');
        ok(!(await page.locator('.noticia-item script').count()) && await page.locator('.noticia-item__img').count() === 1, f + ': el text s’escapa i la imatge hi és');
        if (f === 'noticies.html') { falla = true; await page.reload(); await page.waitForSelector('.noticies-empty'); ok(/No s'han pogut/.test(await page.textContent('.noticies-empty')), 'si el servidor falla, ho diu'); falla = false; }
      }
      await page.close();
    }
    ok(!errs.length, 'sense errors de JavaScript ' + errs.join(' | ')); await b.close();
  });
  resum();
})();

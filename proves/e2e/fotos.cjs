// PAS 193 · Mòdul FOTOS (GESTIO) i les pàgines Fotos i Fotos-repositori del web (ca, es, en), amb el Code.gs real (simulador
// gas.cjs: Drive i UrlFetchApp en memòria) i dades INVENTADES. Les pàgines del web es proven amb el seu pageScript (front
// matter) en una pàgina mínima. Ús: /home/claude/pw.sh proves/e2e/fotos.cjs
'use strict';
/* global document */
const path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const { obre, ok, prova, resum, servidor, SORTIDA } = require('./entorn.cjs');
const BTN = (p, t) => p.locator('#gsModalBtns button', { hasText: t });
const ARREL = path.resolve(__dirname, '..', '..');
const PAG = ['fotos.html', 'es/fotos.html', 'en/fotos.html', 'fotos-repositori.html', 'es/fotos-repositori.html', 'en/fotos-repositori.html'];
function pagines() {
  const py = "import yaml,re,json,sys\no={}\nfor f in sys.argv[1:]:\n s=open(f,encoding='utf-8').read(); m=re.match(r'^---\\n(.*?)\\n---\\n(.*)$',s,re.S); fm=yaml.safe_load(m.group(1))\n o[f]={'lang':fm.get('lang','ca'),'script':fm.get('pageScript',''),'body':m.group(2),'css':fm.get('pageStyles','')}\nprint(json.dumps(o))";
  const o = JSON.parse(execFileSync('python3', ['-c', py].concat(PAG.map((f) => path.join(ARREL, 'src', f))), { encoding: 'utf8' }));
  const r = {}; Object.keys(o).forEach((k) => { r[path.relative(path.join(ARREL, 'src'), k)] = o[k]; }); return r;
}
// imatges de prova (PNG fetes amb un canvas): 1200×800 de colors diferents
async function imatges(p) {
  return (await p.evaluate(() => ['#d94a38', '#2f7d32', '#1c0cbc'].map((c, i) => { const k = document.createElement('canvas'); k.width = 1200 + i * 600; k.height = 800; const g = k.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, k.width, k.height); return k.toDataURL('image/png').split(',')[1]; })))
    .map((b, i) => ({ name: 'foto-' + (i + 1) + '.png', mimeType: 'image/png', buffer: Buffer.from(b, 'base64') }));
}

(async () => {
  await prova('1 · GESTIO › Fotos: àlbum nou, pujar fotos, ordre, portada, publicar i esborrar', async () => {
    const x = await obre({ modul: 'fotos', amplada: 1400 }); const p = x.page, srv = x.srv, F = srv.G.f;
    await p.waitForSelector('[data-fot="nou"]');
    ok(/Encara no hi ha cap àlbum/.test(await p.textContent('#gsTaula')), 'sense àlbums');
    await p.click('[data-fot="nou"]'); await p.waitForSelector('#gsFotTca');
    ok(await p.locator('input[name="gsFotE"][value="publicat"]').isDisabled(), '«Publicat» desactivat fins que hi hagi fotos');
    await p.fill('#gsFotD', '2026-12-19'); await p.fill('#gsFotTca', 'Festa de Nadal'); await BTN(p, 'Crea l’àlbum').click();
    await p.waitForSelector('#gsFotIn', { state: 'attached' });
    ok(/esborrany/.test(await p.textContent('#gsTaula')), 'l’àlbum, creat com a esborrany; s’obre');
    await p.setInputFiles('#gsFotIn', await imatges(p)); await p.waitForFunction(() => document.querySelectorAll('.gs-fot__f').length === 3, null, { timeout: 15000 });
    ok(true, 'tres fotos pujades');
    const D = srv.G.drive.fitxers, mides = Object.values(D).map((f) => f.bytes.length);
    ok(Object.keys(D).length === 6 && Object.values(D).every((f) => f.bytes[0] === 0xff && f.bytes[1] === 0xd8), 'a Drive: 6 JPEG (gran i mini de cada foto)');
    const T = F.fotosTot_(), L = T.per[T.A.files[0].id];
    const dim = (b) => { for (let i = 2; i < b.length;) { if (b[i] !== 0xff) return null; const m = b[i + 1], len = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc2) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + len; } return null; };
    ok(L.length === 3 && dim(D[L[2].gran].bytes).join('x') === '1800x600' && dim(D[L[1].gran].bytes).join('x') === '1800x800' && dim(D[L[0].gran].bytes).join('x') === '1200x800' && dim(D[L[1].mini].bytes).join('x') === '480x480', 'mides: gran ≤ 1800 px (1200×800, 1800×800, 2400×800 → 1800×600) i mini 480×480 (' + mides.length + ')');
    await p.hover('.gs-fot__f >> nth=2'); await p.click('.gs-fot__f >> nth=2 >> [data-fot="esq"]'); await p.waitForTimeout(200);
    const ordre = F.fotosTot_().per[T.A.files[0].id].map((f) => f.id);
    ok(ordre[1] === L[2].id && ordre[2] === L[1].id, '◀: la tercera passa a segona');
    await p.hover('.gs-fot__f >> nth=1'); await p.click('.gs-fot__f >> nth=1 >> [data-fot="portada"]'); await p.waitForTimeout(200);
    ok(await p.locator('.gs-fot__f.is-portada').count() === 1 && await p.locator('.gs-fot__f >> nth=1').evaluate((e) => e.classList.contains('is-portada')), '★: portada');
    await p.click('[data-fot="edita"]'); await p.waitForSelector('#gsFotTca'); await p.check('input[name="gsFotE"][value="publicat"]'); await BTN(p, 'Desa').click(); await p.waitForTimeout(300);
    const P = F.fotosPublics_();
    ok(P.albums.length === 1 && P.albums[0].slug === 'festa-de-nadal' && P.albums[0].portada === L[2].id && P.albums[0].fotos.length === 3, 'publicat: el web el veu (amb la portada)');
    ok(await p.locator('a[href="/fotos-repositori.html?r=festa-de-nadal"]').count() === 1, 'enllaç «Veure l’àlbum al web»');
    await p.screenshot({ path: path.join(SORTIDA, 'fotos-album.png') });
    await p.hover('.gs-fot__f >> nth=0'); await p.click('.gs-fot__f >> nth=0 >> [data-fot="treu"]'); await BTN(p, 'Esborra').click();
    await p.waitForFunction(() => document.querySelectorAll('.gs-fot__f').length === 2); ok(true, '✕: foto esborrada');
    await p.click('[data-fot="torna"]'); await p.waitForSelector('.gs-web__taula');
    ok(/Festa de Nadal/.test(await p.textContent('.gs-web__taula')) && /Publicat/.test(await p.textContent('.gs-web__taula')) && (await p.textContent('.gs-web__taula tbody tr td.gs-cen')).trim() === '2', 'a la llista: publicat, 2 fotos');
    await p.click('[data-fot="esborra"]'); await BTN(p, 'Esborra').click(); await p.waitForSelector('.gs-but__buit');
    ok(F.fotosPublics_().albums.length === 0 && Object.values(srv.G.drive.fitxers).every((f) => f.paperera), 'àlbum esborrat (les fotos, a la paperera)');
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  await prova('2 · GESTIO › Fotos › Importa de Sanity', async () => {
    const x = await obre({ modul: 'fotos', amplada: 1400 }); const p = x.page, srv = x.srv, F = srv.G.f;
    srv.G.op.fetch = (u) => /apicdn\.sanity\.io/.test(u) ? { text: JSON.stringify({ result: [
      { title: 'Castanyada 2026', slug: 'castanyada-2026', date: '2026-10-30', portada: 'https://cdn.sanity.io/images/c2rmqj1h/production/a-1x1.jpg', fotos: ['https://cdn.sanity.io/images/c2rmqj1h/production/a-1x1.jpg', 'https://cdn.sanity.io/images/c2rmqj1h/production/b-1x1.jpg'] },
      { title: 'Sortida', slug: 'sortida', date: '2026-11-12', portada: null, fotos: ['https://cdn.sanity.io/images/c2rmqj1h/production/c-1x1.jpg'] }] }) } : /cdn\.sanity\.io/.test(u) ? { bytes: Buffer.from('JPEG ' + u) } : { codi: 404 };
    await p.waitForSelector('[data-fot="importa"]'); await p.click('[data-fot="importa"]'); await p.waitForSelector('#gsFotP');
    ok(await p.inputValue('#gsFotP') === 'c2rmqj1h', 'el projecte de Sanity, ja posat');
    await BTN(p, 'Mira què hi ha').click(); await p.waitForSelector('[data-fotimp]');
    ok(await p.locator('[data-fotimp]').count() === 2 && /2 fotos/.test(await p.textContent('#gsModalText')), 'dos àlbums a Sanity');
    await BTN(p, 'Importa').click(); await p.waitForSelector('.gs-web__taula');
    ok(await p.locator('.gs-web__taula tbody tr').count() === 2 && /de Sanity/.test(await p.textContent('.gs-web__taula')), 'importats (2 àlbums)');
    ok(F.fotosPublics_().albums.map((a) => a.slug + ':' + a.fotos.length).join() === 'sortida:1,castanyada-2026:2', 'publicats, els més nous primer');
    await p.click('[data-fot="importa"]'); await BTN(p, 'Mira què hi ha').click(); await p.waitForSelector('[data-fotimp]');
    ok(await p.locator('[data-fotimp]:disabled').count() === 2 && /ja importat/.test(await p.textContent('#gsModalText')), 'una segona vegada: ja importats');
    await BTN(p, 'Cancel·la').click();
    ok(!x.errors.length, 'sense errors de JavaScript ' + x.errors.join(' | ')); await x.tanca();
  });
  await prova('3 · Web: pàgines Fotos i àlbum (carrusel), en català, castellà i anglès', async () => {
    const srv = servidor(), G = srv.G, F = G.f, ED = G.ctx('e@exemple.cat', { fotos: 'edicio' });
    const png = (c) => execFileSync('python3', ['-c', "import sys,io\nfrom PIL import Image\nb=io.BytesIO(); Image.new('RGB',(40,30),sys.argv[1]).save(b,'JPEG'); sys.stdout.buffer.write(b.getvalue())", c]).toString('base64');
    const nou = (d, t, tes, n, sl) => { const r = F.fotosAccio_(ED, { action: 'fotos_album_desa', data: d, titol_ca: t, titol_es: tes, slug: sl }), id = r.id;
      for (let i = 0; i < n; i++) F.fotosAccio_(ED, { action: 'fotos_puja', album: id, gran: png(['red', 'green', 'blue', 'gray'][i % 4]), mini: png('yellow') });
      F.fotosAccio_(ED, { action: 'fotos_album_desa', id, data: d, titol_ca: t, titol_es: tes, slug: sl, estat: 'publicat' }); return id; };
    nou('2026-12-19', 'Festa <b>de</b> Nadal', 'Fiesta de Navidad', 4, 'festa-de-nadal'); nou('2026-11-01', 'Castanyada', '', 2);
    F.fotosAccio_(ED, { action: 'fotos_album_desa', data: '2026-12-01', titol_ca: 'Esborrany', estat: 'esborrany' });
    const P = pagines(), b = await chromium.launch(), errs = [], demanades = [];
    for (const f of PAG) {
      const pg = P[f], page = await b.newPage({ viewport: { width: 1200, height: 900 } }); page.on('pageerror', (e) => errs.push(f + ': ' + e.message));
      const html = '<!doctype html><html lang="' + pg.lang + '"><head><meta charset="utf-8"><style>' + (pg.css || '') + '</style></head><body>' + pg.body + '<script>' + pg.script + '</script></body></html>';
      await page.route('**/*', (route) => { const u = new URL(route.request().url());
        if (u.pathname === '/' + path.basename(f)) return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html });
        if (u.pathname === '/api/gestio-publics') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(F.publics_(u.searchParams.get('quin'))) });
        if (u.pathname === '/api/gestio-foto') { demanades.push(u.searchParams.get('f') + ':' + u.searchParams.get('m')); const r = F.fotoPublica_({ f: u.searchParams.get('f'), m: u.searchParams.get('m') });
          return r.ok ? route.fulfill({ status: 200, contentType: 'image/jpeg', body: Buffer.from(r.b64, 'base64') }) : route.fulfill({ status: 404, body: '' }); }
        return route.fulfill({ status: 204, body: '' }); });
      if (/repositori/.test(f)) {
        demanades.length = 0;
        await page.goto('http://web.prova/' + path.basename(f) + '?r=festa-de-nadal'); await page.waitForSelector('#repoCarousel:not([hidden])');
        ok(await page.locator('.repo-carousel__slide').count() === 4 && await page.textContent('#repoCarouselCounter') === '1 / 4', f + ': carrusel de 4 fotos');
        ok((await page.textContent('#repoTitle')) === (pg.lang === 'es' ? 'Fiesta de Navidad' : 'Festa <b>de</b> Nadal'), f + ': títol en el seu idioma (o en català), sense HTML');
        await page.waitForTimeout(300);
        ok(demanades.filter((d) => /:g$/.test(d)).length === 3 && await page.locator('.repo-carousel__slide img[src]').count() === 3, f + ': només es carreguen l’actual i les del costat (3 de 4)');
        await page.click('#repoCarouselNext'); await page.waitForTimeout(200);
        ok(await page.textContent('#repoCarouselCounter') === '2 / 4' && await page.locator('.repo-carousel__slide img[src]').count() === 4, f + ': ▶ (2 / 4), i es carrega la següent');
        ok(await page.locator('.repo-carousel__slide.is-active img').evaluate((im) => im.complete && im.naturalWidth === 40), f + ': la foto es veu (/api/gestio-foto)');
        if (f === 'fotos-repositori.html') { await page.screenshot({ path: path.join(SORTIDA, 'web-fotos-album.png') });
          await page.goto('http://web.prova/fotos-repositori.html?r=esborrany'); await page.waitForTimeout(300); ok(/No hem trobat/.test(await page.textContent('#repoMessage')), 'un àlbum no publicat: no es troba'); }
      } else {
        await page.goto('http://web.prova/' + path.basename(f)); await page.waitForSelector('.foto-card');
        const tit = await page.$$eval('.foto-card__title', (L) => L.map((t) => t.textContent));
        ok(tit.length === 2 && tit[0] === (pg.lang === 'es' ? 'Fiesta de Navidad' : 'Festa <b>de</b> Nadal') && tit[1] === 'Castanyada', f + ': 2 àlbums publicats, els més nous primer (' + tit.join(' · ') + ')');
        ok(!(await page.locator('.foto-card__title b').count()) && (await page.getAttribute('.foto-card', 'href')) === 'fotos-repositori.html?r=festa-de-nadal', f + ': títol escapat i enllaç a l’àlbum');
        await page.waitForTimeout(200);
        ok(await page.locator('.foto-card__img').evaluateAll((L) => L.every((im) => im.complete && im.naturalWidth === 40 && /m=m$/.test(im.src))), f + ': portades (miniatures) des de /api/gestio-foto');
        if (f === 'fotos.html') await page.screenshot({ path: path.join(SORTIDA, 'web-fotos.png') });
      }
      await page.close();
    }
    ok(!errs.length, 'sense errors de JavaScript ' + errs.join(' | ')); await b.close();
  });
  resum();
})();

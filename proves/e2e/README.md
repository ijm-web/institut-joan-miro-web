# Proves e2e de GESTIO (Playwright)

Proves automàtiques al navegador de la pàgina `/gestio/` amb el servidor (`/api/gestio/*`) **simulat** i **dades inventades** (`dades.cjs`). No toquen cap full real, no fan cap crida fora i no necessiten iniciar sessió.

**Aquí no hi pot haver mai dades reals** (alumnat, professorat, NIF…): els noms són inventats («Anna Alfa Prova»…).

## Fitxers

| Fitxer | Què és |
|---|---|
| `entorn.cjs` | Obre Chromium amb la pàgina i el servidor simulat (estat en memòria, com `Code.gs`) i té el petit marc de proves (`prova`, `ok`, `resum`). |
| `dades.cjs` | Dades inventades: Currículum 2 (1r i 2n d'ESO, codocència, hores B, optatives), professorat, aules i marc horari. |
| `planificador2.cjs` | Proves del Planificador 2 (Horaris · planificador 2). |
| `cursos.cjs` | Cursos escolars dels mòduls de planificació: selector «Curs», Sistema › Cursos (traspàs) i curs arxivat. |
| `filtres.cjs` | Filtres de capçalera de les graelles: el desplegable de valors (amb els botons) sempre dins de la finestra. |
| `avisos.cjs` | PAS 169: Avisos (finestra flotant i mòdul), Butlletins i pantalla completa de l'Editor d'horaris. El servidor d'Avisos i Butlletins és el **`Code.gs` real** (`proves/gas/gas.cjs`). |
| `editor.cjs` | PAS 177: Horaris · editor, l'assistent de moviments s'obre de seguida i els clics no tornen a cercar (horari inventat `horari-inventat.json`). |
| `blocsb.cjs` | PAS 171: «Blocs hores B» del Planificador 2 (3 matèries → rotació; 4 → itineraris G1/G2 vinculats) i «Actualitza les dades» del Currículum 2; PAS 172: selecció Ctrl/Maj+clic i «Espais…» de la selecció; PAS 173: hover de l'espai i hores per grup-classe a «Exporta per al motor»; PAS 174: tria de nivells de l'exportació i últim nivell; PAS 175: codocència dins d'un bloc simultani; PAS 176: les 5 fases de Sessions lectives i la regla «Mitja hora de descans»; PAS 177: classe cada dia i PDF de les regles; PAS 178: avisos dins la pantalla, desament automàtic i plantilles per nivell. |
| `capcaleres.cjs` | PAS 180: adreça `#planificador2` (i `#horaris2` → `#planificador2`), icones ⛶ ⟳ ↶ a Currículum 2, Desiderata 2 i Horaris · editor, Ctrl+Z i «Desa sol» de l'editor (horari inventat). |
| `revista.cjs` | PAS 181: mòdul Revista (GESTIO: enllaços i text; pàgina pública Projectes › Revista MésJoanmi, amb nunjucks) i Amonestacions («Compactar alumnat» i diversos alumnes a «Nova amonestació»), amb el Code.gs real i dades inventades. |
| `parellesb.cjs` | PAS 183: Planificador 2 › «Parelles d'hores B…» (opcions, impossibles, dies possibles, recomanada, «la mateixa a tots», munta blocs + «el mateix dia», desfà els itineraris automàtics). |
| `web.cjs` | PAS 186: mòduls Destacats i Notícies (GESTIO) i la portada i la pàgina Notícies del web (ca, es, en) amb el seu pageScript, amb el Code.gs real i dades inventades. |
| `desiderata2.cjs` | PAS 170: Desiderata 2 sense fases tancades; Currículum 2: fase 4 a tota la pantalla i fase 7 de 2n d'ESO. |
| `accions.cjs` | PAS 169: cada acció que crida `gestio.js` és a la funció de Netlify `gestio-api.mjs` i al `Code.gs` (sense navegador). |
| `../gas/` | PAS 169: simulador de l'Apps Script (fulls en memòria, Utilities, LockService, CacheService) per provar funcions reals del `Code.gs` a Node: `node proves/gas/avisos-butlletins.cjs`. |
| `sortida/` | Captures de pantalla (no es puja: `.gitignore`). |

## Com s'executen

Un cop:

```
npm i -D playwright tabulator-tables nunjucks
npx playwright install chromium
npx @11ty/eleventy
```

Després, cada vegada (des de l'arrel del repositori):

```
node proves/e2e/planificador2.cjs
node proves/e2e/cursos.cjs
node proves/e2e/filtres.cjs
node proves/e2e/avisos.cjs
node proves/e2e/desiderata2.cjs
node proves/e2e/blocsb.cjs
node proves/e2e/capcaleres.cjs
node proves/e2e/revista.cjs
node proves/e2e/parellesb.cjs
node proves/e2e/web.cjs
node proves/e2e/accions.cjs
node proves/gas/avisos-butlletins.cjs
node proves/gas/revista-amonestacions.cjs
node proves/gas/destacats-noticies.cjs
```

Només algunes proves: `PROVES_NOMES=6,7 node proves/e2e/planificador2.cjs` (a PowerShell: `$env:PROVES_NOMES="6,7"; node proves/e2e/planificador2.cjs`).

Els fitxers estàtics es busquen a `src/` i, si no hi són, a `_site/` (per això cal haver fet `npx @11ty/eleventy` un cop: només per a `gestio/index.html`; el `gestio.js` i el `gestio.css` sempre són els de `src/`). Amb `PROVES_ARRELS` es poden posar altres carpetes al davant.

Surt `N correctes, M errors`; si hi ha errors, la llista i el codi de sortida 1.

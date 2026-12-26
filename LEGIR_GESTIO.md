# GESTIO · com funciona i com activar-la

Àrea privada de gestió del centre a **/gestio**: s'hi entra amb el compte de Google de l'escola i cada persona veu només els mòduls que té assignats algun dels seus equips. Disseny i decisions: document «GESTIO - Proposta de disseny» (carpeta local `docs`, al costat de la carpeta del projecte).

Mòduls: **Professorat**, **Alumnat ESO** (1r a 4t), **Alumnat Batxillerat**, **PAS** (personal d'administració i serveis), **Nou professor/a** (alta des de secretaria), **Control d'entrada** (retards) i **Equips i permisos** (només direcció).

**Ajuda**: dins de cada mòdul, el botó **?** obre l'ajuda interactiva (amb cerca) i **Manual (PDF)** el manual del mòdul (`src/assets/docs/gestio/manual-<mòdul>.pdf`). Tots dos surten del mateix fitxer, **`src/_data/gestioAjuda.json`**: quan canviï el funcionament d'un mòdul, s'edita aquest fitxer i es torna a fer el PDF amb `python3 lib/gestio/manual.py`.

## Peces

| Peça | On és | Què fa |
|---|---|---|
| Pàgina | `src/gestio.njk`, `src/assets/js/gestio.js`, `src/assets/css/gestio.css` | Accés, portada amb targetes, graella (Tabulator 6.3.1 de cdnjs), finestres de camps i permisos |
| Funcions de Netlify | `netlify/functions/gestio-{config,login,api,sortir}.mjs`, `netlify/lib/gestio.mjs` | Accés amb Google, galeta de sessió (8 h) i pas de les peticions a l'Apps Script amb el correu de la sessió |
| Apps Script | `apps-script/gestio_db/Code.gs` (còpia de referència) | Dades i **permisos**: qui pot fer què ho decideix aquí, a cada petició |
| Full **ijm_nucli_db** | Google Sheets (aquí hi viu l'Apps Script) | Pestanyes `config`, `professorat`, `equips`, `membres`, `moduls`, `permisos`, `camps`, `historial` |
| Full **ijm_alumnat_db** | Google Sheets (fitxer a part) | Pestanya `alumnes`. No té Apps Script propi: l'obre el d'ijm_nucli_db amb l'adreça de `config › db_alumnat` |

Programacions no es toca: GESTIO té les seves funcions, la seva galeta (`ijm_gestio`) i els seus fulls.

## Nivells

| Nivell | Pot |
|---|---|
| Consulta | Veure, filtrar, ordenar i exportar (Excel, PDF). Al Professorat només veu Nom, cognoms, Especialitat, els dos correus i Càrrec (i no veu les baixes); a l'Alumnat ho veu tot |
| Edició | A més, alta, baixa i modificació de files |
| Admin | A més, camps (columnes) del mòdul (*Gestió camps*). Els permisos, només els administradors globals des de **Equips i permisos** |
| Admin global | L'equip directiu (`EQ-DIR`, permís `*` admin) i els correus de `config › admins`: tots els mòduls, el mòdul Equips, qui és a cada equip i el nivell admin |

Els permisos es donen a **equips** (pestanya `permisos`), mai a persones. Un docent pot ser a **diversos equips** alhora (una fila per pertinença a la pestanya `membres`); si dos equips li donen nivells diferents en un mòdul, val el més alt.

**Tipus d'equip**: *gestió* (direcció, coordinacions, secretaria…) o *docent* (equips de nivell, departaments…). Només serveix per classificar i filtrar: els dos tipus funcionen igual (membres i permisos).

**Membres d'un equip** (només direcció): al mòdul **Equips i permisos**, clic a la cel·la *Membres* → llista del professorat i del PAS (marcats «PAS · Administració», «PAS · Consergeria»…) amb cercador → marcar/desmarcar → *Desa els membres*. També es pot fer des de la columna *Equips* del mòdul Professorat (un docent → els seus equips). La consulta és la mateixa columna; cada canvi queda a l'historial. Un docent o una persona del PAS amb estat **baixa** ja no pot entrar (amb «baixa laboral» o «substitut», sí). PAS 28: la columna de la pestanya `membres` es diu `id_membre` (hi van codis `PRO-…` i `PAS-…`). Per donar accés al PAS: crear els equips (p. ex. `EQ-ADM` Administració, `EQ-CON` Consergeria), afegir-hi les persones del PAS i donar-los permisos a la matriu.

**Permisos** (PAS 26-27): només els gestionen els administradors globals (equip directiu) des de **Equips i permisos › Permisos** (matriu de tots els equips i mòduls). Dins dels mòduls ja no hi ha botó Permisos i l'Apps Script tampoc no deixa que l'admin d'un sol mòdul en doni. L'administració global de l'equip directiu (`EQ-DIR` · `*` · admin) no es pot treure des del web.

**Accés amb Google**: el nom que surt a la finestra de Google («Llibres de text») és el de l'aplicació configurada a Google Cloud per al `GOOGLE_CLIENT_ID` (el mateix que fa servir Programacions). Es canvia a console.cloud.google.com › el projecte del client › **Google Auth Platform › Branding** (nom de l'aplicació: «Institut Joan Miró») i, a **Audience**, el tipus d'usuari **Intern** (només comptes @institutjoanmiro.cat, sense pantalla de consentiment per a cada usuari nou).

## Activació (una sola vegada)

### 1. ijm_nucli_db i l'Apps Script
1. A Google Drive (a la carpeta de treball), crea un full de càlcul nou que es digui **ijm_nucli_db**. No el comparteixis amb ningú més.
2. Extensions › Apps Script. Esborra el contingut de `Code.gs` i enganxa-hi `apps-script/gestio_db/Code.gs`. Desa.
3. ⚙️ Configuració del projecte › Propietats de l'script › Afegeix: `GESTIO_SECRET` = un text llarg inventat (p. ex. 40 lletres i xifres). Guarda'l: el necessitaràs a Netlify.
4. A l'editor, tria la funció **configura** › ▶ Executa (autoritza-la). Crea les pestanyes, els mòduls, els camps i l'equip `EQ-DIR` amb permís admin a tot. Es pot tornar a executar sempre que es vulgui: no esborra dades i, si el full ve d'una versió anterior, l'adapta (vegeu «Actualitzar una instal·lació anterior»).
5. Al full, pestanya `config`: posa el teu correu a **admins** (accés d'emergència) i, a **font_professorat**, l'URL del full actual de professorat (i a `font_professorat_pestanya` el nom de la pestanya, si no és la primera).
6. A l'editor, executa **importaProfessorat**. Al registre d'execució diu quantes persones ha importat i quines columnes ha reconegut. Només importa les columnes previstes (Nom, 1r Cognom, 2n Cognom, NIF, Especialitat, email xtec, email institutjoanmiro, Jornada, Anys, Català, Càrrec). Definitiu, Comissió Serveis, Provisional i Interí es converteixen en un sol camp, **Situació laboral** (la columna que té la X). La jornada «Completa» passa a «Sencera» i «2/3» a «⅔». Tothom entra amb estat «actiu». Si la tornes a executar, no duplica (salta els correus que ja hi són).
7. Pestanya `membres`: afegeix una fila per a cada persona de l'equip directiu: `EQ-DIR` | `PRO-00xx` (el codi és a la columna `id_professor` de la pestanya `professorat`). La resta d'equips i membres es poden fer des del web.
8. Desplega › Desplegament nou › Tipus: **Aplicació web** · Executa com a: **Jo** · Qui hi té accés: **Qualsevol** › Desplega. Copia l'URL que acaba en `/exec`.

### 2. ijm_alumnat_db (mòdul Alumnat)
1. A la carpeta de treball, crea un full de càlcul nou que es digui **ijm_alumnat_db** (buit). Compte que hi haurà dades d'alumnes menors: no el comparteixis.
2. A ijm_nucli_db, pestanya `config`:
   - **db_alumnat**: l'URL d'ijm_alumnat_db.
   - **font_alumnat**: els URL dels fulls de registre (1r, 2n, 3r i 4t d'ESO, 1r i 2n de batxillerat), separats per comes. L'ordre no importa: cada alumne va al mòdul del seu nivell (ESO → pestanya `alumnes`; batxillerat → `alumnes_bat`).
   - **font_alumnat_pestanya**: `Dades` (ja hi és).
3. Executa **configura** (crea la pestanya `alumnes` a ijm_alumnat_db) i després **importaAlumnat**. Google demanarà permís per obrir els altres fulls: accepta-ho.
4. Mira el registre d'execució:
   - quants alumnes ha importat de cada full i quines columnes ha reconegut;
   - «noms separats automàticament»: els alumnes que no eren a la pestanya `Noms` del full de registre. Els cognoms s'han separat per la coma i pels espais; revisa els cognoms compostos;
   - «Cal revisar»: valors que no són a les llistes (p. ex. una optativa antiga) o observacions que no ha entès. Es conserven tal com eren: corregeix-los des del web.
   - Les files de títol dins del full (p. ex. «REPETIDORS DE 1r») se salten. «Cons_Mates» s'entén com a Taller de matemàtiques i «FALSE» en una data, com a buit.
5. Si la tornes a executar, no duplica (salta els alumnes amb el mateix nom i cognoms). Per afegir 3r, 4t i batxillerat a una instal·lació que ja tenia 1r i 2n, n'hi ha prou d'afegir els URL nous a `font_alumnat` i tornar-la a executar.
6. PAS 29 · el que fa amb cada full (decisions de Romà):
   - La capçalera pot ser a la primera o a la segona fila («Cognoms i nom» o «Cognoms, Nom»). Les files de totals se salten.
   - 3r: només l'optativa assignada (no les preferències OPCIÓ 1–5); «NO Aut. Imatge» marcat → Aut. imatge «no», desmarcat → «sí». «UEC» a Observacions → grup **3r ESO UEC** (o 4t ESO UEC). Un «Repetidor 2n» a 3r és història: es desa a **Observacions**.
   - 4t: itinerari, franges 1–3, orientació mates, mates (pares), català i castellà 4t (A/B/DIV). Les columnes sense títol i les preferències de franges no s'importen (són temporals).
   - Autoritzacions a tots els nivells: imatge, dies especials, medicaments, **sortida metge** i **sortida 1a/6a**. L'ANS i el RALC no s'importen.
   - Batxillerat: itinerari (columna «Batxillerat»), una columna sí/no per matèria i grup (G1, G2…), **Pendents** i **Matèries soltes** (text amb els codis), PI.
   - Els codis `ALU-` són únics entre l'ESO i el batxillerat.

### 2b. Control d'entrada (PAS 29)
1. `configura` crea la pestanya **`entrades`** a ijm_alumnat_db i el mòdul **Control d'entrada**.
2. Per importar el registre que es feia fins ara: a `config › font_control_entrada`, l'URL del full; després executa **importaControlEntrada**. Reconeix les columnes pel nom («Marca de temps» o «Data» i «Hora»; «Alumne», «Nom i cognoms» o «Cognoms i nom»; «Grup»; «Nivell») i busca cada alumne a l'alumnat per posar-hi el codi, el nivell i el grup. Al registre: quantes entrades ha importat, les que ja hi eren i els alumnes que no ha trobat (s'importen amb el nom tal com era). Si es torna a executar, no duplica.

### 2c. Dades de Clickedu i equips docents (PAS 30)
Funcions d'execució manual (a l'editor d'Apps Script: tria-la a la llista i ▶ Executa). Totes escriuen al registre què han fet i què falta. **No esborren res** (excepte la reimportació del control d'entrada, que només treu el que ella mateixa havia importat).
1. **importaDadesProfessorat**: puja a Drive el CSV «llistat_professors» de Clickedu (tal com surt, separat per `;`) i posa'n l'URL a `config › font_dades_professorat`. Busca cada docent pel NIF o pel nom i omple **només els camps buits**: NIF, data de naixement, nacionalitat, telèfon (sense «34-»), adreça, població, codi postal i província (pel codi postal). Al registre: qui és al llistat però no a GESTIO i qui encara té dades buides.
2. **importaPAS**: el mateix amb el CSV «llistat_usuaris» del PAS (`config › font_pas`). Si una persona no hi és, la crea (estat actiu); la «Data d'alta» passa a **data d'arribada al centre**.
3. **reimportaControlEntrada**: esborra les entrades que es van importar (les fetes des del web es conserven) i torna a llegir `font_control_entrada`. Ara reconeix el formulari amb columnes «Marca de temps», «Columna 1» (Cognoms, Nom) i «Columna 2» (grup, p. ex. «2n Bat C» → 2n BAT C): agafa la data i l'hora de la marca de temps. La pestanya «Dades importades» (sense dates) se salta. Ha de ser un **full de càlcul de Google** (si és un .xlsx a Drive: Fitxer › Desa com a Full de càlcul de Google).
4. **creaEquipsDocents**: crea un equip per grup-classe (**EQ-1ESOA** «Equip docent 1r ESO A», EQ-1ESOGR, EQ-1BATA…), tipus docent, columna **grups** = el grup, amb el professorat del document «Equips docents 26-27» i permís de **consulta** a Alumnat ESO o Alumnat Batxillerat. Els noms que no troba al professorat surten al registre (afegiu-los a mà a Equips i permisos › Membres). Si es torna a executar, només afegeix el que falti.

### Actualitzar una instal·lació anterior (PAS 21 a 29)
1. Apps Script: enganxa el `Code.gs` nou, desa i executa **configura**. Al registre surt què ha canviat:
   - PAS 30: ordre dels mòduls (Professorat, PAS, Alumnat ESO, Alumnat Batxillerat…); al professorat, els camps nous (data de naixement, nacionalitat, telèfon, adreça, població, codi postal, província, substitueix a, data d'arribada al centre), **Especialitat** passa a desplegable (les especialitats d'ara s'hi adapten; les que no s'entenen surten al registre) i «Anys» passa a **Anys docència**; al PAS, els mateixos camps personals, jornada, situació i data d'arribada, i s'arxiven àmbit, horari i càrrec (les dades es conserven); a `equips`, la columna **grups**; a `config`, `font_dades_professorat` i `font_pas`.
   - PAS 29: el mòdul Alumnat passa a dir-se **Alumnat ESO** i té els camps nous de 3r i 4t (pendents, optativa 3r, itinerari, franges, mates, català i castellà 4t, sortida metge, sortida 1a/6a, observacions) i les llistes ampliades (nivells 3r i 4t, grups de 3r i 4t amb UEC, «repeteix 3r/4t»); apareixen els mòduls **Alumnat Batxillerat** (pestanya `alumnes_bat`), **Nou professor/a** i **Control d'entrada** (pestanya `entrades`); al professorat, l'estat «permís» i la situació «Substitut»; a `config`, `curs_batxillerat`, `copia_tancament_batxillerat` i `font_control_entrada`. No esborra res.
   - PAS 28: es crea la pestanya **`pas`** i el mòdul **PAS** (amb els seus camps); a `membres`, la columna `id_professor` passa a **`id_membre`**; a l'alumnat, els camps `grup_2526` / `grup_2627` passen a **`grup_anterior`** / **`grup_actual`** (també les capçaleres de la pestanya `alumnes`), s'hi afegeixen **Nivell** (s'omple sol a partir del grup actual) i **Decisió final**, i a `config` apareixen **curs** (`2026-2027`) i `copia_tancament`. Els títols «Grup-Classe 25-26 / 26-27» surten de `config › curs`.
   - La pestanya `persones` passa a dir-se **`professorat`**, i la columna `id_persona` passa a **`id_professor`** (també a `membres`).
   - Els camps Estat, NIF, Jornada, Situació laboral, Anys i Català passen a ser visibles només des d'edició (el nivell consulta veu Nom, cognoms, Especialitat, correus i Càrrec). Només es fa una vegada: si després en tornes a fer visible algun, es respecta.
   - Apareix el mòdul **Alumnat** i els seus camps.
   - PAS 25: els codis del professorat passen de `PER-0001` a **`PRO-0001`** (pestanyes `professorat` i `membres`; l'historial antic es queda com era).
   - Si venies del PAS 21 o 22: també omple **estat** i **situacio**, treu les columnes antigues i els tres camps de nom complet, i passa Jornada a llista, NIF a NIF/NIE i Correu XTEC a `@xtec.cat`.
2. Fes el punt 2 (ijm_alumnat_db).
3. Desplega › Gestiona els desplegaments › ✏️ › Versió: **Versió nova** › Desplega (l'URL `/exec` no canvia).

### 3. Variables d'entorn a Netlify
Site configuration › Environment variables › Add a variable (àmbit «All» o, com a mínim, Production i Local development):

| Variable | Valor |
|---|---|
| `GESTIO_SCRIPT_URL` | L'URL `/exec` del pas 1.8 |
| `GESTIO_SCRIPT_SECRET` | El mateix text que `GESTIO_SECRET` del pas 1.3 |
| `GESTIO_SECRET` | (opcional) un altre text llarg per signar la galeta de sessió; si no hi és, es fa servir `PROGRAMACIONS_SECRET` |

`GOOGLE_CLIENT_ID` ja hi és (Programacions). Després: Deploys › Trigger deploy › Deploy site. El mòdul Alumnat no necessita cap variable nova.

### 4. Comprovar-ho
1. Obre https://institutjoanmiro.netlify.app/gestio i entra amb el teu compte.
2. Han de sortir les targetes **Professorat**, **Alumnat**, **PAS** i **Equips i permisos**.
3. Equips i permisos: crea els equips (p. ex. `EQ-COORD` Coordinacions, `EQ-SEC` Secretaria, `EQ-1ESO` Equip docent 1r ESO) i desa.
4. Professorat: a la columna **Equips** de cada docent, tria els seus equips i desa.
5. **Equips i permisos › Permisos**: matriu equips × mòduls; tria el nivell de cada equip a cada mòdul (o a «Tots els mòduls») i *Desa els canvis*.

## Ús dels mòduls
Comú a Professorat i Alumnat:
- **Càrrega**: les dades d'un mòdul es llegeixen la primera vegada que s'obre; si tornes a la portada i hi tornes a entrar, no es tornen a llegir. **Actualitza** les torna a llegir del full (p. ex. si algú altre hi ha fet canvis).
- **Pantalla del mòdul** (PAS 27): en entrar en un mòdul (a l'ordinador) s'amaguen la barra d'idiomes, el menú i la foto; la graella ocupa la resta de la finestra i només hi ha un scroll vertical, el de la graella. Per tornar: *Gestió* (a dalt a l'esquerra).
- **Filtres**: a sota de **totes** les capçaleres hi ha dos filtres (ja no hi ha cercador general): la **casella** (filtre ràpid: escriviu-hi un tros del valor) i l'**embut** del costat, que obre una caixa amb tots els valors per marcar-ne **diversos** (botons *Tots*, *Cap*, *Cancel·la* i *Accepta*). A les llistes i sí/no, els valors previstos; als altres camps (noms, correus, especialitat…), els valors diferents de la columna, amb una cerca dins la caixa si n'hi ha molts (*Tots* i *Cap* actuen sobre els que es veuen). Es poden combinar: casella i embut de la mateixa columna, i filtres de columnes diferents. Quan l'embut filtra, es veu en blau. Les files amb estat «baixa» no surten si no es marca «Mostra també les baixes» **o** es filtra la columna Estat per «baixa».
- **Recuperar una baixa**: marca «Mostra també les baixes» (o filtra Estat = baixa), prem **Reactiva** a la fila (o tria un altre estat a la cel·la) i **Desa els canvis**.
- **Nom i 1r cognom** queden fixats a l'esquerra quan et desplaces. El codi intern (`PRO-…`, `ALU-…`) no es mostra.
- **Modificar**: clic a la cel·la, escriure i Enter (o Tab per passar a la següent). Les cel·les canviades queden en taronja fins que es prem **Desa els canvis** (la barra surt damunt de la graella). Cada cel·la es comprova en sortir: si el valor no té el format correcte, queda en vermell i surt un avís. L'Apps Script ho torna a comprovar en desar.
- **Alta**: «+ Afegeix docent / alumne / persona» (fila verda, a dalt de tot); el codi es posa en desar.
- **Selecció** (PAS 28, des d'edició): la primera columna té una casella per fila (la de la capçalera marca totes les files que es veuen amb els filtres). Amb files marcades surt **Aplica a la selecció**: es tria un camp de llista o sí/no i un valor, i es posa a totes les files marcades (en taronja, sense desar). **Treu la selecció** desmarca. Després, *Desa els canvis*.
- **Importa fitxer** (alta massiva, PAS 28, des d'edició): *Baixa la plantilla* (Excel amb les columnes del mòdul, una pestanya amb els valors permesos i les instruccions) → omplir-la o copiar-hi les dades de la preinscripció/matrícula → pujar-la (xlsx, xls o csv). Les columnes es reconeixen pel nom (també «Cognoms, Nom» o «Cognoms i nom», que es separen sols). Abans d'afegir, mostra quantes files ha llegit, les columnes reconegudes i les que no, les files que ja hi són (mateix nom i cognoms, no s'afegeixen si no es tria *Afegeix-les igualment*) i les dades per corregir. Les files entren a dalt de la graella **sense desar**: es revisen (les dades incorrectes en vermell) i *Desa els canvis*.
- **Baixa**: botó «Baixa» de la fila (posa l'estat «baixa»). La **paperera** esborra del tot (només admin; queda a l'historial).
- **Descarta**: torna a deixar la graella com estava en l'última desada, sense tornar a llegir res del full.
- **Errors**: si alguna dada no és vàlida, no es desa res i les cel·les queden en vermell.
- **Dues persones alhora** (PAS 29): cada minut, la pàgina comprova si algú altre ha desat el mateix mòdul i, si és així, ho avisa damunt la graella (amb **Actualitza**); els canvis propis sense desar no es toquen. En desar, si l'altra persona ha canviat alguna de les mateixes files: si són **camps diferents**, es combinen sols i es desa; si és **el mateix camp**, surt una taula amb els dos valors i es tria *Mantén els meus* o *Accepta els seus*. Cap canvi pendent no es perd.
- **Comptador de filtre** (PAS 29): damunt de cada camp amb un filtre actiu surt quantes files compleixen la condició d'aquell filtre.
- **Visualització camps**: amagar/mostrar amb els botons **Cap** i **Totes** (es recorda en aquest navegador) i arrossegar per canviar l'ordre.
- **Excel / PDF** (a la dreta, des del nivell consulta): el que es veu (filtres i columnes visibles).
- **Gestió camps** (admin): afegir columnes, canviar-ne el nom, el tipus (text, número, data, llista, sí/no, correu amb domini, NIF/NIE, calculat), els valors, si és obligatòria o única, des de quin nivell es veu i si ve de Clickedu (no s'edita). Una columna no s'esborra: s'arxiva (desmarcar «Actiu»). L'**Estat** és un camp de sistema: sempre és una llista obligatòria i sempre té el valor «baixa».
- **Mòbil**: fitxes de consulta; per editar, ordinador.

### Professorat
- **Estat** (obligatori): actiu, baixa laboral, permís, substitut o baixa. **Situació laboral**: Definitiu, Comissió de serveis, Provisional, Interí o Substitut (llavors cal **Substitueix a**). **Jornada**: Sencera, 1/2 o ⅔.
- PAS 30: dades personals (NIF, data de naixement, nacionalitat, telèfon, adreça, població, codi postal, província) i **data d'arribada al centre** (es posa sola en l'alta), visibles només des d'edició. **Especialitat** és un desplegable. **Anys docència**: anys com a docent (no només al centre).
- **Llistat** (des d'edició): PDF per recollir signatures d'una reunió (data, descripció i taula Professor/a · Signatura) amb les persones que es veuen a la graella (filtres), sense baixes, per ordre de cognoms.
- Formats: correu XTEC acabat en `@xtec.cat`, correu institutjoanmiro acabat en `@institutjoanmiro.cat`, NIF/NIE amb la lletra correcta.
- **Equips**: columna que només veu qui té edició; només la direcció la pot canviar.

### PAS
- Es gestiona com el Professorat (alta a mà: són poques persones). Camps (PAS 30): nom, cognoms, **Estat** (actiu, baixa laboral, permís, substitut, baixa), NIF, data de naixement, nacionalitat, correu institutjoanmiro, telèfon, adreça, població, codi postal, província, jornada, situació laboral i data d'arribada al centre. Àmbit, horari i càrrec s'han arxivat. Codis interns `PAS-001`…
- El nivell consulta veu nom, cognoms i correu. La columna **Equips** (edició) diu a quins equips és cada persona.

### Nou professor/a (PAS 29)
- Formulari per a secretaria (qui hi tingui edició): dona d'alta un docent al professorat **sense** accés a la graella del professorat. Camps i validació: els del Professorat (obligatoris amb *; icona **i** amb l'explicació de cada camp).
- **Desa** (es torna a comprovar al servidor: correu i NIF no repetits), **Cancel·la** / **Nova alta**, **PDF per signar** (logo del centre, dades i una casella de signatura i data).
- PAS 30: obligatoris nom, 1r cognom, estat, NIF, especialitat, data de naixement, nacionalitat, correu del centre, telèfon, adreça (carrer i número, població, codi postal, província), jornada i situació laboral. Per defecte, situació **Substitut** → **Substitueix a** (obligatori) i el càrrec es copia del docent substituït. El codi postal omple la província. La data d'arribada la posa el servidor.

### Control d'entrada (PAS 29)
- Consulta: graella de les entrades amb retard (alumne, nivell, grup-classe, data, hora), la més recent primer; filtres, Excel i PDF. **Anàlisi**: nivell, grup-classe i data «a partir del» (buit = tot el període) → nombre d'entrades per alumne (per ordre alfabètic), amb PDF.
- Edició: **+ Nova entrada** (tot l'alumnat d'ESO i batxillerat sense baixes, per cognoms, amb cerca; Enter desa) → es registra amb la data i l'hora d'ara i el nivell i el grup de l'alumne. La paperera esborra una entrada feta per error. Les entrades no s'editen a la cel·la.

### Alumnat ESO i Alumnat Batxillerat
- PAS 30: **selector de nivell** a dalt (Tots, 1r ESO… / 1r BAT, 2n BAT): només les files del nivell i s'amaguen les columnes que no hi apliquen; es recorda al navegador. Cada **estat** té el seu color.
- PAS 30: **equips docents per grup**: un equip amb la columna **grups** plena només veu l'alumnat d'aquests grups (i el seu control d'entrada); si fa classe a dos grups, veu els dos. Els equips docents tenen consulta: els tutors no editen. Qui té el permís per una altra via (sense grups) ho veu tot.
- **Nombres totals**: alumnes per nivell i grup-classe (al batxillerat, també per itinerari), amb PDF. **Anàlisi**: tria un nivell → comptadors per grup-classe i total del nivell (ESO 1r–3r: optatives, diversitats, nouvingut, PI/PSP, NESE; 4t: itinerari, franges, mates, català, castellà, nouvingut, PI, NEE, NESE; batxillerat: itinerari i matèries), amb PDF.
- Batxillerat: matèries en columnes estretes amb el nom en vertical i el nombre d'alumnes (de les files filtrades) a sota; les de 1r només a 1r BAT i les de 2n només a 2n BAT. Tancament de curs propi (`config › curs_batxillerat`; desfer: **desfesTancamentBatxillerat**).
- Camps de l'ESO, per aquest ordre: nom, cognoms, **Nivell** (obligatori: 1r a 4t ESO), Grup-Classe anterior, Grup-Classe actual, **Estat** (obligatori), **Decisió final**, Pendents, Optativa 1r, 2n i 3r, (4t) Itinerari, Franges 1–3, Orientació mates, Mates (pares), Català 4t, Castellà 4t, Div. mates / català / castellà, Nouvingut, Data arribada, PI/PSP, NESE-A, NESE-B, NEE, Aut. imatge, dies especials, medicaments, sortida metge, sortida 1a/6a, Observacions. Els camps que no són del nivell de l'alumne surten ratllats. Els títols dels grups canvien sols cada curs (`config › curs`).
- El grup actual ha de ser del nivell (2n ESO → 2n ESO A…). Pot quedar **buit** (per assignar), com passa després del tancament de curs.
  - **1r d'ESO**: Optativa 2n no s'omple (ratllada); el grup anterior només l'omple qui repeteix 1r; Estat: alumne extern, repeteix 1r o baixa.
  - **2n d'ESO**: Estat: promociona, repeteix 2n, alumne extern o baixa.
- Diversitats, Nouvingut, PI/PSP, NESE i NEE: sí / (buit). **Autoritzacions**: sí / no / (buit = sense resposta).
- **Data arribada**: es pot escriure 15/09/2026; es desa com 2026-09-15 i es comprova que la data existeixi.
- La graella s'ordena per nivell, grup i cognoms.

### Tancament de curs (Alumnat, PAS 28)
Ho pot fer qui té **edició** del mòdul Alumnat (coordinacions de nivell).
1. **Decisió final** (juny, després de l'avaluació final): promociona, repeteix o baixa per a cada alumne que no sigui de baixa. Per fer-ho de pressa: filtrar (p. ex. grup 2n ESO B), marcar totes les files, *Aplica a la selecció* › Decisió final › promociona, i canviar després els casos concrets. *Desa els canvis*.
2. Botó **Tancament de curs**: resum per grup (promocionen, repeteixen, baixa, pendents). Si en queda cap de pendent o hi ha canvis sense desar, no deixa continuar (*Mostra els pendents* els filtra).
3. Marcar la casella de revisió i **Tanca el curs**. L'Apps Script:
   - copia la pestanya `alumnes` a **`copia_<curs>_<data>`** (a ijm_alumnat_db) abans de canviar res;
   - **promociona** → nivell següent, Estat «promociona» (4t ESO → acaba l'etapa: Estat «baixa»); **repeteix** → mateix nivell, Estat «repeteix 1r/2n…»; **baixa** → Estat «baixa»;
   - a tothom: el grup actual passa a grup anterior i el grup actual queda **buit, per assignar**; la Decisió final es buida;
   - el curs avança (`config › curs`: 2026-2027 → 2027-2028) i els títols dels grups canvien (Grup-Classe 26-27 / 27-28); queda a l'historial.
   - Si algun alumne promociona a un nivell que no és a la llista de nivells del mòdul, **no tanca** i diu quants són. Al batxillerat, 1r → 2n buida les matèries de 1r (la còpia les conserva) i 2n que promociona acaba l'etapa.
4. Després: assignar els grups del curs vinent (selecció + *Aplica a la selecció* › Grup) i fer l'alta de l'alumnat nou amb **Importa fitxer** (Estat «alumne extern»).
- **Desfer** (si s'ha fet per error): a l'editor d'Apps Script, executar **desfesTancament**. Torna a posar la pestanya `alumnes` com era abans del darrer tancament (la de després es conserva com a `desfet_<data>`), el curs anterior i els títols. Els canvis fets després del tancament es perden.
- Si dues persones ho intenten alhora, la segona rep «el curs ja s'ha tancat» (no es tanca dues vegades).

## PAS 31
- **Baixes**: quan un docent o una persona del PAS passa a estat «baixa», en desar surt de tots els equips (i perd tots els permisos). `configura` neteja també les baixes que encara eren a algun equip.
- **Nou professor/a**: camps agrupats (Dades personals, Adreça, Contacte, Dades professionals); el tabulador va de camp a camp; **PDF per signar** = plantilla en blanc d'un sol full A4.
- **Llistat** (professorat): PDF a dues cares, mida de lletra ajustada.
- **Filtres**: sense distingir majúscules ni accents; la cerca de l'embut marca els valors que hi coincideixen. **Dates** en format dd/mm/aaaa (al full es desen aaaa-mm-dd).
- **Control d'entrada**: el codi intern de l'alumne no es mostra. **Permisos**: capçalera fixa.
- En editar la graella, la fila es queda al mateix lloc encara que aparegui la barra de desar.

## PAS 32
- **Membres d'un equip**: dues llistes (no membres / membres) per ordre del 1r cognom, amb botons per passar-les d'una a l'altra (o doble clic) i cerca a cada llista.
- **Llistat** (professorat): només l'estat «actiu»; repartiment entre les dues cares que aprofita al màxim l'espai.

## PAS 33
- **Dades incompletes** (professorat i PAS): botó «⚠ N fitxes amb dades buides» que filtra les fitxes amb camps obligatoris buits (sense baixes ni proves) i marca els camps.
- **Historial d'una fila** (botó del rellotge, des d'edició): canvis fets des del web (pestanya `historial`).
- **Avís de retards** (control d'entrada): `config › retards_quantitat` (3–20, per defecte 5) i `retards_periode` (1 setmana, 2 setmanes, 3 setmanes, 1 mes). Es canvia des del web (admin del mòdul).
- **Còpia de seguretat**: executa **activaCopiaSetmanal** una vegada (demana permisos): fa una còpia ara i cada dilluns cap a les 3 h de ijm_nucli_db i ijm_alumnat_db a la carpeta de `config › carpeta_copies` (si és buida, es crea «GESTIO · còpies de seguretat»). Es guarden les 8 darreres de cada fitxer. **copiaSeguretat** en fa una a mà.
- **Fitxes de prova**: camp «Fitxa de prova» (professorat i PAS). `configura` marca una vegada «Test, Profe», «Test, Tutor» i «Test, Coord». No s'esborren.

## PAS 34
- **Equip nou**: finestra amb el codi (EQ- + lletres o xifres; es normalitza: majúscules, sense accents ni espais), nom, tipus i descripció; es desa en acceptar. Abans, la fila nova quedava amb el codi «EQ-» si l'editor no s'obria, i en desar sortia «codi no vàlid».
- **Esborrar un equip**: paperera de la fila (acció `equip_esborra`): treu l'equip, els seus membres i permisos. EQ-DIR no.
- Tipus: **gestió** per a administració i consergeria; **docent** per a equips de nivell/grup i departaments.

## PAS 35
- **Equips i permisos**: en desar (equips, membres, permisos, equip nou, esborrar) ja no es torna a carregar el mòdul: s'actualitzen les dades del navegador.
- **Barra d'eines**: «Importa fitxer» i «Actualitza» només per a l'administració del mòdul. Des de consulta: Nombres totals, Anàlisi, Visualització camps, Excel i PDF. «Actualitza» torna a llegir el full (importacions o canvis fets al full); els canvis d'altres persones des del web ja surten amb l'avís de versió, que té el seu botó.
- **Alumnat ESO i batxillerat**: paperera (esborrar del tot) també des d'edició, dins l'abast de l'equip (`esborra_` accepta edició als mòduls d'etapa).
- **Nombres totals i Anàlisi**: taula compacta (amplada segons el contingut) i PDF amb `tableWidth: 'wrap'`.
- **Avís de retards**: període comptat enrere des d'avui, inclòs: setmanes = 7/14/21 dies; 1 mes = des del mateix dia del mes anterior. Es mostra «des del dd/mm/aaaa».
- **Mòdul AMONESTACIONS** (`amonestacions`, codis AMO-00001, full `amonestacions` a ijm_alumnat_db, mòdul de registre):
  - Camps: data_fets, alumne, nivell, grup, professor, fets, pdf, curs, redactat_el, id_alumne i id_professor (interns).
  - Tot el professorat (persona PRO-) hi té consulta implícita encara que el seu equip no hi tingui permís: redacta i veu les seves (`nomes_propies`). Consulta d'un equip amb grups → les dels seus grups; edició/admin → totes, redactar en nom d'altri i esborrar.
  - Accions: `amonestacio_form`, `amonestacio_nova` (valida alumne, professor, data no futura i del curs, fets 20–3000 caràcters amb lletres; evita duplicats per doble clic), `amonestacio_pdf` (refer el PDF), `amonestacions_config` (admin: carpeta, avís ESO/BAT, període).
  - PDF: HTML → PDF amb el logo (`config › logo_pdf`), NOFC 5.3 / 5.3.2 / 5.3.3 i Llei 12/2009, a la carpeta `config › carpeta_amonestacions`. Esborrar una amonestació envia el PDF a la paperera de Drive.
  - Avís: `amonestacions_avis_eso` (5), `amonestacions_avis_bat` (2), `amonestacions_periode` (tot el curs).
  - Importació única: `config › font_amonestacions` (full de respostes del formulari) i executar **importaAmonestacions** (no duplica; registra alumnes i professorat no trobats).
  - Graella: període (curs actual / tots / data a data), fets amb icona, PDF amb icona, doble clic → visor amb navegació, Anàlisi per alumne/grup/nivell/professor, Excel/PDF de les files visibles. Sense «Visualització camps» ni «Gestió camps».
  - Requereix autoritzar permisos nous (UrlFetch per al logo, Drive per crear PDF).

## PAS 36
- **Sense recàrregues en desar**: desa (tots els mòduls), equips, membres, permisos, nou professor/a, control d'entrada i amonestacions actualitzen les dades del navegador. Permisos ja no buida la memòria dels altres mòduls (qui els desa és admin global); membres i esborrar equip actualitzen la columna Equips del professorat i del PAS carregats; el docent nou s'afegeix al professorat carregat. Es torna a llegir només després de «Gestió camps» i del tancament de curs.
- **Amonestacions · formulari**: `dades` porta `form` (alumnes, professorat, avui, curs): obrir-lo no fa cap crida. Cercador d'alumne amb desplegable compacte (màx. 50 resultats; fletxes + Enter). Professor/a després dels fets. La (i) s'obre cap a dins també als formularis en finestra. Corregit: el cercador general (`.gs-cerca`, flex 1 1 260px) feia 260 px d'alçada dins d'una columna flex.
- **PDF en segon pla**: `amonestacio_nova` amb `pdf_despres` desa sense fer el PDF; el web crida tot seguit `amonestacio_pdf` sense finestra de progrés (icona que gira a la columna PDF). **fesPdfsPendents** fa els que faltin (màx. 25 per execució; no els importats) i **activaPdfsPendents** el programa cada hora.
- **Permisos**: consulta = només les pròpies (també si l'equip té permís de consulta amb grups); edició/admin = totes. Tot el professorat (PRO-) pot redactar, sigui quin sigui el nivell.

## PAS 37
- **Amonestacions · professor/a**: es posa sol (qui ha entrat a GESTIO) en un camp de només lectura amb l'explicació. Només l'**administració** del mòdul pot triar un altre docent (abans, també edició); el servidor ignora `id_professor` si no és admin.
- **Corregit**: el desplegable del professor/a quedava buit per a les fitxes de prova («Test, Profe»), perquè la llista excloïa les proves; ara qui redacta sempre hi surt.

- **Control d'entrada · velocitat**: `dades` porta `alumnes_entrada` (obrir «Nova entrada» no fa cap crida). Desar és optimista: la fila surt provisional (`gs-desant`) i `entrada_nova` va sense finestra de progrés. Al servidor, `entradaNova_` busca només l'alumne (`alumnePerId_`, TextFinder a la columna del codi) en lloc de llegir tot l'alumnat, no revisa les columnes de la pestanya a cada entrada, i `ssAlumnat_` obre ijm_alumnat_db una sola vegada per petició (millora també la resta de mòduls).

## PAS 38
- **Batxillerat**: el PDF «Descripció de matèries» inclou Ampliació de Biologia, de Química, de Geologia i Ciències Ambientals i de Física (`lib/formularis/genera.py`, `materies_batxillerat()`).
- **Control d'entrada**: selector de període (curs actual / tots / data a data), el mateix que a amonestacions (`htmlPeriode`, `lligaPeriode`; estat per mòdul a `S.periodes`).
- **Desar més ràpid**: `desa_` llegeix només les files modificades (`filaPerId_`, TextFinder) quan no hi ha altes ni camps únics afectats i escriu només les cel·les que canvien. `context_` fa servir `baseContext_()` (configuració, persones, equips, membres i permisos) a CacheService 60 s; es buida en desar persones, equips, membres, permisos o configuració (`invalidaCtx_`, també des d'`historial_`). Un canvi fet a mà al full tarda com a molt 1 minut a aplicar-se.
- **Mòdul CONSELL ORIENTADOR 4t ESO** (`consell_orientador`, codis CO-00001, pestanya `consell_orientador` d'ijm_alumnat_db):
  - Una fila per alumne de 4t i curs; `sincronitzaConsell_` (a `dades`) afegeix l'alumnat de 4t del curs actual, corregeix grup i nom, i buida l'orientació inicial dels cursos anteriors.
  - Camps: alumne, grup, curs, pdf_inicial, pdf_final, id_alumne (origen «clickedu»: no s'editen); orientacio_inicial, resultat_final, orientacio_final, voluntat_familia (llistes), observacions.
  - Permisos: equips EQ-TUT4TESOA…D (grup + edició, els crea `configura`; cal posar-hi el tutor/a) i coordinació (equip sense grups).
  - `consell_pdf` {fase, grup, data, igualment}: un PDF per grup (una pàgina per alumne; la inicial amb el retorn de la família) a `config › carpeta_consell` (buida = «GESTIO · Consell orientador»), enllaç a cada fila; el PDF anterior va a la paperera.
  - **importaConsellFinal**: importa el final del curs anterior des de `config › font_consell_final` (normalitza les opcions; no duplica).

## PAS 39
- **Consell orientador**: carpeta configurable des del web (Configuració, admin del mòdul; acció `consell_config`); dins s'hi creen les subcarpetes **Inicial** i **Final** (`subcarpeta_`), on va cada PDF.
- **Corregit**: en editar la primera cel·la, quan sortia la barra «Canvis sense desar», la compensació del desplaçament podia amagar la fila editada (si era de les primeres). Ara la fila editada (`S.filaEditada`) sempre es queda visible.
- **Mòdul CURRÍCULUM** (`curriculum`, al nucli):
  - Pestanya `curriculum` (MAT-0001): nivell, materia, hores_a, hores_b, especialitat (ESPECIALITATS), grups, observacions. `configura` hi posa les matèries inicials del document d'equips docents 26-27 (`CURRICULUM_INICIAL`) si és buida.
  - Pestanya `curriculum_grups` (ASG-00001), vista «Assignacions» (mòdul intern amb el mateix permís que `curriculum`): nivell, materia, hores, id_materia (de la matèria), grup, especialitat, professor (desplegable del professorat, valors posats a `dades`).
  - `curriculum_genera` {prova}: crea/treu/actualitza les files segons la columna Grups; conserva especialitats i professors; amb `prova` només compta.
  - Al web: hores de l'alumne (A + B/2) i de professorat ((A + B) × grups), hores per especialitat, document dels equips docents (PDF).

## PAS 40
- **Consell orientador**: sense «Baixa» ni paperera; la fila té una goma (`buidaConsell`) que buida els camps editables del consell (queda pendent de desar). Els alumnes es donen de baixa o s'esborren a Alumnat ESO.
- **Especialitats** per ordre alfabètic: `ESPECIALITATS` ordenada i `configura` reordena les opcions existents (`ordenaLlistes_`: professorat, currículum i grups).
- **AFA**: tret «Biblioteca a les tardes» de «Què finança l'AFA» (`src/_data/projectes.json`).
- **Control d'entrada**: per afegir les entrades noves del full antic, `config › font_control_entrada` amb l'URL del full i executar **importaControlEntrada** (salta les que ja hi són: mateix alumne, data i hora). No cal `reimportaControlEntrada`.

## PAS 41
- **Currículum › Assignacions** (abans «Grups i especialitats»): les hores d'un grup es reparteixen en parts amb especialitats diferents (tisores → `curriculum_divideix` {id, hores, especialitat}: la fila es queda amb `hores` i s'afegeix una part nova amb la resta). Nou camp `num_grup` (admin, origen clickedu) que identifica el grup dins la matèria; el camp `hores` és editable (origen gestio). ⚠ a la graella si les parts no sumen A+B.
- `curriculumGenera_` conserva les parts: un grup amb una sola fila s'actualitza a les hores totals; un grup repartit es deixa com està i es retorna a `desquadrats` si no quadra.
- **Hores lectives classe**: camp `hores_lectives` a `CAMPS_PROFESSORAT` (numèric, origen gestio). Accions `curriculum_professorat` (llista per especialitat; `pot_desar` amb edició a currículum o professorat) i `hores_lectives_desa` {canvis:[{id,hores}]} (0–40, historial al full del professorat).
- **Document per especialitat** (client, `documentEspecialitat`/`pdfEspecialitats`): matèries de l'especialitat, cedides, assignades d'altres, professorat amb hores lectives i balanç (total − cedides + assignades = a impartir; professorat − a impartir = balanç). `dades` de `curriculum_grups` retorna `materies` i `professorat_hores`.
- **Control d'entrada**: el període «Curs actual» es calcula per la data d'avui (no pel `curs` de la configuració, que podia amagar les entrades més recents). `importaControlEntrada` llegeix les dates reals de la cel·la (evita el mes/dia dels fulls amb configuració dels EUA) i el registre diu la data més recent de l'origen i el rang de les entrades noves.
- **Web**: carrusel d'inici amb una diapositiva de logos (Erasmus+, Escola Verda sense el logo de la Generalitat, XAJI, Fundació Joan Miró, Paraula al Centre) a `src/assets/img/inici/inici-5-projectes-*.jpg`. ESO 4t: Educació visual i plàstica adreçada a qui vol fer batxillerat artístic o cicles d'arts.
- Desiderata (pas 3 del currículum): pendent.

## PAS 42
- **Professorat · hores lectives**: camps `LECTIVES_ALUMNAT` (lectives_eso, lectives_bat, atencio_individual, tutoria_eso12, tutoria_eso34, tutoria_bat) i `LECTIVES_REDUCCIONS` (red_tutoria_eso12, carrec_directiu, coordinacio_lectiu, red_coord_nivell, red_lectiva_55). `hores_lectives` passa a ser el calculat «Total lectives alumnat» (suma) i `total_lectives` el calculat «Total lectives» (tot). Els calculats admeten sumes: `valors` = «a + b + c» (`calcula_` i `calcula`). La columna antiga `hores_lectives` del full queda sense ús.
- `MAX_LECTIVES` per jornada (Sencera 18, 1/2 9, ⅔ 12): ⚠ a la graella del professorat i al diàleg del currículum.
- **importaHoresLectives** (manual): `config › font_hores_lectives` (per defecte el full de plantilla; la pestanya del `gid`). Capçalera = fila amb «Total lectives»; docent per correu o pel nom en qualsevol ordre. Registre: no trobats i on el «Total lectives (t_lec)» del full no quadra amb la suma.
- `hores_lectives_desa` ara és {canvis:[{id, valors:{clau: hores}}]} (0–40). `dades` de `curriculum` i `curriculum_grups` porta `professorat_hores`, `hores_pot_desar` i `max_lectives`: el diàleg «Hores lectives classe» ja no fa cap crida en obrir-se.
- **Control d'entrada**: `importaControlEntrada2627()` desa l'URL del formulari 26-27 a `config › font_control_entrada` i importa.

## PAS 43
- **Currículum** amb tres pestanyes: Matèries i **Grups i distribució** (totes dues el mòdul `curriculum`, `S.vistaCur` = 'materies' | 'distribucio' tria les columnes) i Assignacions (`curriculum_grups`).
- Camps nous a `CAMPS_CURRICULUM`: `grups_classe` (text, «A, B»; buit = tots els del nivell sense GR/UEC; `grupsClasse_`) i `docents` (codocència; buit = 1). `curriculumGenera_`: grups buit = nombre de grups-classe; noms nous segons els grups-classe; amb codocència, una fila per docent amb totes les hores (s'afegeixen les que falten); `desquadrats` compara amb total × docents. `dades` del currículum porta `grups_nivell`.
- **Hores lectives**: ⚠ quan el total no coincideix amb la jornada (abans, quan la superava). Diàleg amb selector Tot/Especialitat, peu de totals i PDF (`pdfHoresLectives`).
- **Document per especialitat**: columnes numèriques estretes i centrades (HTML amb `colgroup`, PDF amb `cellWidth`).

## PAS 44
- **Grups-classe de cada nivell** editables (Currículum › botó Grups-classe): `config › curriculum_grups_classe` (JSON {nivell: "A, B, …"}); `grupsNivell_(cfg)` (per defecte, les constants sense GR/UEC), acció `curriculum_classes_desa`. Els fan servir `grupsClasse_`, `curriculumGenera_` i `dades` (`grups_nivell`).
- **Separa** (tisores a Grups i distribució): acció `curriculum_separa` {id, grups_classe:[lletres], grups}: la fila es queda amb la resta de grups-classe i se n'afegeix una de nova (MAT-…) amb els triats; si «Grups» era buit, totes dues queden buides; si no, la nova té `grups` i l'original la resta (mínim 1).
- Hores lectives: separadors verticals (`.gs-hl-sep`) i el selector d'especialitat només amb «Especialitat».

## PAS 45
- **Grups d'una matèria només amb `grups_classe`**: comes = grups separats, + = units, buit = un per grup-classe; es pot repetir (`grupsMateria_` al servidor, `grupsMat` al client; noms «1r ESO A», «1r ESO AB», «1r ESO ABCD 1/2»). El camp `grups` queda inactiu.
- `migraGrupsPAS45_` (a `configura`, idempotent): converteix els `grups` antics (n = nombre de grups-classe → un per grup; menys → blocs seguits «A+B, C+D»; més → el bloc sencer repetit) i escriu al registre les matèries agrupades per revisar-les.
- Regla de validació `REGLES.curriculum` (error `grup_classe_desconegut`). `curriculum_separa` ara rep `grups` = índexs dels grups de la fila.
- Columna calculada «Grups» a Grups i distribució; la fila es refà en editar grups-classe, docents o hores.

## PAS 46
- `curriculumGenera_`: el nom del grup es recalcula sempre (`nomGrup(g)` a partir de `grupsMateria_`); abans es conservava el de la fila i quedaven noms antics (p. ex. «1r ESO A» per a «C+D»). El canvi de nom compta com a fila actualitzada. Camp `grup` de les assignacions amb origen clickedu (no editable).
- `curriculum_separa` mou les assignacions ja generades dels grups triats a la matèria nova (renumera `num_grup` a totes dues): es conserven especialitat i professor/a.

## PAS 47
- **Currículum › Assignacions**: ordre del filtre Nivell per etapa (`ordreNivell`); etiqueta «Codocència ×n» / «Cotutoria ×n» a la columna Grup; esquema **Balanç i transferències** (`dadesBalanc`, `svgBalanc`, `pdfBalanc`: SVG en cercle, caixa per especialitat amb el balanç de `dadesEspecialitat`, fletxes de l'especialitat de la matèria a la que la imparteix).
- **Mòdul Desiderata** (`desiderata`, ordre 9): full `desiderata` (especialitat, dades JSON {id_materia|hores: [{prof, grups}]}, observacions, data, desat_per). Accions `desiderata_dades` (edició; especialitat de la fitxa o, admin, qualsevol), `desiderata_desa`, `desiderata_analisi` (admin). `configura` crea l'equip EQ-CAPS «Caps de departament» (sense membres) amb edició a Desiderata. Client: `carregaDesiderata`, `pdfDesiderata`, `xlsxDesiderata`, `analisiDesiderata`.
- **Generador d'horaris, fase 0**: `exportaHoraris()` (manual) desa un JSON «horaris-dades» v1 a `config › carpeta_horaris` (o «GESTIO · Horaris»). El generador és un projecte a part (carpeta `generador-horaris`, Python).
- **Web**: avís del curs 2026-2027 a Preinscripció (`preinscripcio.json › comuns.banner26`); criteris de qualificació desactivats (`eso.json › qual.criterisDisponibles: false`, «Properament disponibles»); pàgina nova **Projectes › Erasmus+** (`projectes-erasmus.html`, ca/es/en) amb el que hi havia a Llengües estrangeres › 04, que ara hi enllaça; menú i tornada de les mobilitats a Erasmus+.

## PAS 48
- **Departaments/àmbits** (Desiderata, admin): full `departaments` (id_departament, nom, especialitats amb |, cap). Accions `departaments` i `departaments_desa` (sincronitza els membres d'EQ-CAPS amb els caps). `desiderataEsps_`: el cap gestiona totes les especialitats dels seus departaments/àmbits (si no n'hi ha, la de la fitxa). `desiderata_dades` porta `departament`; l'anàlisi, el departament/àmbit de cada especialitat.
- **Aplica la desiderata** (Currículum › Assignacions): acció `curriculum_aplica_desiderata` {prova, sobreescriu}: posa el professor/a de cada grup per ordre de grup segons els grups de cada docent.
- Desiderata: contenidor amb desplaçament propi (`ajustaAlcada`), exportacions PDF/Excel amb tot el que es veu i la llista d'incoherències, botó Guia (`guia-desiderata.pdf`, generada per `manual.py` des de `gestioAjuda.json › guies`). Nomenclatura «departament/àmbit» i «cap de departament/àmbit».
- **Horaris · planificador** (mòdul `horaris`, ordre 10, només admin per defecte): marc horari a `config › horaris_marc` (`marcHorari_`, `validaMarc_`), accions `horaris_dades`, `horaris_marc_desa`, `horaris_exporta` (retorna l'exportació completa al navegador; `exportaHoraris` la desa a Drive). L'exportació «horaris-dades» porta `marc_horari`.
- **Web**: preinscripció de batxillerat amb la icona de formulari «No actiu»; sense l'avís «Fons groc» (preinscripció i ESO); distintiu «Properament disponibles» dins de la caixa; pàgines noves `accessibilitat.html` (ca/es/en, enllaç al peu), `404.html`, `sitemap.xml` (filtre `dataISO`) i `robots.txt`.

## PAS 49
- **Portada agrupada**: columna `grup` a la pestanya `moduls` (Personal, Alumnat, Organització del curs, Administració; `configura` l'omple si és buida). `inici` retorna `grup`; el client mostra seccions i pestanyes de grup (es recorda a localStorage `gestio_grup`).
- **Horaris · planificador**: el marc horari ja no té franges no lectives ni reunions (es buiden en llegir i desar). Pestanyes noves **Aules** (`config › horaris_aules`: aules {id, nom, tipus, capacitat} i `aula_materia` per nom base de matèria; `TIPUS_AULA`) i **Regles i blocs** (`config › horaris_regles`: `blocs_parallels` {nivell, nom, materies} i `toves` amb pesos 1–5). Accions `horaris_aules_desa`, `horaris_regles_desa`; `horaris_dades` porta `materies` (`materiesHoraris_`). L'exportació porta `aules` i `regles` (amb `aula_materia`).
- Manuals i guies: els símbols ✓ ⚠ ⅔ → surten amb DejaVu Sans (`lib/fonts/DejaVuSans.ttf`); guia de la Desiderata reescrita.

## PAS 50
- **Aules**: tipus nous `idiomes` i `dibuix` (abans `plastica`, es converteix en llegir). `config › horaris_aules` porta `conjunts` {id C1, C2…, nom, aules} (conjunts d'aules alternatives; ids estables al client i al servidor). Ja no hi ha `aula_materia`: l'aula es tria a Sessions lectives.
- **Sessions lectives** (full `horaris_sessions`: id_assignacio, distribucio, aula, conjunt, fixes, prohibides): una fila per fila de `curriculum_grups` (`sessionsHoraris_`). Distribució («111», «21») ha de sumar les hores; posicions «dia F1» separades per |. Acció `horaris_sessions_desa` (error `sessions_invalides`).
- **Professorat** (full `horaris_professorat`: id_professor, fixes, prohibides, observacions): acció `horaris_professorat_desa` (error `professorat_invalid`). Franges disponibles = franges lectives − prohibides.
- **Regles**: pesos nous `aula_alternativa` (2) i `aula_qualsevol` (4). El motor prova aula preferent → conjunt alternatiu (penalització i avís) → qualsevol aula de capacitat suficient (penalització més gran i avís).
- **Exportació**: `conjunts_aules`; docents amb `fixes`/`prohibides`; assignacions amb `id_professor`, `distribucio`, `aula_preferent`, `aules_alternatives`, `fixes`, `prohibides`. El generador d'horaris (Python) les valida.

## PAS 51
- **Subgrups** (pestanya nova del planificador, entre Aules i Sessions lectives). `config › horaris_subgrups` = {hores_b: [{id B1…, nivell, materies (noms), grups (lletres)}]}; acció `horaris_subgrups_desa` (error `subgrups_invalids`: ≥2 matèries amb les mateixes hores B, múltiple del nombre de subgrups, ≥1 grup, una matèria-grup en un sol bloc).
- **Hores B**: `horesBExpandit_` expandeix cada bloc per grup-classe: subgrups `1r ESO A-G1`, `-G2`… i `torns` de rotació (sessió k: el subgrup i fa la matèria (i+k) mod n), `mateix_dia: true`. Les sessions d'aquestes assignacions porten `bloc_b`, `hores_b`, `hores_sessions` (= hores − hores B) i la distribució només suma `hores_sessions` (si una distribució desada no hi quadra, es torna a la per defecte).
- **Blocs paral·lels** (optatives, divisions): ara a la pestanya Subgrups (es continuen desant a `horaris_regles`); avís si un docent hi surt dos cops. La pestanya «Regles i blocs» passa a dir-se «Regles».
- **Exportació**: `hores_b` (blocs per grup-classe amb torns) i `subgrups` (hores_b i bloc_parallel amb els seus grups-classe); assignacions amb `bloc_b` i `hores_b_bloc`. `horaris_dades` porta `subgrups`, `grups_nivell` i `hores_b_avisos`; `materies` porta `hores_a`, `hores_b`.

## PAS 52
- **Catàleg de regles del motor** (`reglesMotor_`): `regles_motor` a `horaris_dades` i a l'exportació = {obligatories: [{id, text, dades}], toves: [{id, text, unitat, activa, pes}], penalitzacio}. La pestanya Regles el mostra (regles obligatòries i taula de penalitzacions). Vegeu `generador-horaris/REGLES.md`.
- **Clickedu** (al generador d'horaris, Python): `horaris/clickedu.py` llegeix i escriu el format GHC XML (claus `claveDeExportacion`, secció `<horario>` per importar a Clickedu, com Peñalara) i `horaris/correspondencies.py` relaciona GESTIO amb les claus de Clickedu. Els XML reals no es pugen mai (`.gitignore`).

## PAS 53
- **Professorat en actiu per planificar** (`actiusPlanificacio_`): currículum (desplegable del professor/a), desiderata, hores i horaris només fan servir el professorat amb estat «actiu» o «substitut» que no estigui substituït per un substitut en actiu (camp «Substitueix a»). Fora: baixa, baixa laboral, permís.
- **Desiderata**: config `desiderata_tancament` (AAAA-MM-DD) i `desiderata_bloquejada` (si/no). Acció `desiderata_config` (administració, botó «Tancament»). `desiderata_dades` porta `bloqueig`; `desiderata_desa` torna `desiderata_bloquejada` si no és administració. Els caps veuen l'estat a dalt.
- **Currículum › Assignacions**: botó «Comprova la desiderata» (acció `curriculum_comprova_desiderata`: incoherències falta / fora / diferent / no_actiu per assignació i docent). «Aplica la desiderata» mostra si està bloquejada i en acabar fa la comprovació.
- **Horaris · planificador**: `horaris_dades` porta `esquema`; si l'Apps Script desplegat és anterior, el client ho diu (abans la pantalla quedava buida) i un error en pintar una pestanya es mostra en lloc de deixar-la buida. Aules amb `nom_clickedu` i `clau_clickedu` (codis de fins a 16 caràcters; clau única) i botó «Claus de Clickedu (XML/CSV)» (llegeix al navegador el GHC o la llista d'aules de Peñalara en CSV amb «;», proposa i no desa fins a Desa).
- **Web**: Recollida de títols (cursos fins al 2025-2026 i avís de consultar la secretaria); Sol·licitud de títols (dos documents informatius i el bloc «Després de fer el tràmit»: 48 h i documentació).

## PAS 54
- **Subgrups redissenyats**: `config › horaris_subgrups` = {classes: {"1r ESO A": {nom, clau}}, subgrups: [{id S1…, nivell, nom, clau, tipus diversitat|hores_b|optativa|altres, grups: [lletra]}], blocs: [{id B1…, nivell, nom, tipus, parts: ["ASG-…#P1"], mateix_dia}]}. Substitueix les hores B del PAS 51 (`hores_b`) i els blocs paral·lels (que es queden a `horaris_regles` però ja no es fan servir).
- **Importació** de grups i subgrups (al navegador): llistes de Peñalara en CSV (`;`, Windows-1252: «Grupos…Clave externa…Curso» i «Subgrupo…Clave externa…El subgrupo forma parte…Curso») o GHC XML. Les claus dels grups-classe de l'exportació de Clickedu manen; les de Peñalara no en substitueixen cap.
- **Sessions lectives per parts**: columna `parts` (JSON) al full `horaris_sessions`: [{id P1…, grup (grup-classe o id de subgrup), hores, distribucio, aula, conjunt, fixes, prohibides}]. Per defecte, una part; si la matèria és d'un sol grup-classe, el fa aquest grup. Les columnes antigues guarden la primera part.
- **Blocs simultanis** a Sessions lectives (proposta automàtica de diversitat, optatives i hores B amb rotació).
- **Exportació**: `classes_clickedu`, `subgrups` (nom, clau, tipus, grups_classe), `blocs_simultanis` i `assignacions[].parts`. Regles: `subgrups`, `blocs_simultanis`, `mateix_dia` (substitueixen `blocs_parallels`, `hores_b`, `hores_b_dia`).

## PAS 55
- **Planificador**: aules ordenables per columna; sessions lectives per matèria i grup; a les graelles de posicions, el nom d'un dia o d'una franja canvia tota la columna o fila.
- **Professorat del planificador**: full `horaris_professorat` amb `clau_clickedu`, `guardies_o`, `guardies_b`, `guardies_p`; botó «Claus de Clickedu (CSV)» (llista del professorat de Peñalara, al navegador). Clau única.
- **Guàrdies** (pestanya nova): `config › horaris_guardies` = {demanda: {"dia F1": {o}, "dia E1": {b, p}}}; acció `horaris_guardies_desa` (ordinàries només a les lectives; biblioteca i pati a l'esbarjo). Cobertura global (demanda vs professorat). Exportació: `guardies`, `docents[].guardies`, `docents[].clau_clickedu`; regla obligatòria `guardies`.
- **Professorat (mòdul)**: botó «Carrega dades des del Currículum» (acció `professorat_carrega_curriculum` {prova}): lectives ESO/Bat, atenció individual, tutories i càrrec (només si és buit o de tutoria/cap); no toca els docents sense grups.

## PAS 56
- **Substitucions** (`substitucions_`, `aliesSubstitucio_`, `heretaSubstitucions_`, `ambHerencia_`): en desar al Professorat (o alta), el substitut (actiu/substitut amb «Substitueix a») hereta lectives i reduccions buides, el càrrec buit i, al full `horaris_professorat`, guàrdies i fixes/prohibides si no en té. Al Currículum, el nom de la persona substituïda es tradueix al substitut (hores del planificador, `dadesHoraris_`, comprovació i aplicació de la desiderata). Resposta `herencia` = nombre de dades heretades (el client torna a llegir la graella).
- **Llistat PDF del professorat**: línies més gruixudes i fosques.
- **Dades públiques**: acció `publics` {quin: professorat|calendari} sense correu (només secret). Funció Netlify `gestio-publics` (GET `/api/gestio-publics?quin=…`, 5 min de memòria cau). La pàgina El nostre centre › Professorat la fa servir (amb `professorat.json › especialitats` per traduir); la llista estàtica és la reserva.
- **Mòdul CALENDARI** (grup Organització del curs): full `calendari` (id_event EV-00001, data_inici, data_fi, hora, categoria General|Intern, nivells separats per |, descripcio). Config `calendari_dates` (JSON {curs, dates [{des, fins?, tipus, nom?{ca,es,en}}]}; tipus inici, darrer, darrerBat, festiu, local, lliure, vacances, trimestre2, trimestre3), `calendari_publicat`, `font_calendari`, `font_calendari_pestanyes`, `netlify_build_hook`. Accions `calendari_dades`, `calendari_desa` {esdeveniments, esborra}, `calendari_dates_desa` {dates}, `calendari_publica` (admin), `calendari_importa` {prova} (admin). Funció manual `importaCalendari()`.
- **Publicació**: `eleventy.config.js` (ara asíncron) crida `lib/calendari-publicat.js` → `.cache/calendari-publicat.json` (necessita GESTIO_SCRIPT_URL i GESTIO_SCRIPT_SECRET al build; si falla, es fan servir les dades de `calendari.js`). `calendari.js` en treu curs, mesos, dates i `actes` (esdeveniments General) → secció «Activitats i esdeveniments» de Secretaria › Calendari escolar; el PDF del calendari també es refà.
- **Importació del full real** (Calendari 26-27, pestanyes 1r Trimestre, 2n Trimestre-PER REVISAR i 3r_Trimestre-PER REVISAR; la «3r Trimestre» és del 2024-25): 182 files → 173 esdeveniments (45 General, 128 Intern), cap data sense entendre. Trimestres: 1r 8/9–30/11, 2n 1/12–5/3, 3r 8/3–21/6 (els posa «Inici segon trimestre» i «Inici classes 3r trimestre»). Hora també al final («… - 11:45»); nivells «1r a 3r ESO».
- **Proposta (pendent de confirmar)**: mòduls CÀRRECS (catàleg de càrrecs, coordinacions i reduccions, amb persones assignades) i OCUPACIÓ FIXA (resum per docent: lectives + reduccions lectives = 18, guàrdies − reduccions de guàrdia = 4, total 22); atenció individual com a assignació multinivell sense grup; reunions fixes de nivell com a bloc simultani de docents. Vegeu el document de disseny.

## PAS 57
- **Trimestres configurables**: Calendari › Dates clau › Trimestres (tipus `trimestre1/2/3` amb `des` i `fins` a `config › calendari_dates`). Per defecte 8/9–30/11, 1/12–5/3, 8/3–21/6. La importació del full els posa amb «Inici … trimestre» i «Fi del … trimestre». No es publiquen. El calendari té desplaçament vertical propi.
- **Mòdul OCUPACIÓ** (`ocupacio`, Organització del curs): accions `ocupacio_dades`, `ocupacio_desa` {canvis [{id, valors}]} (lectives, reduccions, `rg_*`, `carrec`, `guardies_o/b/p` → full `horaris_professorat`), `ocupacio_carrecs_desa` (admin, `config › carrecs`). Les dades continuen al full `professorat`; les reduccions de guàrdia són columnes `rg_*` (REDUCCIONS_GUARDIA) que crea `columnesOcupacio_`. A la graella del Professorat s'arxiven els camps d'hores (configura, esquema < 57). Automàtiques (casella buida): `red_tutoria_eso12` (tutor/a de 1r ESO), `red_coord_nivell` (tutor/a o «Coordinació de nivell…»), `red_lectiva_55` (55 anys a `config › reduccio_55_referencia`). Semàfor: lectives = 18·f, guàrdia = 4·f, total = 22·f (f = 1, ½, ⅔).
- **Càrrecs**: llista simple (`config › carrecs`) + automàtics (Tutor/a de cada grup-classe, Cap de cada departament). Una persona pot tenir-ne diversos (« · »). «Carrega des del Currículum» només canvia els de tutoria i de cap.
- **Atenció individual multinivell**: matèries /atenció individual/ sense grup-classe (`sessions[].multinivell`, `assignacions[].multinivell`, `grups_classe` buit, part sense grup).
- **Reunions fixes** (planificador › Reunions): `config › horaris_reunions` {reunions [{id, nom, nivell, hores, franja, docents}]}, acció `horaris_reunions_desa`, proposta `reunions_proposta` (tutors per nivell + coordinació de nivell). Exportació `reunions`; regles obligatòries `reunions` i `multinivell`. Generador: `Dades.reunions`, `Assignacio.multinivell`, validació (secció 9).

## PAS 58
- **Nou professor/a**: sense «Altres dades» ni el càrrec (s'assignen sols o a Ocupació); el PDF no porta l'estat (un sol full).
- **Substitucions**: «Substitueix a» es compara per paraules (`clauNom_`, `personaPerNom_`: «Cognoms, Nom» o «Nom Cognoms», o sense 2n cognom). El substitut hereta també els equips **docents** (no els de gestió). `actiusPlanificacio_` treu les persones substituïdes per codi.
- **Equips i permisos**: pestanya «Per persona» (al client, a partir de `equips`): equips d'una persona i nivell per mòdul amb l'equip que el dona i els grups.
- **Equip Claustre** (`EQ-CLAUSTRE`, tipus docent): membres automàtics (tot el professorat PRO- que no és de baixa ni prova) a `context_`, a partir de `config › claustre_des_de` (2026-11-16). `configura` el crea amb consulta a professorat, alumnat, batxillerat, control_entrada i calendari. `equips_` el retorna amb `automatic` {des_de, actiu}.
- **Calendari**: nivell `Professorat` (NIVELLS_CAL_); importació: reunions, claustres, formació i avaluacions → Professorat (`PROF_CAL_`). Client: filtre de diversos nivells (`S.cal.niv` = llista), colors per nivell (gris = diversos, blanc = tot el centre), vora per categoria. Al web, el nivell Professorat no surt.
- **Ocupació**: seccions plegables (`guarda › ocupacio_plega`), reduccions de guàrdia com a columnes; noms «Lectives (amb alumnat)», «Total lectives», «Total guàrdies». Sense reducció automàtica de 55 anys (es treu `reduccio_55_referencia` dels valors per defecte).
- **Documents** (Claude Docs): «GESTIO · Workflow de final de curs» i «GESTIO · Guia per al professorat».

## PAS 59
- **Professorat**: estat sense «substitut» (configura, esquema < 59: els «substitut» passen a «actiu»; la situació laboral diu qui és substitut). `MODULS.professorat.equips = false`: la graella ja no té la columna Equips (es gestionen a Equips i permisos).
- **Atenció individual**: nivell `ESO-BAT` (NIVELL_MULTI) al camp Nivell del Currículum i grup «X» (`grupsX_`: «X» = un grup sense grup-classe; «X, X» = 2 grups). `esMultinivell_(materia, nivell, grup)`: atenció individual, ESO-BAT o grup que acaba en « X». Al planificador, nivell ESO-BAT; a Ocupació compta com a atenció individual. Generador: un multinivell no necessita un nivell conegut.
- **Document equips docents**: tria de nivell; full apaïsat per nivell amb columnes de grup-classe, cel·les unides per als grups units, tutor/a destacat i llista de l'equip docent.
- **Calendari**: nivells amb Cap, Tots, Cancel·la i Accepta.
- **Ocupació**: «Llistat de càrrecs» i «Llistat de tutors» (PDF).

## PAS 60
- **Document equips docents**: ordre de les matèries (`ORDRE_DOC`, `ordreMatDoc`: la llista del centre, la resta i les optatives per ordre alfabètic); una fila per nom de matèria; els grups-classe de cada grup surten de `grupsMat(matèria)[num_grup − 1]` (no del nom del grup, que pot venir de Clickedu); docents del mateix grup a la mateixa casella; tutor/a destacat amb el mateix criteri.
- Ordre de les instruccions a Romà: 1) pull del bundle; 2) copiar `apps-script/gestio_db/Code.gs` del repositori a l'editor d'Apps Script; 3) `configura` si cal; 4) nova implementació; 5) push.

## PAS 61
- **Document equips docents**: a 4t d'ESO, ordre `ORDRE_DOC_4T` (… Educació Física, Ètica i valors) i files «Franja 1/2/3» amb les matèries de franja (camp nou `franja` 1|2|3 a Currículum › Assignacions, CAMPS_CURR_GRUPS; ESQUEMA 61, `configura` l'afegeix). Destacat en blau el docent que no és tutor/a i fa més d'una matèria al mateix grup-classe (llegenda a sota).
- **Matèria repartida entre docents**: tisores d'Assignacions (parts del mateix grup); al document, a la mateixa casella amb les hores.
- **Icones**: `iconitzaBotons` (MutationObserver sobre #gsApp) canvia el text dels botons «Visualització camps», «Gestió camps», «Actualitza», «Excel» i «PDF» per una icona (títol i aria-label amb el text).

## PAS 62
- **Filtre de Matèria en cascada** (Currículum): `valorsDiferents` filtra les files pel nivell triat (`S.nivellCurr` o filtre de capçalera Nivell) abans de llistar els valors de Matèria.
- **Avís ⚠ d'hores obsolet**: `obreModul` ja no fa servir `S.cache` per a les vistes `curriculum*`; es tornen a llegir sempre i les hores de la matèria (canviades a Matèries) són les actuals.
- **Icones**: les de línia passen a 22 px; Excel i PDF són etiquetes de color (34×24) amb el text «XLS» (verd #1D7044) i «PDF» (vermell #C62828).
- **Matèries trossejades** (ESQUEMA 62): `dadesHoraris_` exporta `trossos` (`trossosHoraris_`: id_materia#num_grup amb més d'una fila, sense comptar la codocència) i regla obligatòria `trossos` (totes les sessions de tots els trossos en dies diferents). Generador: `Dades.trossos`, validació (sessions > dies → error) i REGLES.md.

## PAS 63
- **Matriu de permisos** (i vista Per persona): els mòduls van en l'ordre de la portada (`equips_` ordena per `ordre`): Professorat, PAS, Alumnat ESO…
- **Amonestacions sense accés implícit**: `context_` ja no dona «consulta» a tot el professorat; només val la matriu de permisos (ara, només admins). `potRedactar_` exigeix accés al mòdul (consulta → professorat, només les pròpies; edició → tothom). Per obrir-les a tot el professorat: Claustre → Consulta a la columna Amonestacions. ESQUEMA 63.

## PAS 64
- **Mòdul HORARIS · EDITOR** (`horaris_editor`, grup Organització del curs; `configura` l'afegeix; permís: admins): `horari_editor_importa` (edició) desa el fitxer «horari-resultat» del motor al full `horari_resultat` (una fila per hora) i la resta a `config › horari_meta`; `horari_editor_dades` (consulta). Client: `carregaEditorHoraris`, vistes Per docent / Per grup-classe, PDF i PDF de tots (`pdfHE`). ESQUEMA 64.
- **Exportació per al motor**: `docents[].reduccions_lectives` (total lectives − lectives amb alumnat) i `reduccions_guardia` (suma rg_*).
- **Motor** (generador-horaris, `horaris/motor.py`, OR-Tools CP-SAT): `--nivells tots|cap|llista`, `--lectives alumnat,reduccions`, `--guardies guardies,reduccions`, `--base`.

## PAS 65
- **Exporta per al motor**: `desaJsonTria` (File System Access API, `showSaveFilePicker` amb `id: 'gestio-horaris'`: Chrome/Edge recorden la carpeta); si no n'hi ha, `baixaJson` (Baixades). Un sol fitxer amb totes les pestanyes.
- **Repartir les hores** (Assignacions): el text de cada camp va dins d'un `<span>` (el `label` és grid i el tallava).
- **Desiderata**: línia entre assignacions més marcada i fons alternat (`.gs-des__taula`).
- **Clickedu** (generador): `horaris/exporta_clickedu.py` només exporta classes d'ESO i BAT (no atenció individual, guàrdies, reduccions ni reunions); les divisions «(div.)» es relacionen amb la mateixa matèria de Clickedu i un subgrup (`correspondencies.py`: `es_div`, `base_div`). Botó a la interfície del motor.

## PAS 66
- Sense canvis de codi. Ajuda: quan cal refer les correspondències de Clickedu. Proposta de redisseny de les **simultànies** (per decidir) al document de disseny.

## PAS 67
- **Blocs simultanis** (decisions de Romà): `hores` i `distribucio` del bloc (coincidència parcial; la resta es fa a part), multinivell (`totesParts`, optgroup «Altres nivells»), mateix docent = grup combinat (ja no és error), `cobertura`/`cobertura_` (diversitat i hores B: error si un grup-classe no té cap sessió pròpia), mateix dia obligatori. Els blocs antics valen tal com són. ESQUEMA 67.
- **Equips docents 4t ESO**: Català, Castellà i Matemàtiques amb la divisió en una fila (`kDoc`, «[A] / [B] / [DIV]»); franges en dues columnes.
- **Horaris · editor**: fins a 3 graelles (`S.he.panells`), tipus docent/grup/espai/guàrdies, color per matèria (`colorHE`, ressaltat amb clic i llegenda), aula entre [ ], PDF amb llegenda numerada (>3 docents).
- **Amonestacions**: amb consulta, a més de les pròpies, les del grup-classe del tutor/a i les del nivell del coordinador/a (`tutoriaCoord_`, `deTutoriaAmon_`).
- Generador: validació amb el mode (`per_mode`), estat i botó de correspondències, coincidència parcial i grups combinats al motor.

## PAS 68
- **Mòdul NOU ALUMNE/A** (`nou_alumne`, grup Alumnat; `configura` l'afegeix): `nou_alumne` i `alta_alumne` (edició al mòdul). Nom, cognoms, nivell, estat (per defecte «alumne extern»), aut. imatge, dies especials i medicaments; va a Alumnat ESO o Batxillerat segons el nivell (`desa_` amb context d'edició); avís de repetit (`igualment`). ESQUEMA 68.
- **Equips docents 4t ESO**: detecció de Català/Castellà/Matemàtiques més àmplia (`kDoc`), una línia per grup a les cel·les agrupades i ressaltat del tutor/a i del docent amb diverses matèries per línia (`willDrawCell`); franges en una cel·la amb dues columnes de text sense línia (`didDrawCell`) i grups-classe entre parèntesis.
- **Horaris · editor**: color per matèria + grup, Escape treu el ressaltat, PDF amb número sol (>3 docents, no a guàrdies), penalització del motor (detall a `config › horari_meta`).
- **Planificador**: botó Actualitza (`hor-actualitza`) i desplegable de sessions dels blocs per nivell i matèria.
- **Motor**: índex de penalització per regla i el que més penalitza; aula ordinària lliure quan no n'hi ha de preferent.

## PAS 68b (correcció)

- Portada: a les targetes dels mòduls sortia «undefined» en lloc de la icona. Dues variables `ICONES` (portada i botons comuns del PAS 61) es trepitjaven; la dels botons ara es diu `ICONES_BOTONS`.

## PAS 69

- **Portada**: icona pròpia per a cada mòdul; categoria nova **Secretaria** (Nou professor/a i Nou alumne/a) i, a Organització del curs, Ocupació abans dels dos mòduls d'horaris (ESQUEMA 69, `canviaModulsPAS69_`).
- **Equips docents**: tipologia A/B de 4t (Català (A)/(B) a la fila Català amb [A]/[B]; la divisió, fila pròpia); ressaltat taronja (tutors, també cotutoria) i blau (docent amb 2+ matèries al grup-classe, comptant diversitats, optatives i franges) a totes les cel·les i a les franges; hores sumades per docent (Anglès 4t: 3 h + 1 h).
- **Horaris · editor**: micromoviments (arrossegar) amb assistent de conflictes i solucions (màxim de canvis), assistent d'espais (doble clic), Desfés i Desa els canvis (`horari_editor_desa`), guàrdies de biblioteca primer, nom + 1r cognom, estadístiques del docent (ocupació, lectives, forats, permanència). Full `horari_resultat` amb `unitat`, `ordre`, `aula_preferent` i `aules_alternatives`.
- **Horaris · planificador**: aules ordenades; codocència en una sola fila (`codocents` / `codo_de`); «3 · En dies diferents» (`horaris_subgrups.dies_diferents`, exportat com a `dies_diferents`); regles toves de pati, ocupació diària i permanència setmanal.
- **Generador d'horaris**: «en dies diferents» obligatòria, regles toves noves, `unitat`, `aules` i `relacions` a la sortida, interfície en quatre pestanyes.

## PAS 70

- **Matrícula** (mòdul nou, Secretaria): importa l'exportació del Departament amb l'alumnat assignat al centre (CSV «;», UTF-8 o Windows-1252) a ijm_alumnat_db › matricula (clau: identificador RALC + curs). Previsualització (nous, canvien, iguals, baixes) abans de desar. Accions `matricula_dades` i `matricula_importa` (ESQUEMA 70; `configura` crea la pestanya). La resta del procés (formulari en línia amb accés verificat, PDF, validació, traspàs a Alumnat) és només proposta de disseny.
- **Horaris · editor**: màxim de moviments 8; l'assistent té la graella a la dreta (grup-classe o docent) i cada pas de la solució es mostra (on arriba / d'on surt); guàrdies d'esbarjo extremes = mitja hora d'ocupació; comptador de guàrdies (ordinàries, pati, biblioteca, reduccions).
- **Equips docents**: el blau no s'aplica a les optatives (1r–3r) ni a les franges (4t).
- **Planificador**: regles toves «hores seguides», «dies diferents» i «desiderata» eliminades; ara són obligatòries (`distribucio`, `desiderata`). El planificador demana l'ESQUEMA 70 (si l'Apps Script desplegat és anterior, ho diu: la codocència en una fila ho necessita).
- **Generador**: distribució obligatòria (cada sessió d'una part, un dia diferent).

## PAS 71

- **Matrícula**: alta (`+ Alta`, identificador «MAN-…» si no se sap), modificació (fitxa amb tots els camps, agrupats), baixa i recuperació (`estat_gestio`; no s'esborra), esborrat (només admin) i **registres de prova** («PROVA-…», no es convoquen mai). Reimportar conserva les columnes de GESTIO. «Convoca la família»: tria per caselles, plantilla editable (desada a config › `matricula_plantilla`), previsualització i llista CSV; **no s'envia cap correu** (`enviament_actiu:false`, el Code.gs no té MailApp/GmailApp). Accions noves `matricula_desa`, `matricula_esborra`, `matricula_convoca` (ESQUEMA 71; `configura` afegeix les columnes `prova`, `origen`, `convocada`, `convocada_per`, `actualitzat_per`).
- **Horaris · editor**: l'assistent busca per aprofundiment iteratiu (1, 2, 3… fins al màxim de moviments), de manera que les solucions curtes no es perden; un forat al costat d'una guàrdia de pati/biblioteca **extrema** compta 1 (no 0,5).
- **Currículum**: les dades es carreguen un cop; desar ja no força una recàrrega (s'actualitza la memòria cau local).
- **Desiderata**: canviar d'especialitat demana una resposta lleugera (`lleuger:true`, sense la llista del professorat, que es reutilitza).
- **Disseny** (proposta, no implementat): manifest PWA, service worker i mòdul NOTIFICACIONS (Administració) — vegeu la proposta de disseny, «Canvis del PAS 71».

## PAS 72

- **Càrregues**: Ocupació, Horaris · planificador i Horaris · editor reutilitzen les dades ja llegides si cap altre mòdul n'ha desat res després (`S.llegit`/`S.escrit`, marcades a `api()`); botó «Actualitza» a l'Ocupació i a l'editor. Desar al planificador ja no torna a llegir-lo (els subgrups tampoc); `horaris_regles_desa` torna `regles_motor`; `horari_editor_desa` torna només la meta (`lleuger`).
- **Editor · assistent**: els blocs (classes a la mateixa hora que comparteixen grup-classe) són una sola unitat, també en horaris sense «unitat»; la cerca ordena els candidats pel nombre d'unitats que caldria moure (`costHE`) i descarta els impossibles, de manera que troba moviments derivats d'altres grups-classe i docents; avís de mitja jornada.
- **Control d'entrada**: camp `estat` (blanc/taronja/verd, primera columna, filtre) i `id_sancio`; sancions a ijm_alumnat_db › `sancions` (`sancio_desa`, `sancio_esborra`, nivell admin); doble clic → entrades i sancions de l'alumne/a; anàlisi amb blancs/taronges/verds; casella «compta les verdes» a l'avís. `configura` afegeix els camps i posa «blanc» a les entrades antigues.
- **Planificador / motor**: regla obligatòria `mitja_jornada` (jornada 1/2 → dilluns o divendres lliure). Generador: `Motor._mitja_jornada`.
- **Matrícula**: formalització presencial amb el formulari del centre (`src/assets/dades/matricula-formulari.json`, a partir dels models de 1r d'ESO 2026-2027), `matricula_formulari` i `matricula_formulari_desa` (columnes `formulari`, `formalitzada`, `formalitzada_per`, `via_formalitzacio`), PDF per signar. Config: `matricula_direccio`, `matricula_iban_afa`, `matricula_iban_taquilles` (no al codi).
- **PWA**: `src/manifest.webmanifest`, `src/sw.js` (xarxa primer; mai GESTIO, Programacions, /api, /.netlify ni PDF), `src/offline.njk`, icones 512 i maskable, registre a `base.njk` (no a localhost), capçaleres a `netlify.toml`. Notificacions: el service worker ja escolta `push` i `notificationclick`; el mòdul NOTIFICACIONS és a la proposta de disseny.
- ESQUEMA 72.

### Desactivar el service worker (si mai calgués)
Substituïu el contingut de `src/sw.js` per aquest i publiqueu (els navegadors el canvien en la visita següent i el treuen):

```js
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); })
    .then(function () { return self.registration.unregister(); }));
});
```

## PAS 73

- **Càrregues**: Calendari i Equips i permisos reutilitzen les dades llegides (`fresc()`), amb «Actualitza»; `calendari_desa` torna només els esdeveniments desats i els esborrats (`desats`, `esborrats_ids`) i el client els combina.
- **Control d'entrada**: «Estat» sempre la primera columna (també amb una tria de columnes desada abans: `cols-tots|`); gestió de sancions (llista amb filtres, nova, edita, anul·la/recupera, esborra, CSV); estat de sanció `anul·lada` (entrades lliures); filtre d'estat de les entrades a la barra.
- **Motor**: obligatòries noves `atencio_individual` (diverses sessions el mateix dia) i codocència de suport trossejada (`Unitat.acompanya`, `_fusiona_suport`); GESTIO marca les assignacions de suport (`acompanya`, etiqueta «Suport de …») i no les posa a `trossos`.
- **Editor**: l'assistent proposa canviar l'aula de la sessió que ocupa l'aula si la moguda no en troba cap de lliure; l'atenció individual no avisa de «ja té classe aquell dia».
- **Documents** (carpeta docs): «Planificador · 1 Cotutoria», «2 Codocència d'un grup-classe», «3 Codocència d'un subgrup», «4 Codocència d'un subgrup trossejada».
- ESQUEMA 73.

## PAS 73c

- **Comprova la desiderata**: compara per matèria (especialitat + nivell + nom + hores) i suma la desiderata de totes les files de la matèria (claus `id_materia|hores`); així una fila separada amb les tisores (p. ex. diversitat AB amb codocència) no dona incoherències falses.

## PAS 74

- **Càrregues**: Nou professor/a, Nou alumne/a i Matrícula reutilitzen les dades llegides (`fresc()`); `matricula_desa`, `matricula_esborra` i `matricula_formulari_desa` tornen només la fila desada/esborrada (`fila`, `filaMatObj_`) i el client la combina (`combinaMat`). En donar d'alta un docent, s'afegeix a la llista «Substitueix a» sense tornar-la a llegir.
- **Calendari**: botó «Imatge» (PNG de la vista actual amb html2canvas 1.4.1 de cdnjs; còpia sense desplaçament).
- **Currículum › Aplica la desiderata**: una sola prova (`buits`/`altres` a la resposta) i sense bloqueig ni revisió de columnes en la prova.
- **Planificador**: botó «⟳ Actualitza les dades» més visible.
- **Departaments/àmbits**: anàlisi i proposta de mòdul a la proposta de disseny (PAS 74).
- ESQUEMA 74.

## PAS 74b

- **Comprova la desiderata**: si una matèria separada amb les tisores té desiderata a la fila original i a la nova amb el mateix docent (desada abans i després de separar), l'excés de la fila original no es compta (`desK`, `nf`). Abans: «Grups diferents» (2 a la desiderata, 1 assignat).
- **Separa** (tisores de Grups i distribució): la desiderata dels docents dels grups que es mouen passa a la fila nova (`mouDesiderata_`).

## PAS 75

- **Càrregues**: desar a l'alumnat (ESO, batxillerat, amonestacions, control d'entrada, consell orientador) només deixa obsoletes Matrícula, Nou alumne/a i el formulari d'amonestació (`MODULS_ALUMNAT`, `ESCRIU_ALUMNAT` a `marcaFrescor`); la resta de mòduls ja llegits es continuen aprofitant.
- **Currículum › Balanç i transferències**: finestra gran (`gs-modal--gran`), caixes arrossegables (`B.mou`, també al PDF) i codocència a les fletxes (`*` i text del pas del ratolí).
- **Planificador › Blocs simultanis**: l'etiqueta de la principal diu els suports de la codocència de suport trossejada («3 suports (1+1+1 h: …)», `suportsDe`).
- **Mòdul Departaments/àmbits** (`departaments`, nou): fulls `departaments_web` (presentació, imatge a Drive + miniatura, projectes, feines d'estiu, altres) i `departaments_publicat`; accions `departaments_web_dades`, `departaments_web_desa`, `departaments_web_imatge`, `departaments_publica`; `publics` → `quin: 'departaments'` (amb les imatges en base64). Permís: EQ-CAPS edició (cada cap, el seu); admin, tots i publica. Config: `carpeta_departaments`, `departaments_publicat`. Web: `lib/departaments-publicat.js` (build → `.cache/departaments-publicat.json` i `.cache/departaments-img/` → `/assets/img/departaments/`), `src/_data/departaments.js`, `src/departaments-i-ambits.njk`, `src/departament.njk` (paginació), `src/assets/css/departaments.css`; menú El Nostre Centre (només si hi ha publicació). Cal **configura** (mòdul, permís i fulls).
- **Editor › assistent**: fins a 10 moviments; finestra gran; docents a cada moviment; solucions sense incomplir cap regla obligatòria (distribució, mateix dia, dies diferents, trossejades, posicions fixes/prohibides de la sessió i del docent, mitja jornada, guàrdies `deficitsHE`). Necessita un horari del generador del PAS 75 (`posicions`, `docents[].fixes`, relacions de distribució i trossejades). Prova: `proves/e2e75c.mjs`.
- **Editor**: ocupació, cada franja 1 (també pati i biblioteca); doble clic amb diverses sessions: tria la clicada i intercanvia l'aula dins del bloc.
- **Matrícula**: ordre i filtre per columna (`COLS_MAT`, `S.mat.ord`, `S.mat.fc`).
- ESQUEMA 75.

## PAS 75b
- Departaments i àmbits també en castellà i anglès: `/es/departaments-i-ambits.html`, `/en/…` i `/es|en/departaments/{slug}.html` (abans el selector d'idioma i el menú en es/en portaven a un 404). Els títols i apartats es tradueixen; el contingut que escriuen els caps es mostra en català, amb un avís.
- Plantilles a `src/_includes/departaments-i-ambits.njk` i `src/_includes/departament.njk`; textos a `src/_data/departaments.js` (`text`).

## PAS 76
- **Configura obligatori** (ESQUEMA 76): mòdul **Sancions**; columnes `estat` i `id_sancio` a les amonestacions; `tipus` i `amonestacions` al full `sancions`; columnes `estat`, `data_tancat`, `tancat_per` a `departaments_web`; config `departaments_limit` i `departaments_bloqueig`. Les entrades taronja passen a vermell.
- **Control d'entrada**: estats blanc (res), groc (justificat, no compta mai; clic de l'administració al punt), vermell (sanció en curs) i verd (sancionat). Cada entrada compta segons l'hora: 8:15–9:15 = 1, 9:15–10:15 = 2, 10:15–11:45 = 3, 11:45–12:45 = 4, 12:45–13:45 = 5, després = 6 (`pesRetard`).
- **Amonestacions**: estat (blanc, vermell, verd) que només canvia l'administració amb una sanció; avís en línia (ESO/BAT/període) amb «compta les verdes» i la nota de les NOFC; doble clic = finestra de l'alumne/a (esquerra: sancions, només administració; dreta: amonestacions amb els fets).
- **Sancions** (mòdul nou): totes les sancions (acumulació de retards, ús del mòbil, acumulació d'amonestacions lleus, amonestació greu), llista amb filtres i ordre per columna, nova/edita/anul·la/recupera/esborra, PDF. Accions `sancions_dades`, `sancio_desa` (amb `tipus`, `entrades`, `amonestacions`), `sancio_esborra`, `entrada_estat`.
- **Departaments/àmbits**: subapartats Edició i Administració; barra del cap (Desa, Tanca/Obre); ajuda de format (negreta, cursiva, llistes, enllaços); vista prèvia en una pestanya nova amb el mateix codi que el web (`src/assets/js/departament-pagina.js`); data límit, bloqueig, tanca les obertes; només es publiquen les tancades. Web redissenyat (com Projectes › Llengües estrangeres) i imatge ajustada.
- **Balanç i transferències**: el marc s'ajusta a totes les caixes i a la finestra (cap caixa tallada).
- **Horaris**: subgrups de tipus **itinerari** (batxillerat) i columna «Itineraris» als altres subgrups; l'exportació porta `subgrups[].itineraris`; el resultat del motor porta `sessions[].recursos` (columna nova del full `horari_resultat`); l'editor fa servir els recursos. Regla obligatòria «classe cada dia» (catàleg i assistent de l'editor).
- **Calendari**: en entrar, sempre avui (amb la vista recordada).
- **Web**: icona «Àrea privada» (cadenat) a la capçalera i al menú mòbil, que porta a GESTIO (imprescindible a l'aplicació instal·lada).
- **Generador** (bundle `generador-horaris-pas76.bundle`): regla «classe cada dia», penalització en viu, Pausa/Continua i Atura amb les sessions que costen més de col·locar, itineraris.

## PAS 77
- **Sense canvis a l'Apps Script** (no cal enganxar el Code.gs ni executar configura).
- **Balanç i transferències**: el text emergent de les fletxes ja no diu «tot en codocència: dos docents a l'aula»; les matèries de codocència ho indiquen al costat del nom.
- **Control d'entrada**: fora el filtre «Estat» de la barra superior; es filtra amb el filtre de la columna Estat (ara amb el significat de cada color).
- **Amonestacions**: la finestra del doble clic té sempre la part esquerra; si no es pot sancionar, en diu el motiu (sense permís d'administració del mòdul, curs tancat o Apps Script anterior a les sancions).
- **Equips i permisos**: la primera columna queda fixa en desplaçar la taula i la matriu de permisos en horitzontal.
- **Ajuda i manuals**: fora les referències als passos de desenvolupament (PAS …); la versió és només la data. Tema nou a Departaments: «Provar-ho com un cap».

## PAS 78
- **Code.gs** (sense configura; ESQUEMA 76): la llista de caps de Desiderata › Departaments/àmbits inclou també les fitxes de prova actives de Professorat («… (fitxa de prova)»), per poder provar què veu un cap (`capsPossibles_`). No surten enlloc més de la planificació.

## PAS 79
- **Code.gs** (sense canvi d'ESQUEMA; executeu **configura** un cop per transferir les substitucions que ja hi ha): `transfereixSubstitucions_` passa les matèries (curriculum_grups.professor i horari_resultat.docents) i el càrrec de cap (departaments.cap, EQ-CAPS amb `sincronitzaCaps_`) de la persona titular inactiva al substitut actiu, i les torna quan el substitut passa a «baixa» i la titular a «actiu» (config `substitucions_transferides`). Es crida en desar Professorat, Nou professor/a i Ocupació (`ambHerencia_`) i a configura.
- **Departaments/àmbits**: columna `bloquejada` a departaments_web (bloqueig per departament/àmbit, `departaments_admin` amb `bloqueja_dep`); el cap només rep el seu departament/àmbit; `departaments` i `departaments_desa` també amb administració de Departaments/àmbits (el botó passa de Desiderata a Departaments/àmbits › Administració › Caps de departament/àmbit).
- **Generador** (bundle `generador-horaris-pas79.bundle`): etapes del càlcul al registre (primera solució i millores).

## PAS 80
- **Code.gs** (executeu **configura**: canvia el nom del mòdul a la pestanya moduls): el mòdul `departaments` es diu «Edició pàgina web departaments/àmbits»; `departaments` i `departaments_desa` també amb administració de Currículum; la publicació porta `cap` (nom públic del cap, sense fitxes de prova).
- **Currículum › Assignacions**: botó «Caps de departament/àmbit» (abans a Departaments/àmbits › Administració).
- **Web** (`departament-pagina.js`, `departaments.css`): el cap surt destacat al principi del Professorat; la imatge de la presentació, petita i a la dreta del text (màx. 40 % / 340 × 260 px; al mòbil, a sobre i 220 px).

## PAS 80b

- **Servidor local (`netlify dev`)**: no arrencava («Timed out waiting for port '8080'») perquè, abans de construir, Eleventy es quedava esperant la resposta de l'Apps Script (calendari i departaments publicats). Ara el temps màxim també cobreix la lectura de la resposta (15 s el calendari, 30 s els departaments) i, a més, `eleventy.config.js` no espera mai més de 20 s / 40 s: si GESTIO no respon, el web es construeix amb el que hi hagi a `.cache` (o amb `calendari.js`). Al build de Netlify passa el mateix: ja no es pot quedar penjat.
- `netlify.toml` té un bloc `[dev]` amb l'ordre i el port d'Eleventy explícits (`npx @11ty/eleventy --serve --port 8080`, web local a http://localhost:8888).

## PAS 81

- **Edició pàgina web departaments/àmbits**: la imatge de la Presentació ja no es retalla mai. Es veu sencera, amb la seva proporció, a la dreta del text (com a màxim el 40 % de la columna, 340 × 260 px; al mòbil, a sobre del text i com a màxim 220 px d'alt).
- **Mòdul NOTIFICACIONS** (categoria Administració): avisos importants i excepcionals (aproximadament un al mes) al mòbil o a l'ordinador de qui s'hi subscriu a la pàgina pública **Avisos** (`/avisos.html`, també es/en; icona de la campana a la capçalera i al menú del mòbil).
  - Subscripció sense compte ni dades personals: l'adreça tècnica del navegador, les claus, els cursos triats (cap = només els avisos de tot el centre) i l'idioma. Full `notificacions_db` (config › `db_notificacions`), pestanyes `subscripcions` i `avisos` (les crea **configura**).
  - Enviament: només l'administració del mòdul, sense aprovació; a tot el centre o a uns cursos; títol ≤ 50 i text ≤ 150 caràcters, enllaç opcional a una pàgina del web; a qualsevol hora; avís si el darrer és de fa menys de 30 dies. Historial (lliurats / fallits) i recomptes de subscripcions per curs.
  - Funcions de Netlify: `avisos` (`/api/avisos`, pública: clau pública, subscriu, estat i baixa; només adreces dels serveis de push de Google, Mozilla, Apple i Microsoft; límit de peticions per IP) i `gestio-avisos-envia` (`/api/gestio/avisos-envia`, amb sessió: l'Apps Script valida i dona els destinataris, s'envia amb `web-push` en lots de 50 i les subscripcions que responen 404/410 s'esborren).
  - Variables d'entorn de Netlify (mai al repositori): `VAPID_PUBLIC`, `VAPID_PRIVATE`, `VAPID_SUBJECT` (`mailto:…`). Dependència nova: `web-push` (package.json).
  - El service worker (`sw.js`) ja mostrava els avisos i obria l'enllaç: no canvia.
  - Política de privacitat (ca/es/en): apartat «Avisos» i els proveïdors (Google Workspace per al full; serveis de notificacions dels navegadors).

## PAS 82

- **Pàgina Avisos**: fora el text «N'hi haurà pocs: aproximadament un al mes» (ca/es/en).
- **Notificacions que no arriben (iPhone)**: l'avís de prova de 1r d'ESO va sortir amb 0 lliurats i 1 fallit (servei d'Apple), però no se'n sabia el motiu. Ara:
  - `gestio-avisos-envia` desa per què falla cada enviament (servei, codi i resposta, p. ex. `Apple 403 {"reason":"BadJwtToken"}`) a la columna `detall` de la pestanya `avisos` (la crea sola) i al registre de la funció a Netlify (Logs › Functions). GESTIO ho mostra a **Fallits** i al missatge final.
  - Comprovació de les claus VAPID: han de fer parella (la pública es calcula de la privada). Si no, no es deixa subscriure ningú (`/api/avisos` respon `no_configurat`) ni enviar (`vapid_no_coincideixen` / `vapid_invalid`). Les claus es netegen d'espais, cometes i «=» finals.
  - `VAPID_SUBJECT` ha de ser `mailto:adreça@domini` (o `https://…`) sense espais; si no ho és, s'envia amb `https://institutjoanmiro.cat`. Apple rebutja els remitents no vàlids.
  - A dalt del mòdul Notificacions: «✔ Claus de les notificacions correctes · remitent …» o el problema (GET `/api/gestio/avisos-envia`).
- **Capçalera al mòbil i a l'aplicació instal·lada**: el botó del menú quedava fora de la pantalla (les icones de la guia, els avisos i l'àrea privada no hi cabien; la pàgina feia 423 px d'ample en un mòbil de 375). Per sota de 560 px aquestes tres icones van dins del menú (Guia per a famílies, Avisos i Àrea privada, al final).

## PAS 83

- **Notificacions per trossos** (perquè una funció de Netlify té 10 s com a màxim i 2.000 dispositius no hi caben d'un sol cop; les «background functions» depenen del pla):
  - `POST /api/gestio/avisos-envia` amb `accio`: `inicia` (l'Apps Script valida i registra l'avís «enviant»: `notificacions_prepara`), `tros` (els 400 dispositius següents, per ordre de codi a partir del `cursor`: `notificacions_tros`; s'envien 100 alhora i `notificacions_resultat` suma lliurats/fallits, avança el cursor i, quan no en queden, posa «enviat») i `atura` (`notificacions_atura`: «aturat»).
  - GESTIO fa els trossos l'un darrere l'altre amb la barra «Enviant l'avís… 800 de 2.000». Si s'interromp, l'avís queda «enviant… X de Y» i es pot **Continuar** (sense repetir ningú) o **Aturar**. Mentre n'hi ha un «enviant», no se'n pot enviar cap altre (`avis_en_curs`).
  - Destinataris: els subscrits quan es crea l'avís. Les subscripcions caducades (404/410) s'esborren d'una sola vegada (abans, fila a fila). Els motius dels fallits se sumen entre trossos.
  - Pestanya `avisos`: columnes noves `enviats` i `cursor` (es creen soles).
  - Proves: 1.030 dispositius en 3 trossos (400 + 400 + 230), cap repetit; un tros amb un servei lent (0,3 s per enviament) triga uns 1,2 s.

## PAS 84

- **Amonestacions**: a partir del 25/11/2026 tot el professorat les redacta al mòdul. Abans, cal tornar a executar **importaAmonestacions** (Apps Script) per portar les del formulari posteriors al 5/11: és incremental (salta les que ja hi són: mateix alumne/a, data, professor/a i inici dels fets). Després, tanqueu el formulari antic perquè no hi entri res més.
- **Portada de GESTIO**: targetes petites (icona i nivell a dalt, nom a sota); la descripció surt en passar-hi el ratolí (o amb el focus del teclat); fora «Obre →». El text de presentació va al costat del títol GESTIÓ · INSTITUT JOAN MIRÓ.
- **Foto de capçalera (també al web)**: en una pàgina curta no es podia baixar prou per esvair-la del tot i s'hi quedava a mitges. Ara s'esvaeix del tot en arribar al final de la pàgina i es torna a calcular quan el contingut canvia d'alçada (base.njk).

## PAS 85

- **Destacats (portada de GESTIO)**: l'estrella ☆ de cada targeta afegeix el mòdul a la secció «★ Destacats», a dalt de tot (també amb una pestanya de grup triada). Sense cap destacat, no surt. Es desa per persona al nucli, pestanya nova `preferencies` (email, destacats separats per |, data; la crea sola) amb l'acció `destacats_desa`; `inici` torna `destacats` (només els mòduls als quals encara té accés). Desar-los no invalida les dades llegides dels mòduls.
- **Horaris · editor › Tutories i reunions (PDF)**: mapa de tutories (sessions de la matèria «Tutoria»: grup-classe i tutor/a, amb el nom curt) i reunions (sessions de tipus `reunio`) per franja i dia, en un full A4 apaïsat amb el logo; les caselles amb reunió, en taronja.
- **Control d'entrada · avís de retards**: no era un error. L'avís compta retards ponderats per l'hora (PAS 76: 9:15–10:15 → 2…), no entrades, i només dins del període (1 mes: des del 24/10). P. ex. 3 entrades a les 9:2x = 6 retards; una entrada del 23/10 surt a la llista però ja no compta. Ara l'etiqueta diu les dues coses («⚠ 6 ret. · 3 entr.») i el text emergent explica el càlcul.

## PAS 86

- **Control d'entrada · pes de cada retard** (canvi de la regla del PAS 76): fins a les 10:15 → 1; 10:15–11:45 → 2; 11:45–12:45 → 3; 12:45–13:45 → 4; a partir de 13:45 → 6. Justificades (grogues) → 0. Les entrades d'abans de les 9:15 (que la regla no esmenta) compten 1.
- **Etiqueta de l'avís**: retards totals des de l'inici de curs (dates clau del calendari, «inici» de classes: 8/9/2026; `retards.inici_curs`) i, al costat, els sancionats (verds) o en tràmit (vermells): «⚠ 12 · 6 sanc.». El text emergent explica el càlcul i per què surt l'avís (criteri N retards o més en el període). El període «tot el curs» comença també a l'inici de classes (abans, l'1 de setembre).
- La llista de l'avís (PDF) té les columnes Total curs i Sancionats, i la columna Darrer torna a sortir plena (una línia de codi havia quedat dins d'un comentari).

## PAS 87

- **Control d'entrada · pes de cada retard** (substitueix el del PAS 86): 8:15–9:15 → 0; 9:15–10:15 → 1; 10:15–11:45 → 2; 11:45–12:45 → 3; 12:45–13:45 → 4; 13:45–14:45 (i després) → 5. Justificades → 0.
- **Períodes de l'avís**: 1, 2 i 3 setmanes, 1, 2 i 3 mesos i tot el curs (per defecte; des de l'inici de classes). Quantitat: de 3 a 50. El valor ja desat a config › retards_periode es manté: cal triar «tot el curs» al desplegable un cop (administració del mòdul).
- **Etiqueta «⚠ X · Z sanc.»**: només als alumnes que compleixen el criteri; X = retards del període triat (sense les justificades), Z = d'aquests, sancionats (verds) o en tràmit (vermells). La llista de l'avís (PDF): Retards, Entrades i Sancionats del període.
- **Destacats**: l'estrella no es podia clicar (en passar el ratolí per la targeta, la targeta quedava per sobre de l'estrella i el clic obria el mòdul). Ara l'estrella és sempre a sobre.

## PAS 88

**Llibres de text integrats a GESTIO** (abans, el lloc separat institutjoanmiro-llibres; ja no es fa servir).
- **Dades**: continuen al full **joanmiro_db** (pestanyes materies, llibres, observacions_generals, seguiment, historial i config). La pestanya **departaments** de joanmiro_db no es toca: la fa servir Programacions (que continua amb el seu Apps Script).
- **Mòdul «Llibres de text»** (grup Organització del curs): cada matèria té una **especialitat** (columna nova `especialitat` de materies) i, per tant, un **departament/àmbit** de **Currículum › Assignacions › Caps de departament/àmbit**. **Només el cap** edita les matèries del seu departament/àmbit (permís d'edició per a EQ-CAPS, que es posa sol). Els responsables d'especialitat que no són caps **no** editen. L'administració del mòdul ho edita tot i té: seguiment, observacions generals per nivell, especialitats de les matèries, configuració (període obert/tancat, termini, curs publicat, curs en gestió) i «Prepara el curs» (copia matèries i llibres d'un curs a un altre). Informe PDF (amb logo) del departament/àmbit i complet.
- **Pàgina pública** `/llibres.html` (ca/es/en), dins del web: curs publicat, per nivells, amb observacions i descàrrega en PDF (amb logo). Les pàgines d'etapa hi enllacen (`?etapa=`), ja no al lloc antic. Dades per `/api/gestio-publics?quin=llibres`.
- **Posada en marxa** (un cop):
  1. Al full **joanmiro_db**, comparteix-lo amb **permís d'edició** amb el compte que executa l'Apps Script de GESTIO (si no és el mateix propietari).
  2. Al full **ijm_nucli_db**, pestanya `config`, posa a **db_llibres** l'adreça (o l'ID) de joanmiro_db.
  3. Executa **configura** (crea el mòdul i el permís d'EQ-CAPS i, en tenir db_llibres, executa `vinculaLlibres`: omple l'especialitat de les matèries a partir del Currículum; el registre diu quantes en queden sense).
  4. A GESTIO › Llibres de text › Administració › **Especialitats de les matèries**, assigna les que faltin.
  5. Comprova Configuració (curs publicat i curs en gestió).
  6. Quan tot funcioni, es pot esborrar el lloc de Netlify **institutjoanmiro-llibres**. El seu Apps Script dins de joanmiro_db es pot deixar (Programacions fa servir el seu propi accés).
- Fitxers: `Code.gs` (secció PAS 88), `gestio.js`/`gestio.css` (mòdul), `gestio-api.mjs` (accions llibres_*), `gestio-publics.mjs` (quin=llibres), `src/llibres.njk` + `es/` + `en/`, `_includes/llibres.njk`, `assets/js/llibres.js`, `assets/css/llibres.css`, `_includes/etapa.njk` (enllaç), ajuda i manuals (`manual-llibres.pdf`, `guia-llibres.pdf`).

- **PAS 88c**: en assignar especialitats només s'escriu la columna `especialitat` de materies (abans es reescrivia tota la pestanya i podia topar amb fórmules, validacions o proteccions). Si GESTIO no pot escriure a joanmiro_db, el missatge ho diu i mostra l'error de Google (cal permís d'edició per al compte que executa l'Apps Script; si hi ha pestanyes protegides, afegir-lo com a editor).

- **PAS 88d**: les accions d'administració de Llibres (especialitats, observacions, configuració, prepara el curs) no arribaven a l'Apps Script: el nom de l'operació («accio») trepitjava el de l'acció de l'API i Netlify responia «acció desconeguda» (es veia «Hi ha hagut un error»). Ara l'operació va a «operacio». Desar especialitats torna només el recompte. Els errors mostren el detall entre parèntesis.

- **PAS 88e**: la **primera línia** del `Code.gs` diu sempre l'últim pas que l'ha modificat (p. ex. `// PAS 88e · 24/11/2026 …`): així, a l'editor d'Apps Script, es veu d'un cop d'ull quina versió hi ha enganxada.

## PAS 89

- **Càrrecs en un sol lloc**: a **Currículum › Assignacions**, el botó «Caps de departament/àmbit» passa a ser **Càrrecs** (nivell edició del Currículum), amb tres pestanyes:
  - **Tutories**: el tutor/a de cada grup-classe. Si el grup té la matèria Tutoria al Currículum, és el professor/a d'aquella fila (es canvia la fila); si no, es desa a `config › tutories_sense_materia` (JSON grup → id_professor).
  - **Altres càrrecs**: la llista (`config › carrecs`, ampliable) i qui en té cadascun.
  - **Departaments/àmbits i caps**: el mateix d'abans (l'edita l'administració).
- El camp **Càrrec** del Professorat i de l'Ocupació **ja no s'edita** (surt en gris): el calcula `sincronitzaCarrecs_` = altres càrrecs + «Tutor/a <grup>» + «Cap de <departament/àmbit>». Es recalcula sol en desar Càrrecs, els departaments/àmbits, la graella del Currículum, aplicar la desiderata, el Professorat i l'Ocupació. El substitut continua heretant el càrrec.
- **Migració** (`configura`, un sol cop, `config › carrecs_migrats`): els «Tutor/a <grup>» escrits a mà al càrrec d'un grup sense matèria Tutoria passen a `tutories_sense_materia`. Els «Cap de …» de departaments que ja no existeixen desapareixen.
- **Pendents de 2n d'ESO**: `provaPendents2ESO()` (només informa al registre d'execució) i `importaPendents2ESO()` (desa) copien el camp «Pendents» del full `config › font_pendents_2eso` a l'alumnat de **2n d'ESO** (ijm_alumnat_db). L'alumne/a es busca pel nom; el registre llista canvis, no trobats, dubtes i alumnes de 2n que no surten al full. Els altres nivells no es toquen.
- ESQUEMA 78.

- **PAS 89b**: faltaven `carrecs_dades` i `carrecs_desa` a la llista ACCIONS de `netlify/functions/gestio-api.mjs` (en obrir Càrrecs sortia «Hi ha hagut un error»). Cada acció nova del client s'ha d'afegir també a ACCIONS; el servidor de proves ara ho comprova.

- **PAS 89c**: Càrrecs, els noms escrits diferent (majúscules, apòstrof ’ o ', espais) compten com el mateix càrrec de la llista («Cap d'Estudis» = «Cap d'estudis»): abans, en desar, sortia «Hi ha un càrrec que no és a la llista».

## PAS 90

- **Desiderata › Docents**: columna nova **Altres especialitats** = hores del docent a la desiderata desada d'altres especialitats (`horesAltresEsps_`, a `desiderata_dades › altres`). També compten per a la **Diferència** (lectives − assignades − altres). També al PDF i a l'Excel.
- **Substitucions**: en tornar el titular (titular «actiu», substitut «baixa»), torna **tot** el que encara és del substitut al Currículum, a l'horari i a la **desiderata** (abans només el transferit en començar; el que se li assignava després s'hi quedava). No tornen les assignacions que el substitut ja tenia abans de substituir (`config › substitucions_transferides › propies`). Mentre dura, la desiderata del titular passa al substitut.
- La comprovació es fa sempre en desar el Professorat i l'Ocupació, i també a **configura**: així s'arreglen les substitucions que ja havien acabat.

## PAS 91

- **Desiderata › Docents**: «Lectives alumnat» = la suma de les lectives amb alumnat de la fitxa (lectives ESO i Bat, atenció individual i tutories), les mateixes que es veuen i s'editen a **Ocupació**. «Assignades» es desdobla en **especialitat** (desiderata pròpia + tutoria) i **altres especialitats** (una línia per especialitat i total). La **Diferència** diu el total i, entre parèntesis, les hores que ja té de l'especialitat i d'altres.
- **Tutoria**: compta sempre com a hora de l'especialitat del docent. A la desiderata es compta pel Currículum (`horesTutoria_`, files de Tutoria assignades al docent) i les claus de Tutoria (`clausTutoria_`) no compten ni a la pròpia ni a «altres». Al **Document per especialitat** i al **Balanç i transferències**, la Tutoria és de l'especialitat que la imparteix (no «d'altres especialitats»).

- **PAS 91b**: Desiderata › Docents classifica les hores per l'**especialitat de la matèria** (`assignacionsEsp_ › esp_materia`, de Currículum › Matèries): les matèries alienes cedides a aquesta desiderata van a «altres especialitats». De les desiderates d'altres especialitats només compten les claus que encara són d'aquella especialitat (abans, una desiderata desada abans que una matèria canviés d'especialitat es comptava dues vegades).

## PAS 92

- **Suport a l'aula (codocència d'un sol grup)**: camp nou `suport` (si/no) a Currículum › Assignacions i acció `curriculum_suport` (tisores › «Suport a l'aula…»): fila nova amb les hores del segon docent. No compta per sumar les hores del grup (ni a «Genera els grups», que la conserva). Al planificador surt «Suport de …» i a l'exportació porta `suport_de` (id de la principal: la fila sense suport amb més hores); el motor (generador-horaris PAS 92) la posa a la mateixa hora que la principal i no ocupa el grup-classe. Les hores B amb un docent per meitat: tisores + bloc d'hores B, com fins ara.
- **Balanç i transferències**: botons **Desa** (`curriculum_balanc_desa` → `config › curriculum_balanc_posicions`) i **Posició inicial**; les posicions es llegeixen amb el mòdul.
- **Acollida**: matèria multinivell (ESO-BAT X) creada per `configura` (`afegeixAcollida_`, una sola vegada, amb les dades de l'Atenció individual). `esMultinivell_` hi inclou «Acollida».
- ESQUEMA 79 (camp `suport`): cal executar **configura**.

## PAS 93

- **Planificador › Proposa els blocs del nivell (hores B)**: de 2 en 2 per defecte. Per ordre alfabètic, la primera matèria amb l'última, la segona amb la penúltima… (3r ESO: Anglès + Tecnologia, Física i Química + Projecte); cada parella fa dos blocs (G1/G2 i G2/G1) amb una etiqueta «Mateix dia que» per parella. Amb un nombre senar, les 3 últimes en rotació (com abans). Les dues meitats de la mateixa matèria amb dos docents no es proposen (bloc a mà).
- Document nou: `docs/Planificador · 7 Suport a l'aula d'un sol grup.docx` (Anglès 4t ESO B).

## PAS 94

- **Planificador › Regles › Matemàtiques i el pati** (casella; si està activa, és obligatòria): a les matèries de l'especialitat de Matemàtiques (no les optatives: nom amb «Optativa» o en un bloc simultani de tipus optativa; tampoc el suport a l'aula ni l'atenció individual), com a molt la meitat de les hores, arrodonida a la baixa, per sota del pati (franges lectives de després del primer esbarjo): 3 h → 1; 4 h → 2. Una matèria trossejada del mateix grup es compta junta. Subcasella **Cap a les 13:45** (franja que comença a les 13:45). Es desa a `horaris_regles.toves.mates_pati` / `mates_pati_ultima` i surt a la llista d'obligatòries. Al generador: `Motor._mates_pati` (bundle `generador-horaris-pas94.bundle`), proves `TestMatesPati`, `REGLES.md`.
- **Editor › graelles noves**: **Reunions** (totes o una) i **Espais lliures** (tota la setmana, un dia o un dia i una hora; aules del planificador i de l'horari, agrupades per tipus), totes dues amb PDF.
- **Editor › Fulls de guàrdia (PDF)**: un full per dia (o el dia d'una data): professorat × franges amb el que fa cadascú i la taula d'absències (7 files per franja, 4 a l'esbarjo) amb el professorat de guàrdia.
- **Editor › Declaració horària (PDF)** (nivell admin de l'editor): un full per docent amb el format de l'administració. Acció nova `horari_declaracio_dades` (NIF, càrrec, situació, anys, català, especialitat, hores lectives del Professorat i reduccions de guàrdia RA/HC). Config noves: `declaracio_codi_centre`, `declaracio_centre`, `declaracio_municipi`, `declaracio_carrec_direccio`, `declaracio_tarda` (p. ex. «dimecres 15:30-16:30 RDC; dimecres 16:30-17:30 RD»); el nom de la direcció és `matricula_direccio`. Cal executar `configura` perquè surtin a la pestanya config.

## PAS 95

- **Editor › Fulls de guàrdia**: A3 vertical, dos fulls per dia (horari del professorat del dia i graella d'absències/signatures). `escalaUnFullHE` prova escales cada vegada més petites en un document de prova fins que cada part hi cap en un full.
- **Editor › Declaració horària**: logo del Departament a l'esquerra (`src/assets/icones/logo-departament-educacio.png`; sense el fitxer, surt el text), logo de l'institut al centre, dies de la mateixa amplada, matèries de més de 20 caràcters abreujades amb nota «(n)» i llegenda al peu; sempre un sol full A4.
- **Mòdul nou «Horaris»** (`horaris_consulta`, només consulta): el codi de graelles de l'editor amb `S.he.mod = 'horaris_consulta'` (sense importar, editar, fulls de guàrdia ni declaració); de partida, l'horari del docent connectat (`jo`). Acció `horari_consulta_dades`. `configura` dona consulta al Claustre.
- **Categoria «Horaris»** a la portada: planificador, editor i consulta (`configura` canvia el grup si encara era «Organització del curs»).
- **Amonestacions › Informes setmanals** (admin del mòdul): tutor/a, coordinació de nivell i direcció (cap d'estudis i coordinació pedagògica) segons els càrrecs del Professorat; dia i hora. Config `amonestacions_informes` i `amonestacions_informes_darrer`. Acció `amonestacions_informes` (operacio dades/desa/ara).
- **Cua de correus**: pestanya `correus` d'ijm_nucli_db (sense dades de l'alumnat: el cos es fa en enviar). Accions només amb el secret: `correus_pendents` (també posa a la cua els informes setmanals que toquen) i `correus_resultat`. Funcions de Netlify: `gestio-correus-programat` (cada 15 minuts) i `POST /api/gestio/correus` (amb sessió, «Envia ara»). Variables d'entorn (PAS 95b, pròpies de GESTIO): **GESTIO_SMTP_USER** (no-reply@institutjoanmiro.cat) i **GESTIO_SMTP_PASS** (contrasenya d'aplicació del compte no-reply); opcionals GESTIO_SMTP_HOST, GESTIO_SMTP_PORT, GESTIO_SMTP_FROM. Les SMTP_USER/SMTP_PASS (formulari de contacte antic de `netlify-functions`, compte personal) no es fan servir.
- **Mòdul nou «Treball de recerca»** (`treball_recerca`, categoria Alumnat; fase 1): quotes (alumnat ÷ professorat × professorat de l'especialitat, arrodoniment cap a les especialitats amb més professorat) amb vist-i-plau, importació de preferències (formulari) i notes (fulls de Google), assignació automàtica per nota i manual, data límit, associació per part dels caps, tancament, bloqueig i vist-i-plau per departament/àmbit, consulta del professorat i correus. Dades a ijm_alumnat_db › `tr_alumnes`; estat a config › `tr_estat`. Accions `treball_recerca_dades` i `treball_recerca_accio` (operacio …). Gestors = edició del mòdul (cal donar-la a coordinació de batxillerat a Equips i permisos); el Claustre hi té consulta.
- ESQUEMA 80: cal executar `configura` (mòduls, permisos del Claustre, categoria Horaris, claus de config).

## PAS 95b

- La cua de correus de GESTIO fa servir variables pròpies: **GESTIO_SMTP_USER** i **GESTIO_SMTP_PASS** (compte no-reply@ amb contrasenya d'aplicació). Les SMTP_USER/SMTP_PASS existents són del formulari de contacte antic (`netlify-functions/procesa-contacte.js`, compte personal) i GESTIO no les fa servir mai: sense les GESTIO_SMTP_*, els correus es queden a la cua.

## PAS 95c

- **Horaris · editor (i Horaris) donaven HTTP 504**: `horariEditorDades_` cridava `jornadaDe_()` una vegada per docent i cada crida tornava a llegir el full del professorat (≈100 lectures de full per obrir l'editor; amb el full real, més de 10 s → la funció de Netlify talla amb 504). Ara la jornada surt de la mateixa lectura del professorat (3–9 lectures). Auditoria de la resta d'accions de lectura (`proves/t96b.mjs`): cap no creix amb el nombre de docents.

## PAS 96

- **Fulls de guàrdia**: l'horari del professorat omple el primer full i un terç del segon; els dos terços restants, la graella d'absències (`escalaPaginesHE`: màxim 2 fulls i la graella no passa del terç).
- **Declaració horària**: marge superior més ample, una línia en blanc abans de «Horari professor/a» i logo del Departament més petit.
- **Mòdul Horaris**: cada docent només veu el seu horari (al tipus Docent només hi ha el seu; el servidor ja no envia les reduccions ni les franges fixes/prohibides dels altres). **El meu horari (XLS)**.
- **Treball de recerca**: les quotes compten el professorat segons la jornada (sencera 1, ⅔ 0,67, mitja 0,5). Els caps només necessiten Consulta.
- **Projecte Rebuts** (repositori a part, versió 7): editar un rebut des de Consulta / Informes (patch `rebuts-v7-edita-rebut.patch`).

## PAS 97

- **Fulls de guàrdia**: cada casella de la graella en una sola línia (matèria grup · aula) amb lletra de fins a 10 pt; si no hi cap, matèria abreujada (llegenda sota la graella) i, només en últim cas, lletra més petita en aquella casella. La graella d'absències sempre cap als dos terços del segon full (la llista «De guàrdia» ajusta la lletra a les seves files): abans, quan la llista era llarga, el full passava a tres pàgines i `escalaPaginesHE` encongia tota la lletra fins a ~2,7 pt.
- **Rebuts dins de GESTIO (opció B)**: mòdul `rebuts` (Secretaria). La pàgina és la mateixa de l'aplicació de rebuts (`rebuts-web/` → `/gestio-rebuts/`, dins d'un iframe) amb l'adaptador `js/app-gestio.js`: les crides van a `/api/gestio/api` amb `accio: 'rebuts'` i el servidor (`rebutsGestio_` a Code.gs) fa la mateixa validació que les funcions Netlify antigues i crida el codi de l'aplicació (`Rebuts.gs`, generat amb `python3 lib/gestio/rebuts_gs.py <Code.gs de projecte-rebuts>`). Les dades són les de sempre (`rebuts_db`, configuració `db_rebuts`); no es copien ni es mouen.
  - Fases (`rebuts_fase`): 1 consulta · 2 nou rebut, editar i anul·lar (a partir d'aquí els rebuts es fan només a GESTIO) · 3 administració i curs nou · 4 retirar el lloc antic. Abans de cada fase: `copiaRebuts()`.
  - Rols: administració de GESTIO → admin; Edició → secretaria; Consulta → consulta.
  - Proves: `t97.mjs` (fases, rols i que les files antigues no canvien) i `e2e97r.mjs` (iframe).

## PAS 98

- **Fulls de guàrdia**: cada casella busca la lletra més gran amb què el text hi cap sencer (fins a 8,5 pt; nom 9), en una o dues línies i amb marge als costats (`ajustaGuardiaHE`); si quedaria per sota de 7 pt, matèria abreujada (llegenda). Al PAS 97 (fins a 10 pt) el text tocava les vores.
- **Treball de recerca**: el vist-i-plau de cada departament/àmbit (el que posa els correus a la cua) és a la pestanya **Assignacions** (`htmlVistiplauTr`, gestors). El de les quotes es diu «Dona el vist-i-plau a les quotes» (no envia res).
- **Rebuts · fase 2**: `sincronitzaFaseRebuts_` (Rebuts.gs) escriu `gestio_fase` a rebuts_db › config en obrir el mòdul i a cada POST. L'aplicació de rebuts **versió 8** (patch `rebuts-v8-fase-gestio.patch`, repositori projecte-rebuts) rebutja a `doPost` crear/editar/anul·lar (fase ≥ 2) i l'administració (fase ≥ 3) amb `fet_a_gestio`. Rebuts.gs regenerat des de la v8.
- **Equips › Permisos i Per persona**: mòduls agrupats i ordenats com a la portada (`ordenaModulsGrup`; el servidor envia el `grup` de cada mòdul).
- Proves: `t98.mjs`, `e2e98t.mjs`, `e2e98p.mjs`.

## PAS 99

- **Rebuts dins de GESTIO**: sense la franja de dalt (nom, perfil, Ajuda, GESTIO), el títol ni el peu de l'aplicació (CSS `.dins-gestio`). L'ajuda de l'aplicació és ara a la «?» del mòdul (gestioAjuda › rebuts) i al Manual (PDF).
- **Fase 4** (`rebuts_fase` = 4): GESTIO funciona com a la 3 i escriu `gestio_fase` = 4; l'aplicació de rebuts **versió 9** (patch `rebuts-v9-desactivada.patch`) respon `traslladat` a tot (menys `ping`) i mostra l'enllaç a GESTIO. Reversible posant 3.
- **Alumnat de GESTIO a Rebuts** (fase ≥ 3): `vinculaAlumnatRebuts()` (simulació) i `vinculaAlumnatRebutsAplica()` (còpia + enllaç + `config › rebuts_alumnat = gestio`). La pestanya `alumnat` de rebuts_db queda com a taula d'enllaç (`id_alumne` ↔ `id_gestio`); nom, nivell i actiu es copien de GESTIO a cada Nou rebut / Administració / resum (`vinculaAlumnatRebuts_(true)`, amb el lock); el nom anterior es guarda a `nom_abans_gestio`. Nou rebut només ofereix l'alumnat enllaçat (`alumne_no_gestio`); l'alumnat no s'edita ni s'importa a Rebuts (`alumnat_a_gestio`); el Curs nou només canvia el curs.
- Proves: `t99.mjs` (58), `e2e99r.mjs`.

## PAS 100

- **Rebuts · alumnat de GESTIO automàtic des de la fase 2**: Nou rebut mostra l'alumnat actiu de GESTIO (ESO i BAT) sense haver d'executar res (`alGestio` = fase ≥ 2 i `rebuts_alumnat` ≠ `propi`). `vinculaAlumnatRebuts_` escriu només les cel·les que canvien (capçalera nova, files canviades de la primera a l'última cel·la, alumnat nou al final); un `id_gestio` repetit: val la primera fila i la resta es posa inactiva. `vinculaAlumnatRebutsAplica()` queda opcional (fase ≥ 2).
- **Administració › Alumnat** desapareix dins de GESTIO (`window.Rebuts.alumnatGestio`): només Conceptes i Curs nou.
- **Franja**: a més del CSS, `app-gestio.js` amaga la capçalera de l'aplicació; els CSS/JS de `/gestio-rebuts/` porten `?v=100`. (La franja de la captura era perquè el PAS 99 encara no s'havia aplicat.)
- Proves: `t100.mjs`, `e2e100r.mjs` (t97–t99 amb `rebuts_alumnat = propi`).

## PAS 101

- **Velocitat (Apps Script)**: a les accions de només lectura (`ACCIONS_LECTURA_`: inici, dades, desiderata_dades, horaris_dades, ocupacio_dades, horari_editor_dades, horari_consulta_dades, departaments_web_dades, carrecs_dades, calendari_dades, matricula_dades, sancions_dades), `llegeixFull_` recorda cada full llegit durant la petició (`MEMO_FULLS_`, clau = id del llibre + nom del full; es retorna una còpia) i `llegeixConfig_` fa servir la configuració del context. Les accions que escriuen no la fan servir. Exemples (dades de prova): horaris_dades de 8 a 2 lectures, ocupacio_dades de 6 a 1, amonestacions de 6 a 3. horari_declaracio_dades i treball_recerca_dades en queden fora perquè poden escriure.
- Ja hi havia la memòria cau del context (CacheService, 60 s: configuració, professorat, PAS, equips, membres, permisos).
- Proves: `t101.mjs` (cada acció: mateix resultat amb i sense memòria i cap escriptura).
- Generador d'horaris (repositori a part): `generador-horaris-pas101.patch` (aules: codocència i alternatives).

## PAS 102

- **Planificador › Reunions**: el camp **Nom** és més ample (min. 22rem; `title` amb el nom sencer).
- **Planificador › Sessions lectives › Blocs simultanis**: **↑/↓** per reordenar (acció `mou-bs`: intercanvia el bloc amb l'anterior/el següent del mateix nivell dins de `S.subg.blocs`). Les sessions que ja no existeixen surten en vermell («✗ Sessió desconeguda ASG-…#P…», `.gs-hor__orfe`) amb **×**; abans el `filter(Boolean)` les amagava. Desar amb una sessió desconeguda és un error, al client (`errorsBlocs`) i al servidor (`horarisSubgrupsDesa_`).
- **Planificador › Regles**: dues regles **obligatòries opcionals** amb valor (caselles a `gs-hor__opc`): `toves.max_forats_actiu` + `max_forats` (0–5, per defecte 2: forats per docent a la setmana) i `toves.max_permanencia_actiu` + `max_permanencia` (21–27, per defecte 25: de la primera a la darrera franja lectiva ocupada de cada dia + guàrdies d'esbarjo). `REGLES_PER_DEFECTE`, `horarisReglesDesa_` (limita al rang) i `reglesMotor_` (surten a les obligatòries si estan actives).
- **Editor d'horaris › Informe** (`data-he="informe"`, només a l'editor): taula per docent amb `statsDocentHE` (ocupació, alumnat, reduccions, lectives, guàrdies o/p/b/rg, total guàrdies, forats, permanència), estadístiques (mitjana, mediana, mínim, màxim, desviació típica) i resum; **Exporta a XLS** (SheetJS) i **Exporta a PDF** (jsPDF + autoTable, amb el logo).
- Proves: `t102.mjs` (regles: desar, rang, catàleg i exportació) i `e2e102.mjs` (reunions, blocs, regles i informe XLS/PDF).
- Generador d'horaris (repositori a part): `generador-horaris-pas102.patch` (motor: restriccions dures `sum(forats) ≤ X` i `sum(span) + guàrdies d'esbarjo ≤ P`; validador: línies d'info i error si l'ocupació d'un docent ja supera la permanència màxima).

## PAS 103

- **Planificador › Reunions**: el desplegable «+ docent…» és estret (`.gs-hor__reun-afegeix`, 8,5rem).
- **Editor › Declaració horària**: marge superior 17 mm (abans 13), dues línies en blanc abans de «Horari professor/a» i tres abans de «Lloc». Continua sent un sol full (l'escala s'ajusta sola).
- **Treball de recerca · excepcions** (només gestors): a `config › tr_estat`, `extra` (codis de l'alumnat de 2n BAT afegit a mà) i `exclosos` (codis de l'alumnat de 1r BAT retirat). Només codis, cap nom.
  - `alumnesTr_(E)` inclou els de 2n de `extra` i marca els retirats (`exclos`). `actiusTr_` els treu de quotes, importació, assignació (automàtica i a mà), associació, departaments, consulta, vist-i-plau i correus (`missatgeTr_`).
  - `escriuTr_` desa també els retirats, de manera que les seves dades es conserven.
  - Operacions noves de `treball_recerca_accio`: `afegeix_2bat`, `treu_2bat`, `retira` i `reincorpora`. Retirar o treure buida l'especialitat i el docent. Si el departament és tancat, bloquejat o té vist-i-plau, dona `tr_departament_tancat`.
  - Les dades porten `extra`, `exclosos` i `candidats_2bat` (aquests dos darrers, només per als gestors).
  - UI: quadre «Excepcions» a Alumnat i assignació, l'etiqueta «2n BAT» i els botons «Retira» / «Treu» / «Reincorpora».
- Proves: `t103.mjs` (27), `e2e103.mjs` (TR i reunions) i `e2e103d.mjs` (declaració).

## PAS 104

- **Treball de recerca: la nota i les preferències es poden editar a mà després d'importar-les** (pestanya Alumnat i assignació).
  - La nota es canvia en un camp a la taula (`data-trn`, sense tornar a pintar). Les preferències es canvien amb el botó ✎, que obre un modal amb cinc desplegables (`data-trpi`).
  - Els canvis queden pendents a `S.tr.n` i `S.tr.p`, al costat dels de `S.tr.a`. **Desa els canvis (N)** els envia tots junts a `assigna_desa`, amb aquests camps opcionals per a cada alumne: `nota` (0–10, admet coma; en blanc vol dir sense nota), `prefs` (especialitats vàlides, sense repetir, com a màxim 5) i `especialitat`.
  - Si una nota no és vàlida, l'error és `tr_nota_invalida`.
  - No es pot assignar automàticament mentre hi hagi canvis sense desar.
- **Treball de recerca · PAS 104b: la taula d'Alumnat i assignació s'endreça per qualsevol columna.** Es fa amb `data-tr="ordre"`, i l'ordre triat es guarda a `S.tr.ord = {k, dir}`. Té en compte els canvis encara no desats. Les caselles buides van sempre al final. La primera vegada que s'endreça per nota, l'ordre és de més alta a més baixa.
- **Treball de recerca: guia per als caps de departament/seminari**. És un Claude Doc nou, exportat a docx a `docs/`.
- **Horaris: caselles no preferents del professorat**.
  - A Professorat › Graella, el cicle de cada casella passa a ser lliure → fixa → prohibida → **no preferent** → lliure (`editaGraella(…, ambNP)`). Només ho té la graella del docent.
  - Les caselles no preferents es desen a la columna nova `horaris_professorat.no_preferents`. Una casella no pot ser no preferent i alhora fixa o prohibida.
  - Les desades des d'Ocupació (guàrdies) i les substitucions les conserven.
  - S'exporten a `docents[].no_preferents`.
  - Hi ha una regla tova nova, `no_preferent`: toves `evitar_no_preferents` (activa per defecte) i pes `no_preferent` (per defecte 3).
  - Editor: les caselles no preferents del docent surten ratllades (`.gs-he__np`). Moure-hi una sessió dona un avís.
- **Generador d'horaris** (`generador-horaris-pas104.patch`):
  - `Docent.no_preferents`;
  - al motor, penalització pes × ocupació a cada casella no preferent (`detall` «no_preferent»), i les caselles no preferents s'afegeixen a `docents[]` del resultat;
  - el validador mostra una línia d'info i avisos (posició no vàlida, casella també fixa o prohibida, ocupació més gran que les franges preferents).
- **Proves**: `t104.mjs` (19), `e2e104.mjs` (9) i tests del generador (69).
- `t95` falla en 2 comprovacions de la cua de correus dels informes setmanals. Ja passava abans del PAS 104: depèn del dia de la setmana en què s'executa.

## PAS 105

- **Treball de recerca · alumnat de baixa**: `alumnesTr_` ja exclou l'alumnat de 1r BAT amb estat «baixa» al mòdul Batxillerat (també el de 2n afegit a mà). La prova t105 ho comprova (desapareix de quotes, assignació, departaments i consulta; si es reactiva, torna). Si algú no surt de la llista, és que a Batxillerat encara no és de baixa.
- **Alumnat i assignació amb un sol desplaçament vertical**: la taula ja no en té de propi (`.gs-tr__scroll` només horitzontal). Les seccions són `<details data-trsec>` plegables (dades, assignacio, excepcions, associacio), amb un resum al títol; l'estat es recorda a `S.tr.obert` (esdeveniment `toggle` capturat). Per defecte: dades obert fins que s'han importat preferències i notes; excepcions tancat si no n'hi ha.
- ~~**Vista prèvia «Mira-ho com»**~~ (eliminada al PAS 106: ara és «Entra com a»): `treball_recerca_dades` amb `com_a` = id del docent torna exactament el que rebria aquell docent (gestor = false, jo = id), amb `obert: false` (només lectura) i `vista: {id, nom, cap}`. Error `tr_vista_invalida` si no és professorat actiu del TR; un no gestor que l'envia rep la seva pròpia vista.
- Proves: `t105.mjs` (11), `e2e105.mjs` (6); `e2e103` obre la secció Excepcions abans de fer-la servir.

## PAS 106

- **«Entra com a» (només administradors globals)**: botó al costat de «Surt» (`#gsComA`, icona persona + llapis) → modal amb el professorat (cerca) → GESTIO es recarrega amb el rol del docent. «Torna al meu perfil» (`#gsComATorna`, icona de fletxes, taronja) i franja groga `#gsComABanner`.
  - Client: `sessionStorage.gsComA = {id, nom}` (per pestanya); `api()` hi afegeix `com_a` a totes les crides (també l'iframe de Rebuts, `app-gestio.js?v=106`).
  - Servidor (`doPost`): amb `com_a`, comprova que el correu real és administrador global (`com_a_sense_permis`), que el docent és PRO-, no és de baixa i té correu (`com_a_invalid`) i que l'acció és de lectura (`esLecturaComA_`: inici, dades, *_dades, *_informe, *_analisi, departaments, historial_fila, amonestacio_form, horaris_exporta i rebuts GET; mai *_desa, *_importa, *_publica, *_esborra, *_accio ni horari_declaracio_dades → `com_a_nomes_lectura`). Llavors `ctx = context_(correu del docent)` i `ctx.comA`.
  - `inici` torna `com_a` i `pot_entrar_com_a`. Acció nova `com_a_llista` (afegida a l'allowlist de Netlify).
  - Substitueix la vista prèvia «Mira-ho com» del PAS 105 (eliminada del Treball de recerca).
- Proves: `t106.mjs` (26), `e2e106.mjs` (9); `t105` i `e2e105` sense la part de la vista prèvia.

## PAS 107

- **«Entra com a» amb tots els permisos del docent** (abans, només lectura).
  - **Servidor**: amb `com_a`, les lectures (`esLecturaComA_`) passen directament. Qualsevol altra acció exigeix `com_a_confirmat: true`; si no, `com_a_cal_confirmar`. Això val també per a `rebuts` POST. `ctx` és el del docent, de manera que valen els seus permisos (i no els de l'administrador).
  - **Historial**: el global per petició `COM_A_ = {real, docent}` (es reinicia a cada `doPost`) fa que `historial_` escrigui «admin@… (com a docent@…)». El registre de Rebuts també ho fa (`rebutsGestio_`: `usuari`).
  - **Client**: `api()` mostra l'avís «Desar en nom d'un altre docent» (`avisComA`) abans de cada escriptura, que es reconeix perquè no compleix `LECTURA_COM_A`. Si es confirma, hi afegeix `com_a_confirmat`; si es cancel·la, `com_a_cancel`, sense enviar res. L'iframe de Rebuts fa el mateix amb el seu `confirma` (`app-gestio.js?v=107`).
- **Proves**: `t106.mjs` (28, amb la part del PAS 107) i `e2e106.mjs` (11: avís, cancel·lar i confirmar).

## PAS 108

- **Pàgines web dels departaments/àmbits**: s'ha tret la franja de xifres (docents, matèries, nivells i projectes) de `pagina()` a `departament-pagina.js`. Aquest codi el fan servir tant la pàgina publicada com la vista prèvia de GESTIO. La pàgina publicada es torna a generar al següent build de Netlify.
- **Calendari, vistes Llista i Dia** (i la llista del Trimestre): cada esdeveniment es mostra com un xip amb els mateixos colors que a Setmana i Mes. El fons és el color del nivell (`gs-cal__c--…`, a través de `colorEv`) i la vora és la de la categoria (`gs-cal__ev--General/Intern`).
- **Proves**: `e2e108.mjs` (4). Comprova que Llista, Dia i Setmana tenen els mateixos colors calculats.

## PAS 111

- **Catàleg únic de subgrups (fase 1 de 3)**: els subgrups passen de `config › horaris_subgrups` al full nou **`subgrups`** de gestio_db, que comparteixen tots els mòduls.
  - **Columnes**: `id_subgrup` (S1, S2… com abans, de manera que les parts de les sessions i els blocs no canvien), `nivell`, `nom`, `clau_clickedu`, `tipus`, `grups_classe` (A|B), `itineraris` (S3|S4), `data` i `desat_per`.
  - **`subgrupsHoraris_`**: llegeix el full (`subgrupsCatalegFull_`). Si encara és buit, llegeix la configuració antiga (`font_subgrups`: full/config/buit).
  - **`horarisSubgrupsDesa_`**: reescriu el full sencer (`escriuSubgrups_`) i desa a la configuració només `classes`, `blocs` i `dies_diferents`.
  - **Migració**: es fa sola amb el primer «Desa» del planificador, o amb la funció `migraSubgrups` des de l'editor d'Apps Script (`configuraSubgrups_`). Si el full ja té el catàleg, no fa res.
- **Fases següents** (no fetes):
  - 2) Currículum: columna «Grups-classe/Subgrup», amb «Genera els grups» i «La fa» automàtics;
  - 3) pertinença de l'alumnat als subgrups — descartada al PAS 113.
- **Proves**: `t111.mjs` (14). `e2e102` i `e2e93` (planificador: subgrups i blocs) continuen correctes.

## PAS 112

- **Catàleg únic de subgrups (fase 2 de 3) · Currículum**: la columna `grups_classe` de les matèries es diu **«Grups-classe/Subgrup»** (títol al client; el camp és el mateix).
  - Cada element separat per comes pot ser el **nom d'un subgrup** del nivell (`sgPerNom_`, sense majúscules ni accents). Es pot barrejar amb lletres («OPT-AB, C»), però no amb X (`grup_x`). Nom desconegut → `grup_classe_desconegut`.
  - **`grupsMateria_`**: un element-subgrup dona `{lletres: grups del subgrup, nom: nom del subgrup, subgrup: S…, nom_subgrup}`. Els noms repetits s'enumeren com abans. `textGrups_` (tisores) torna a escriure el nom del subgrup.
  - **`subgrupsNivell_`**: el catàleg per nivell, llegit un cop per petició (`SGN_`; es buida a `doPost` i a `escriuSubgrups_`). El client el rep a `subgrups_nivell` (Currículum › dades).
  - **Genera els grups**: el grup es diu com el subgrup. **«La fa»** (`sessionsHoraris_`): per defecte és el subgrup; si les parts desades tenen una sola part sense grup, també. Les sessions porten `subgrup_curriculum` i el planificador avisa (**⚠ Currículum: …**) si «La fa» és una altra cosa.
  - **Exportació per al motor**: sense canvis de format (grups_classe = els del subgrup; part amb `grup_tipus: 'subgrup'`). El generador d'horaris no canvia.
- **Planificador › Subgrups**: si es canvia el **nom** d'un subgrup que fa servir el Currículum, es canvia també a les matèries i al nom dels grups de les assignacions (`renomenaSubgrupsCurriculum_`). **Esborrar-lo o canviar-lo de nivell** és un error mentre el Currículum el faci servir (`usosSubgrupsCurriculum_`).
- **Migració** (`curriculum_subgrups_migra`, botó **Subgrups del planificador** a Currículum › Grups i distribució; primer `prova`): cada grup que el planificador fa sencer amb un subgrup (una sola part i el mateix subgrup a totes les assignacions del grup, sense suport, codocència secundària ni acompanyament) i amb els mateixos grups-classe passa a dir el subgrup. Les assignacions conserven id, número de grup i professor/a i prenen el nom del subgrup. Si els grups-classe no coincideixen, només avisa. És idempotent. Acció nova a l'allowlist de Netlify.
- **Fase 3** (pertinença de l'alumnat i solapaments): descartada al PAS 113 (l'alumnat es posa a Clickedu).
- **Proves**: `t112.mjs` (27) i `e2e112.mjs` (7). `t111`, `t92`, `t9`, `e2e102`, `e2e104`, `e2e70b` i `e2e93` continuen correctes.

## PAS 113

- **Flux** (Currículum → Planificador → Generador → Editor): el Currículum defineix *qui* i *què* (grups-classe, subgrups, matèries, qui fa cada grup); el planificador, *quan i on* (sessions, aules, blocs simultanis, «en dies diferents»).
- **Currículum › Subgrups** (pestanya nova): el nom i la clau de Clickedu dels grups-classe i el catàleg de subgrups, amb la importació de Clickedu/Peñalara. Reaprofita l'editor del planificador (`htmlSubgrups`, `lligaHoraris`) en mode `S.horMode = 'cur'` (`obreSubgrupsCur`, `pintaSubgrupsCur`, `desaSubgrupsCur`; `reobreHoraris` torna a carregar si `S.hor._cur`).
  - Accions noves (allowlist de Netlify): `curriculum_subgrups_dades` (permís de consulta al Currículum) i `curriculum_subgrups_desa` (edició). La validació del catàleg és `validaCatalegSubgrups_`, la mateixa d'abans.
  - Protecció i canvis de nom del PAS 112, ara aquí. Esborrar un subgrup que feia una sessió del planificador: la part es queda sense grup (`netejaPartsSubgrups_`) i es retorna `sessions_sense_grup`.
- **Planificador**: sense la pestanya Subgrups. `horaris_subgrups_desa` només desa blocs i «en dies diferents» (els subgrups i les claus que hi arribin no es desen; si el catàleg encara és a la configuració, primer migra).
- **Alumnat**: GESTIO no assigna alumnes a matèries ni a subgrups; es fa a mà a Clickedu (la importació de l'horari no ho recull). Alumnat ESO/Batxillerat queden deslligats del Currículum i del planificador. La **fase 3** del catàleg (pertinença de l'alumnat i solapaments) **es descarta**.
- **Proves**: `t113.mjs` (11) i `e2e113.mjs` (8). `t111` i `t112` passen a desar el catàleg amb `curriculum_subgrups_desa`. `e2e112`, `e2e102`, `e2e104`, `e2e70b` i `e2e93` continuen correctes.

## PAS 114

- **Currículum › Subgrups**: ordre alfabètic per nom (abans, per tipus i nom). Capçaleres **Nom a Clickedu** i **Clau** clicables (`S.sgOrd = {k, dir}`; sense clau, al final). **+ subgrup** afegeix a baix de tot amb el focus al nom (`_nou`); en posar-li el nom (canvi del camp), es treu `_nou` i va al seu lloc. El servidor ignora `_nou`.
- **Grups i distribució**: la cel·la **Grups-classe/Subgrup** ja no s'edita com a text: el **doble clic** obre `triaGrupsClasse` (llistes de transferència com les de Membres d'un equip, `gs-transfer`). Esquerra: grups-classe, subgrups i X del nivell; dreta: elements en ordre (= número de grup). Afegeix/Treu (també doble clic), Uneix (+), Separa, ↑ ↓; X no es barreja amb res. En acceptar, `row.update` + `celEditada` (es desa amb Desa). Un element desconegut que ja hi fos es manté (en vermell) fins que es treu.
- **Code.gs**: sense canvis (continua el del PAS 113).
- **Proves**: `e2e114.mjs` (15). `e2e113`, `e2e112`, `e2e102` i `e2e104` continuen correctes.

## PAS 115

- **Currículum**: el botó **Grups-classe** passa a la fila de pestanyes (Matèries · Grups i distribució · Assignacions · Subgrups · Grups-classe; obre la mateixa finestra). Des de Currículum › Subgrups, en desar les lletres, la vista de subgrups es torna a llegir.
- **Franja 1 de 1r BAT (4 h o 2 h + 2 h)**: sense canvis de codi. Al Currículum, Dibuix tècnic 4 h i les de 2 h, cadascuna amb el seu subgrup; al planificador, Dibuix tècnic en dues parts de 2 h (✂, mateix subgrup i docent) i dos blocs: «Franja 1 · A» (DT part 1 + línia A) i «Franja 1 · B» (DT part 2 + línia B). Comprovat amb `t115b.mjs`, el validador (4 h per grup-classe) i el motor. Ajuda: tema nou `hor-franges`.
- **Documents del planificador** (`Planificador · 1…7`): 3, 4, 5 i 6 actualitzats (Currículum › Subgrups, Grups-classe/Subgrup amb doble clic; al 6, apartat nou 5.1 de franges). 1, 2 i 7 continuen bé. Les còpies en línia (Codocència d'un subgrup, trossejada, Hores B) també.
- **Sancions**:
  - `TIPUS_SANCIO_.greu` = «Falta greu». Tres botons al mòdul (mòbil, acumulació, greu); el tipus el diu el botó.
  - Les d'acumulació de retards només es creen des del Control d'entrada (`req.modul === 'control_entrada'`); des de Sancions només s'editen.
  - Mòbil (i greu) poden portar amonestacions (opcionals); l'acumulació, almenys una. Amonestacions veu totes les que no són de retards.
  - Descripció opcional. `data` = data de la sanció; `creat` = registre automàtic (columna «Registre»).
  - Columnes noves al full `sancions`: `mesura` (`tarda` | `expulsio` | `tarda_expulsio`), `mesura_descripcio`, `signada` (`sí`/`no`, per defecte no). Si la petició no les porta (Anul·la/Recupera), es conserven.
  - Client: `campsSancioExtra`/`llegeixSancioExtra` als tres formularis (Sancions, Control d'entrada, Amonestacions); icones `iconesSancio` (✎ Edita, ⊘ Anul·la, ↺ Recupera, 🗑 Esborra); filtre «Signada»; CSV i PDF amb mesura i signada.
- **Proves**: `t115.mjs` (14), `t115b.mjs` (6), `e2e115.mjs` (13). `t4` i `e2e76c` adaptats (retards amb `modul: control_entrada`; botó de mòbil). `e2e112`–`e2e114` continuen correctes.

## PAS 116

- **Pregunta · tipus dels blocs simultanis**: només fa dues coses: etiqueta i, amb `diversitat` o `hores_b`, activa `cobertura_` (cada grup-classe del bloc ha de tenir una sessió només seva). `optativa` i `altres` no comproven res i el motor no fa servir el tipus. Franges de batxillerat: `optativa`. Ajuda: `hor-sessions` i `hor-franges`.
- **Sancions centralitzades**: `sancio_desa` i `sancio_esborra` només s'accepten amb `modul: 'sancions'` (si no, `sancions_al_modul`). Ja no hi ha la restricció del PAS 115 (retards només des del Control d'entrada). `sancions_dades` porta el `nivell` de les entrades i les amonestacions. No es toca cap dada: mateix full i mateixes columnes.
- **Mòdul Sancions** (client reescrit; graelles Tabulator amb `filtreMultiple` a cada columna, com Alumnat ESO; sense els tres desplegables; un sol desplaçament vertical):
  - Pestanyes `S.sanTab`: **Gestió**, **Control d'entrada**, **Amonestacions lleus**, **Informe**.
  - Gestió: columna **Signada** entre Estat i Data sanció (Sí verd / No vermell); doble clic → `finestraSanc` segons el tipus; icones → `accioSancio`.
  - Control d'entrada / Amonestacions lleus: llistes de consulta; doble clic → `finestraSanc('ent'|'am', alumne)`: «Entrades i sancions» o «Amonestacions lleus i sancions» (sancions de l'alumne/a amb icones, formulari i caselles dels registres).
  - **+ Nova sanció** (alumne/a + tipus) i **+ Falta greu** (alumne/a → finestra d'amonestacions amb el tipus Falta greu).
  - **Informe** (`dadesInformeSan`, `pintaInformeSan`, `pdfInformeSan`): període (curs actual / tots / data a data), resum (KPI), per tipus i estat, mesures, per nivell, per mes, per grup-classe, alumnat amb 2 o més, pendents de signar, en tràmit des de fa més de 15 dies; PDF amb el logo.
- **Control d'entrada**: fora el botó «Sancions (N)» i la gestió (`llistaSancions`); el doble clic és de consulta. **Amonestacions**: la finestra de l'alumne/a mostra les sancions sense formulari. Tots dos diuen que es gestionen a Sancions.
- **Permisos**: els administradors de Control d'entrada o d'Amonestacions que hagin de sancionar necessiten accés al mòdul Sancions.
- **Proves**: `e2e116.mjs` (18). `t4`, `t115` (`modul: 'sancions'`), `e2e76c`, `e2e77` i `e2e115` adaptats (la part de sancions antiga la cobreix e2e116). `t115b` i `e2e114` continuen correctes.

## PAS 117

- **Selector de curs** (Sancions, a sota del títol): `S.sanCurs` (per defecte `cursDeData(avui)`; `tots` = tots els cursos). `cursDeData(iso)` (1 de setembre – 31 d'agost), `dinsCursSan`, `cursosSan()` (cursos que surten a les dades + l'actual), `textCursSan()`. Filtra les tres graelles, els recomptes de les pestanyes, l'informe i els PDF. Les finestres d'un alumne/a mostren sempre tots els seus registres (si no, en desar una sanció d'un altre curs es perdrien les marques).
- **Avisos** (pestanyes Control d'entrada i Amonestacions lleus): les mateixes funcions del Control d'entrada i de les Amonestacions (`pintaRetards`, `alumnesAmbRetards`, `llistaRetards`, `pintaAvisAmon`, `alumnesAmbAmon`, `llistaAvisAmon`). Al mòdul Sancions (`aSancions()`) llegeixen `S.san.entrades` / `S.san.amonestacions`; `S.d` porta `retards`, `avis_amon` i `sancions`. Etiquetes de l'alumne/a extretes a `etiquetaRetards(d)` i `etiquetaAmon(d)` (les fan servir els tres mòduls). L'avís es compta fins avui (no depèn del curs triat).
- **Code.gs** · `sancions_dades` porta `retards` (`retardsCfg_` + `pot_canviar` = admin del Control d'entrada), `avis_amon` (`avisAmonCfg_` sense la carpeta + `pot_canviar` = admin d'Amonestacions) i, a les amonestacions, `fets`, `pdf`, `curs` i `redactat_el`. Els criteris es desen amb `retards_desa` i `amonestacions_config` (permisos d'aquells mòduls).
- **Estat Res**: a les graelles de Control d'entrada i Amonestacions lleus, només la boleta blanca (el filtre continua dient «blanc · res»).
- **«Amonestacions lleus i sancions»** en dues parts (`finestraSanc(kind, alu, sid, tipusIni, idReg)`): esquerra = sancions i formulari; dreta = llista de les amonestacions de l'alumne/a (`data-fsdet`), detall `#gsFsDet` amb ‹ › (`data-fsnav`), fets i PDF (pestanya nova). Els botons es tornen a crear a cada canvi (cap escoltador acumulat a `#gsModalText`). També s'obre així des de Gestió i + Falta greu.
- **Fora «+ Nova sanció»**: queda **+ Falta greu**.
- **Informe**: període = curs triat (o data a data dins del curs); s'ha tret `iniciCurs`.
- **Proves**: `e2e117.mjs` (18). `e2e116` (18), `e2e76c`, `e2e77`, `e2e87`, `t4`, `t4b`, `t101`, `t115` continuen correctes.
- **Propostes (no fetes)**: vegeu el document de disseny (PAS 117 · Propostes).

## PAS 117b

- **Pregunta · parelles lliures a 1r BAT B i C**: no calen blocs fixos sinó **itineraris** (PAS 76). B: `1Bat-B-Cie` i `1Bat-B-Hum` de tipus Itinerari i, a la columna Itineraris, de quin surt l'alumnat dels subgrups compartits (Llatí, Grec, HMC-G2, optatives socials → Hum; Programació, Ampliació de Física → Cie). C: `1MsEc_G1` i `1MsEc_G2` de tipus Itinerari (Mat. CCSS i Economia entrellaçades lliurement) i HMC G1 + G2 en un bloc (una altra partició de l'alumnat). Provat amb una còpia de les dades reals (fora del repositori): tots els recursos a 30 h i horari òptim de 1r BAT (penalització 0) amb parelles variables. Ajuda: `hor-itineraris`.
- **Planificador › Ocupació per nivell** (nova pestanya, consulta, ESO i batxillerat): `ocupacioNivells(D)` porta a JS l'apartat 4 de `horaris/valida.py` (itineraris, `recursos`, codocència/suport, blocs una sola vegada amb les hores de la primera part). Dades: `horaris_exporta` (desades; permís d'edició), a `S.horOcu` (es buida en canviar de pestanya, en desar i amb «⟳ Torna a calcular»). `htmlOcupacioNivell()`: botons de nivell (⚠ si algun recurs no quadra), una columna per grup-classe o itinerari amb total/franges (✓, +N, −N), barra apilada i llista; colors grup / bloc / itinerari / subgrup sense bloc. CSS `.gs-ocn*`. Sense canvis al Code.gs.
- **Proves**: `e2e117b.mjs` (6): els totals de la vista són iguals que els del validador per a tots els grups. També comparat amb les dades reals (22 i 24 recursos, iguals). `e2e102`, `e2e113`, `e2e114` continuen correctes.

## PAS 119

Redisseny Currículum2 / Desiderata2 / Planificador2: decisions acordades (resposta a la valoració del pas 118, a `claude/valoracio-2026-12-06-pas-118.md`) i primer pas, la infraestructura (118a).

- **Decisions**: EC0 (matèria, nivell, tipus, hores A/B, especialitat pròpia, codocència) → EC1 (+ especialitat assignada) → EC2 (+ agrupament, «Genera grups») → EC3 (+ professor) → EC4 (+ espai, Planificador2). Tipus de matèria: ESO Comuna/Diversitat/Optativa; BAT Comuna/Modalitat/Optativa (fora «Comuna-HoresB»). Hores B: una entitat per les hores A i una per grup B (p. ex. Tecnologia 1r ESO A = A 1 h + A_G1 1 h + A_G2 1 h; a la Desiderata2 un sol bloc, cada part pot tenir docent diferent). Desiderata2: el cap assigna professorat a tantes entitats com té la seva especialitat, **sense** grup concret; el grup concret el decideix l'administració (fase 5). Fases amb estat, comprovació i informe d'impacte en reobrir. Sense «porta del darrere». Cap mòdul assigna matèries a l'alumnat.
- **Categoria «Ocult»** (Code.gs): `MODULS_OCULTS_` = curriculum2, desiderata2, horaris2 (no són a la pestanya «moduls» ni a la matriu de permisos). `esDesenvolupador_(email)` llegeix la **propietat de l'script `GESTIO_DESENVOLUPADOR`** (correus separats per comes; no és al codi ni a config). `context_`: `ctx.dev`; `nivell()` d'un mòdul ocult = admin només per al desenvolupador (ni admins globals ni «*»). Amb «Entra com a», `ctx.dev = false` i els ocults no surten. `inici_` els afegeix amb `grup: 'Ocult'` i `ocult: true`.
- **Còpia de la base de dades**: `copiaDbDesenvolupament()` (l'executa el desenvolupador; un sol cop) crea `gestio_dev_db (còpia de desenvolupament)` a la mateixa carpeta, hi copia `FULLS_DEV_` (curriculum, curriculum_grups, desiderata, departaments, subgrups, horaris_sessions, horaris_professorat) i les claus de config `CLAUS_CONFIG_DEV_` (curs, horaris_*, curriculum*, desiderata*, carrecs*) + `copiat_el`, i desa l'id a `GESTIO_DB_DEV`. No copia professorat, PAS ni alumnat (es llegiran del nucli). `refrescaDbDesenvolupament()` la torna a omplir amb les dades reals. `ssModuls2_()`: la base dels mòduls 2 segons `GESTIO_MODULS2_DB` (`copia`, per defecte, o `real`).
- **Acció `dev_estat`** (també a l'ACCIONS de Netlify): només el desenvolupador i només per a un mòdul ocult; origen, nom, URL, data de la còpia i files de cada full.
- **Client**: `ORDRE_GRUPS` + «Ocult» (al final). `carregaDev(m)`: portada dels mòduls 2 (banda «Ocult», estat de la base, escala EC0–EC4, 6 fases amb les del mòdul destacades, decisions). Sense botó de manual. CSS `.gs-dev*`.
- **Proves**: `t119.mjs` (20) i `e2e119.mjs` (7). `t106`, `t101`, `t4` continuen correctes.
- **Què ha de fer el desenvolupador**: Apps Script › Configuració del projecte › Propietats de l'script › `GESTIO_DESENVOLUPADOR` = el seu correu; executar `copiaDbDesenvolupament()`; desplegar.

## PAS 120

Currículum 2 · fase 1 (pas 118b del pla): matèries (EC0), codocència amb ✂ i agrupaments, tot a la base dels mòduls 2 (`ssModuls2_`, la còpia per defecte). Només el desenvolupador.

- **Fulls nous a la base dels mòduls 2**: `c2_materies` (id, nivell, materia, tipus, hores_a, hores_b, especialitat_propia, codocencia, codo_de, origen, observacions, ordre…) i `c2_agrupaments` (id, nivell, tipus = grup_classe o un de `TIPUS_SUBGRUP`, nom, clau_clickedu, grups_classe = lletres, itineraris…). Estat de les fases a config › `c2_fases`. L'historial es continua escrivint al nucli.
- **Accions** (també a l'ACCIONS de Netlify): `c2_dades`, `c2_importa` (una sola vegada, amb els fulls buits: matèries del `curriculum` de la còpia, tipus «Comuna» o «Optativa» si el nom comença per «Optativa», codocència si «Docents a l'aula» ≥ 2; grups-classe de `curriculum_grups_classe` amb la clau de `horaris_subgrups.classes`; subgrups del full `subgrups`), `c2_materies_desa`, `c2_agrupaments_desa` (llista sencera; ids nous M/G/S), `c2_fase` (tanca amb comprovació completa o reobre). Amb la fase 1 tancada no es desa res.
- **Comprovacions** (`c2ValidaMat_`, `c2ValidaAgr_`): nivell; tipus segons el nivell (ESO Comuna/Diversitat/Optativa, BAT Comuna/Modalitat/Optativa); en tancar, hores A o B i especialitat pròpia; codocència: com a màxim una divisió, del mateix nivell, l'original amb codocència; repetides; grups-classe (lletra), subgrups amb grups-classe del nivell, itinerari d'un sol grup-classe i almenys dos per grup, claus de Clickedu úniques.
- **Client** (`carregaC2`, `pintaC2`, `pintaMatC2`, `pintaAgrC2`, `editaMatC2`, `editaAgrC2`, `lligaC2`): passos de fase, pestanyes Matèries · EC0 / Agrupaments / Esquema (`htmlEsquemaDev`), tauler de 7 columnes a tota l'amplada (cada columna amb el seu desplaçament), filtres (cerca, tipus, especialitat, codocència), targetes de color per tipus, ✂ (segona part sagnada, ⨯ per unir), arrossegar entre nivells, carrils d'agrupaments amb grups-classe i subgrups. «Desa» / «Desfés» amb l'avís de canvis. CSS `.gs-c2*`.
- **Proves**: `t120.mjs` (24) i `e2e120.mjs` (14). `t119` i `e2e119` continuen correctes.
- **Pendent sense número al Doc**: Sancions (Mesura «Altres» i les 4 propostes) i l'actualització de documents.

## PAS 121

Currículum 2 · fase 1: ajustos de la pantalla. Sense canvis al Code.gs.

- **Fora l'arrossegar entre nivells** (una EC0 no canvia de nivell arrossegant-la). Per canviar-la de nivell, cal editar-la.
- **Paperera** (`#gsC2Paperera`, fixa a baix a la dreta, només a Matèries i amb la fase oberta): deixar-hi una targeta l'esborra (amb la seva part de codocència); deixar-hi una part de codocència = unir. Es pot recuperar amb «Desfés» fins que es desa. Mentre s'arrossega, `body.gs-c2-arrossega` la ressalta.
- **Nivells visibles** (`barraNivellsC2`, `S.c2.f.nivs`; cap marcat = «Tots»): xips amb casella a Matèries i a Agrupaments (comparteixen la tria).
- **A→Z per nom** (`S.c2.f.ordre`, per defecte desmarcat = l'ordre de la base).
- **Disposició**: el tauler fa servir `repeat(auto-fill, minmax(230px, 1fr))` (les columnes passen a la fila següent, sense desplaçament horitzontal) i cada columna té el seu desplaçament vertical; els carrils d'agrupaments posen la capçalera, els grups-classe i els subgrups un sota l'altre.
- **Proves**: `e2e121.mjs` (16): sense desbordament a 1280 i 900 px, cap targeta retallada, paperera, nivells i ordre. `e2e120` adaptada (13), `t120` continua correcta.

## PAS 122

Currículum 2: nova fase **Codocències** i pantalla més compacta.

- **Decisió de disseny**: la codocència (i la cotutoria) es crea a la **fase 4 Codocències**, després de «Genera grups» (fase 3), perquè és d'un agrupament concret (p. ex. només 1r ESO A, o 1 h de 3). Nous nivells: EC0 matèria · EC1 + especialitat assignada · EC2 + agrupament · **EC3 + codocència** · EC4 + professor (abans EC3) · EC5 + espai (abans EC4, Planificador 2). Fases: 1 Matèries i agrupaments · 2 Càrrecs · 3 Especialitats i grups · 4 Codocències · 5 Professorat (Desiderata 2) · 6 Grups concrets · 7 Espais (Planificador 2). A la fase 1 la codocència només és «prevista» (casella de l'EC0, per proposar-la a la fase 4); fora el ✂ de la fase 1.
- **Code.gs**: `C2_FASES_` = 1–6; `c2Llegeix_` no llegeix les files amb `codo_de` (les segones parts fetes amb el PAS 120) i `c2_materies_desa` no les desa (desapareixen en desar).
- **Client**: `FASES_DEV`/`EC_DEV`/`NOM_FASES_C2` amb la fase nova; `svgEsquemaDev()` = l'esquema del xat (fases → EC, Desiderata 2 → EC4) a dalt de la pestanya Esquema, amb la fase 4 ressaltada; decisió nova a la llista.
- **Pantalla (una fila menys)**: «◈ Esquema» és un botó verd a la dreta, sota «Tanca la fase 1» (a l'esquema, «← Torna»); Matèries · EC0 / Agrupaments van a la mateixa fila que els nivells; «Només codocència» i «A→Z per nom» són xips com els dels nivells, l'un al costat de l'altre, a la fila de cerca; fora la línia de llegenda (els xips de tipus ja tenen el color; a Agrupaments, xips de llegenda a la barra).
- **Targetes tallades**: `ajustaAlcadaC2()` fa que cada columna de la primera fila acabi just a baix de la finestra (amb lloc per a «+ Matèria»), també en canviar la mida de la finestra.
- **Proves**: `e2e121` (19), `e2e120` (14), `e2e119` (7), `t120` (24), `t119` (20).

## PAS 123

Currículum 2: fase 1 sense codocència i amb la clau de Clickedu; fase 2 Càrrecs.

- **Fase 1 sense codocència** (cada concepte a la seva fase): fora `codocencia` i `codo_de` de `CAP_C2_MAT_`, de la importació, de les comprovacions, de la targeta, de la finestra i dels filtres («Només codocència»). La codocència serà de la fase 4. `c2Escriu_` reescriu la capçalera (els fulls d'una versió anterior perden les columnes velles en desar).
- **Clau de Clickedu de la matèria** (`clau_clickedu`; única dins del nivell). Surt a la targeta (xip) i es pot cercar.
- **Finestra de matèria compacta** (`.gs-modal--c2`, graella de 8 columnes): Nivell | Matèria / Tipus | Hores A | Hores B | Clau / Especialitat pròpia / Observacions.
- **Paperera a Agrupaments** (grups-classe i subgrups; esborrar un grup-classe el treu dels subgrups i esborrar un itinerari el treu dels subgrups que l'usaven: `esborraAgrC2`). Paperera comuna `htmlPapereraC2` + `lligaDragC2` (matèries, agrupaments, càrrecs).
- **Esquema**: primer la informació (EC, fases, decisions) i, a sota, l'esquema visual del xat (no la substitueix).
- **Fase 2 Càrrecs** (pas 118c del pla): full `c2_carrecs` (id, tipus = directiu/coordinacio/cap_departament/tutoria/altres, nom, ambit, id_professor, reduccio, observacions). Accions `c2_carrecs_desa` i `c2_carrecs_importa` (dels càrrecs actuals del professorat del nucli, amb el docent; tipus deduït; tutories només si el grup-classe hi és). `c2_dades` porta `carrecs`, `professorat` (nucli, només lectura), `departaments`, `cataleg_carrecs`, `tipus_carrec`. Comprovació (`c2ValidaCar_`): nom, tipus, docent actiu, reducció 0–20 h, una tutoria per grup-classe (en tancar, totes). Fases: es desa la 2 amb la 1 tancada i la 2 oberta; no es pot reobrir una fase amb la següent tancada (`c2_fase_posterior_tancada`).
- **Client fase 2**: les fases fetes (1 i 2) es trien a la capçalera (la 2 «Espera la fase 1»); «Tanca/Reobre la fase N» segons la triada (en tancar, es passa a la següent; en reobrir la 1, avís de l'impacte a la fase 2). Tauler de 5 columnes per tipus (tutories per nivell i lletra), indicadors (càrrecs, sense docent, hores de reducció, grups sense tutoria), cerca per càrrec o docent, «Importa els càrrecs actuals», «Genera les tutories», «Genera els caps», finestra de càrrec (tipus, nom amb el catàleg, àmbit, reducció, docent, observacions), paperera.
- **Proves**: `t123.mjs` (21) i `e2e123.mjs` (13); `t120` (25), `e2e120` (15), `e2e121` (20), `t119`, `e2e119` i `e2e116` continuen correctes.

## PAS 124

Desplaçament vertical a totes les vistes sense graella i finestra d'agrupament compacta. Sense canvis al Code.gs.

- **Causa**: dins d'un mòdul la pàgina no fa scroll (`body.gs-en-modul { overflow: hidden }`, des del PAS 28); les graelles (Tabulator) en tenen de pròpia, però les vistes fetes a mà (Currículum 2, portades dels mòduls ocults…) quedaven tallades a sota.
- **Regla general** (`ajustaAlcada`): si `#gsTaula` no té graella, rep `max-height` = l'alçada disponible i `overflow-y: auto`. Un `MutationObserver` torna a ajustar-ho cada vegada que en canvia el contingut. Així ja no cal recordar-ho a cada vista nova (punt 3 del pas).
- **Finestra d'agrupament** (`editaAgrC2`): la mateixa graella compacta que la de matèries (`.gs-c2__fm` dins `.gs-modal--c2`); grups-classe i itineraris amb xips. Les finestres `.gs-modal--c2` tenen desplaçament propi si no hi caben.
- **Fase 2 en espera**: avís clar («La fase 2 espera que es tanqui la fase 1…») i botó «Ves a la fase 1» (`.gs-c2__espera`).
- **Proves**: `e2e124.mjs` (9): scroll i accés a l'últim element a Agrupaments, Esquema, Matèries amb poca alçada i la portada d'un mòdul ocult; finestra dins la pantalla. `e2e120` adaptada (15) i la resta (e2e102, e2e113, e2e114, e2e116, e2e117, e2e117b, e2e119, e2e121, e2e123) continuen correctes.

## PAS 124b

- **«Sense especialitat»** (`C2_SENSE_ESP_`, client `ESP_CAP_C2`) és una especialitat pròpia vàlida de l'EC0 (p. ex. la Tutoria, que la pot fer qualsevol docent). Opció a la finestra i al filtre; a la targeta surt en gris (no com a error). La importació la posa a les matèries que comencen per «Tutoria» i `c2Llegeix_` la posa a les tutories que ja s'havien importat sense especialitat (es desa en desar). Tancar la fase 1 ja no ho marca com a error; una matèria sense res triat sí.
- **Proves**: `t124b.mjs` (5); `t120`, `t123`, `e2e120`, `e2e123` continuen correctes.

## PAS 125

Currículum 2 · fase 2 «Càrrecs i Ocupació» (abans «Càrrecs») i tutories per nivell. **Code.gs canviat** (cal enganxar-lo i tornar a desplegar).

- **Pestanyes** «Càrrecs» i «Ocupació» dins la fase 2 (`barraF2C2`, `pintaF2C2`). Es tanquen junts amb «Tanca la fase 2».
- **Tutories per nivell**: una sola targeta per nivell amb grups-classe («Tutors/es de 1r ESO»), amb tants tutors com grups com a màxim. La finestra té xips per afegir i treure tutors; la reducció és per tutor/a. El grup concret de cada tutor es decideix a la fase 6. `c2_carrecs.id_professor` guarda els docents separats per `|`. Les tutories per grup desades abans (PAS 123) es fusionen automàticament en una per nivell (`c2Llegeix_`).
- **Ocupació** (tot el que feia el mòdul Ocupació, sobre la còpia): reducció de 55 anys, altres reduccions, guàrdies ordinàries/biblioteca/pati i les 13 reduccions de guàrdia (finestra). Calcula, per docent, **classe per repartir = lectives (18 × jornada) − reduccions** (càrrecs + 55 anys + altres) i les guàrdies respecte de l'objectiu, amb semàfor. Filtres (cerca, especialitat, «només els que no quadren»), resum per especialitat, Excel i PDF (amb logo). «Importa l'ocupació actual» copia del nucli (només lectura) els valors dels docents que encara no en tenen. Full nou `c2_ocupacio`; accions `c2_ocupacio_desa`, `c2_ocupacio_importa`.
- **Tancar la fase 2** comprova: tots els càrrecs amb docent, cada nivell amb tots els tutors, i que cap docent tingui més reducció lectiva que hores lectives.
- **Pantalles baixes**: si la capçalera del mòdul no deixa prou espai (< 280 px), la pàgina torna a fer scroll (`body.gs-scroll-pagina`) i res no queda tallat.
- **Proves**: `t125.mjs` (14), `e2e125.mjs` (19, inclou alçades 800/640/600/520); `t123` i `e2e123` adaptades a les tutories per nivell; `t119`, `t120`, `t124b`, `e2e117`, `e2e117b`, `e2e119`, `e2e120`, `e2e121`, `e2e124` continuen correctes.

## PAS 126

Càrrecs i ocupació fora del Currículum 2. **Code.gs canviat** (cal enganxar-lo i tornar a desplegar).

- **Mòdul «Càrrecs i Ocupació»** (abans «Ocupació»): ara és **ocult** (categoria Ocult, només el desenvolupador; `MODULS_OCULTS_`). Té dues pestanyes:
  - **Càrrecs**: la pantalla de càrrecs que hi havia a Currículum 2 (fase 2). Es desa a `c2_carrecs` (base dels mòduls 2) i ja no depèn de cap fase. S'han tret «Importa els càrrecs actuals», «Genera les tutories» i «Genera els caps»: les targetes es fan a mà. Les tutories es creen amb «+ Tutoria d'un nivell».
  - **Ocupació**: la graella del mòdul Ocupació de sempre. El càrrec ve de la pestanya Càrrecs (clic → hi porta). Les reduccions dels càrrecs hi surten automàticament: equip directiu → «Càrrec directiu»; coordinacions, caps i altres → «Coordinació»; tutoria de 1r/2n ESO → «Tutoria».
  - **Lectives amb alumnat**: surten del **Currículum 2**, no s'editen (hover que ho explica) i el servidor no les desa (`lectives_a_curriculum`). La fase 5 encara no existeix: de moment surten a 0 (`lectivesC2_`).
  - Fora «Carrega des del Currículum».
- **Tutories**: dues dades.
  - La de **nivell** (targeta de tutoria, Càrrecs i Ocupació).
  - La de **grup-classe** (full `c2_tutors_grup`: id_professor, nivell, grup), que es decidirà a Currículum 2 › Grups concrets.
  - Quan la segona existeix, Càrrecs i Ocupació i Professorat mostren «Tutor/a 1r ESO A».
- **Professorat**: el càrrec que es veu és el de Càrrecs i Ocupació (`carrecsC2PerDocent_`; el nucli no es toca). No es pot canviar, i el hover diu on es gestiona.
- **Currículum 2**:
  - Fases noves: 1 Matèries i agrupaments · 2 Especialitats · 3 Grups · 4 Codocències · 5 Professorat · 6 Grups concrets (+ 7 Espais al Planificador 2).
  - L'estat desat de les fases antigues es converteix sol (`c2Fases_`, marca `v: 126`).
  - S'ha tret la pestanya Ocupació del PAS 125 (full `c2_ocupacio`, accions `c2_ocupacio_*` i `c2_carrecs_importa`).
- **Esquema**:
  - Cada targeta de fase diu què **agafa** i què **genera**.
  - Un requadre explica on es gestionen els càrrecs i l'ocupació, i les dues tutories.
  - El dibuix inclou el mòdul Càrrecs i Ocupació.
- **Proves**: `t126.mjs` (22) i `e2e126.mjs` (19). S'han adaptat `t119`, `t89` i `e2e124`. `t123`, `t125`, `e2e123` i `e2e125` queden obsoletes. Continuen correctes: `t120`, `t124b`, `e2e117`, `e2e117b`, `e2e119`, `e2e120` i `e2e121`.

## PAS 126b

Currículum 2 · fase 2 **Especialitats** (agafa EC0 i genera EC1). **Code.gs canviat**.

- **EC1** = EC0 + especialitat assignada (qui la fa). Full `c2_ec1` (id_ec0, especialitat, observacions); una fila per EC0. Mentre una EC0 no té EC1 desada, l'assignada és la pròpia («noves»).
  - Si a la fase 1 s'afegeix una matèria, la seva EC1 surt sola amb la pròpia.
  - Si se n'esborra una, la seva EC1 desapareix.
- **Pantalla**: un tauler amb una columna per especialitat (+ «Sense especialitat»).
  - Cada columna mostra quantes EC1 té i les hores aproximades: (A + B) × grups-classe del nivell.
  - Les targetes canviades (assignada ≠ pròpia) es marquen en verd i diuen quina era la pròpia.
  - **Arrossegar** una targeta a una altra columna li canvia l'especialitat. El **clic** obre una finestra amb el desplegable, «Torna a la pròpia» i observacions.
  - Hi ha filtres de nivell, cerca, «Només les canviades» i «Especialitats buides».
- **Fases**:
  - Es desa amb la fase 1 tancada i la 2 oberta. Si la 1 és oberta, surt l'avís d'espera.
  - En tancar la 1, la pantalla passa a la 2.
  - Per tancar la 2 cal que cada EC1 tingui una especialitat vàlida. En tancar-la, les EC1 queden desades.
  - Amb la 2 tancada, la 1 no es pot reobrir.
- **Proves**: `t126b.mjs` (15) i `e2e126b.mjs` (12, inclou 640 i 560 px d'alçada). Continuen correctes: `t119`, `t120`, `t124b`, `t126`, `e2e119`, `e2e120`, `e2e121`, `e2e124` i `e2e126`.

## PAS 126c

Sancions i Amonestacions; documents. **Code.gs canviat**.

- **Mesura «Altres»** (`MESURES_SANCIO_`), també a l'informe i a l'error de validació.
- **Avís ⚠ N alumnes** (pestanyes Control d'entrada i Amonestacions lleus del mòdul Sancions): un botó **Obre** per alumne/a que obre la seva finestra amb els registres lliures ja marcats (`botonsAvisSan`).
- **PDF de comunicació a la família** (icona del document a la graella i a la finestra; `pdfComunicacioSancio`): conté
  - el logo;
  - l'alumne/a, el grup, la data, el tipus, la descripció i la mesura;
  - els registres: entrades amb data, hora i retards, o amonestacions amb data i fets;
  - les signatures de la família i de la direcció.

  No hi surt cap nom de professorat.
- **Informe**: «Comparació amb el curs anterior» (sancions, alumnes, cada tipus i cada mesura, amb la diferència i el %). Surt amb un curs concret i el període «Tot el curs», i també al PDF.
- **Comptador d'amonestacions noves** a la targeta, per al tutor/a i la coordinació de nivell (`inici › avisos.amonestacions`, `amonNoves_`):
  - Compta les amonestacions del seu grup-classe o nivell redactades per altres des de `preferencies › amon_vist`. Si no ha obert mai el mòdul, les del curs.
  - En obrir el mòdul (`dades_`), es torna a zero (`amonVist_`). Amb «Entra com a» no compta ni es toca.
  - El tutor/a surt de `tutoriaCoord_` (càrrecs del professorat i Currículum). Quan els mòduls 2 substitueixin els actuals, haurà de sortir de Currículum 2 › Grups concrets (`c2_tutors_grup`).
- **Documents**:
  - Ajuda interactiva (`gestioAjuda.json`: Sancions, Amonestacions i el càrrec del Professorat) i manuals en PDF de professorat, amonestacions, sancions i GESTIO.
  - «GESTIO · Workflow de final de curs» (Càrrecs i Ocupació) i «GESTIO · Guia per al professorat» (càrrec no editable; comptador d'amonestacions).
  - El manual de l'editor d'horaris no canvia.
- **Proves**: `t126c.mjs` (9) i `e2e126c.mjs` (9). Continuen correctes: `t115`, `t115b`, `e2e104`, `e2e106`, `e2e115`, `e2e116`, `e2e117`, `e2e117b` i les del PAS 126/126b.

## PAS 127

Càrrecs i Ocupació. **Code.gs canviat**.

- **Càrrecs**: cinc categories, en aquest ordre: Equip directiu · **Coordinacions de nivell** (nova; `coord_nivell`, àmbit = nivell, «ESO» o «Batxillerat») · Tutories · Caps de departament · Altres coordinacions (`coordinacio`; abans hi havia «Coordinacions» i «Altres»).
  - Els càrrecs desats abans es converteixen sols: «altres» passa a `coordinacio`, i les «Coordinació de nivell …» passen a `coord_nivell` amb el nivell.
  - La coordinació de nivell agafa el nom automàticament («Coordinació de nivell 2n ESO»). A l'Ocupació, li dona la reunió de nivell automàtica, i la seva reducció va a «Coordinació».
- **Ocupació**: del Currículum 2 només surten les **lectives amb alumnat d'ESO i de Bat** (`LECTIVES_C2_`). L'atenció individual i les tutories (Tut. 1r/2n, 3r/4t, Bat) tornen a ser editables aquí.
- **Organigrama del web**: les dades són a `src/_data/organigrama.json`, escrites a mà; no surten de GESTIO. Vegeu la resposta del PAS 127.
- **Proves**: `t127.mjs` (12) i `e2e127.mjs` (23). S'ha adaptat `e2e126`. `t126` continua correcte.

## PAS 127b

Currículum 2: s'han tornat a ordenar les fases. **Code.gs canviat**.

- **Per què**: l'especialitat que fa una matèria no es pot triar bé fins que no hi ha tots els agrupaments; per exemple, cada tutoria pot ser d'una especialitat diferent.
- **Fases**: 1 Matèries i agrupaments (EC0) · **2 Agrupaments** (EC1 = EC0 + agrupament) · **3 Especialitats** (EC2 = EC1 + especialitat) · 4 Codocències (EC3) · 5 Professorat (EC4) · 6 Grups concrets (+ 7 Espais).
  - La fase «Grups» desapareix: ara és la 2.
  - Les fases 2 i 3 desades amb el PAS 126 tornen a començar (`c2Fases_`, marca `v: 127`).
- **Fase 2 · Agrupaments** (full `c2_ec1_agr`: id, id_ec0, id_agr, part A/B, hores):
  - «Genera agrupaments» (només les que no en tenen, o totes) fa una proposta:
    - **Comunes**: una EC1 (part A) per grup-classe del nivell. Si la matèria té hores B, una EC1 (part B) per subgrup d'hores B de cada grup-classe, amb les hores B repartides entre els subgrups. Si el grup-classe no té subgrups d'hores B, la part B va al grup-classe sencer, amb un avís.
    - **Optatives, diversitat i modalitat**: els subgrups del nivell amb el mateix nom que la matèria. Si no n'hi ha cap, la matèria queda per associar a mà.
  - La taula per nivell mostra els agrupaments de cada EC0 i l'estat: ✓, o ⚠ si les hores no quadren, si no té cap agrupament o si la part B va al grup-classe sencer.
  - El clic obre una finestra amb tots els agrupaments del nivell (casella, part i hores) i «Proposta automàtica».
  - Es confirma desant i tancant la fase. Per tancar-la, cap EC0 pot quedar sense EC1.
- **Fase 3 · Especialitats** (full `c2_ec2_esp`: id_ec1, sub, hores, especialitat, separat, observacions):
  - Per defecte, l'especialitat que la fa és la pròpia. Si una EC0 en tenia una de desada al PAS 126b (full `c2_ec1`), es fa servir aquella.
  - Tauler per especialitat. Cada targeta és una matèria amb totes les seves EC1 («N agrupaments») mentre vagin juntes. Arrossegar una targeta o fer-hi clic canvia l'especialitat.
  - **✂ Tisores**:
    - **Separa per agrupament**: una targeta per EC1, cadascuna amb la seva especialitat (p. ex. les tutories).
    - **Divideix en parts**: EC1_S1…Sn, que han de sumar les hores (p. ex. una diversitat repartida entre especialitats).
    - **Torna a ajuntar** (les parts o la matèria).
  - Per tancar la fase, cada EC2 ha de tenir una especialitat real (les tutories no poden quedar «Sense especialitat») i les parts de cada EC1 han de sumar les seves hores.
- **Esquema**: s'han actualitzat les entitats (EC1 = + agrupament, EC2 = + especialitat amb parts), les fases (agafa/genera), les decisions (ordre, tisores, hores B, codocència sobre EC2) i el dibuix.
- **Proves**: `t127b.mjs` (19) i `e2e127b.mjs` (14). S'han adaptat `t126`, `e2e126` i `e2e127`. `t126b` i `e2e126b` queden obsoletes.

## PAS 128

Organigrama publicat des de Càrrecs i Ocupació; atenció individual del Currículum 2. **Code.gs canviat**.

- **«Publica l'organigrama»** (pestanya Càrrecs, amb la data i l'hora de la darrera publicació):
  - Desa a `config › organigrama_publicat` una còpia feta amb els càrrecs (`organigramaDades_`): equip directiu (directora, equip i adjunt), coordinacions (de nivell, caps i altres) i tutories per nivell, amb la coordinació i els tutors.
  - Els noms surten amb el nom i el primer cognom.
  - Després torna a construir el web (build hook).
  - Mentre la tutoria de cada grup-classe no estigui decidida, els tutors surten sense grup, i l'avís ho diu.
- **Traduccions**: cada càrrec (menys les tutories) té «Organigrama (web)» en català, castellano i English (`web_ca`, `web_es`, `web_en` a `c2_carrecs`). Si el text en català és buit, s'hi posa el per defecte («Coord. 1r ESO», el nom del departament…). Els textos en castellà i anglès buits s'agafen dels que ja eren a `organigrama.json` amb el mateix text en català; si no n'hi ha cap, es fa servir el català.
- **Web**: `lib/organigrama-publicat.js` (descàrrega al build), `src/_data/organigramaWeb.js` (combina `organigrama.json` amb la publicació: cada secció publicada substitueix la del fitxer) i `organigrama.njk` (fa servir `organigramaWeb`, i la directora, l'adjunt i el grup són opcionals). Sense publicació, el web surt com fins ara.
- **Ocupació**: l'atenció individual també surt del Currículum 2 i no s'edita.
- **Proves**: `t128.mjs` (11) i `e2e128.mjs` (27). S'han adaptat `t127`, `e2e126` i `e2e127`.

## PAS 128b

Currículum 2: la fase 1 són les matèries i els agrupaments van a la fase 2. **Code.gs canviat**.

- **Fase 1 «Matèries»**: només les EC0. En tancar-la es comproven només les matèries.
- **Fase 2 «Agrupaments»**:
  - **⚙ Configuració** mostra el tauler de grups-classe i subgrups, que abans era a la fase 1. Té «← Associacions (EC1)» per tornar.
  - Els agrupaments es desen amb la fase 1 tancada i la 2 oberta. En tancar la 2 es comproven els agrupaments i les EC1.
- **Repositori**: panell amagat a la dreta, que s'obre amb «. Hi surten els agrupaments dels nivells triats al selector.
  - S'**arrosseguen a una matèria** (fila de la taula) per crear una EC1. És part B si el subgrup és d'hores B. Les hores es poden ajustar amb un clic a la matèria.
  - Un mateix agrupament pot anar a moltes matèries.
  - Els que no fa servir cap EC1 surten **puntejats**; els altres, plens i amb el nombre d'EC1.
  - Un xip d'EC1 de la taula arrossegat al repositori es treu.
  - No es pot posar un agrupament d'un altre nivell ni repetir-ne un a la mateixa matèria.
- **Esquema**: fase 1 Matèries; fase 2 amb ⚙ Configuració i repositori; nova decisió «Repositori».
- **Proves**: `t128b.mjs` (7) i `e2e128b.mjs` (14). S'han adaptat `t120`, `e2e120`, `e2e121` i `e2e124`.

## PAS 128c

Treball de recerca. **Code.gs canviat**.

- **Importació del full de preferències**: ara també agafa el **tema** («Tens algun tema pensat?…»), el **professor contactat** («Pel TR, t'has posat en contacte amb algun professor/a?») i l'**adreça electrònica** de l'alumne/a. L'adreça només es desa si és del domini del centre. Van a `tr_alumnes` (columnes noves `tema`, `contactat`, `email`, al final).
- **Estat dels departaments/àmbits** (gestors): columnes Quota (suma de les quotes de les seves especialitats), Alumnat assignat, Diferència (quota − assignat), Alumnat associat i Estat.
- **Associació** (cap i gestors): després de Professor/a, les columnes **Tema** (retallat; sencer amb el ratolí) i **Professor contactat**. El professorat no les veu.
- **Informe** (Alumnat i assignació › 2): l'alumnat per ordre alfabètic amb l'especialitat assignada, i les places lliures de cada especialitat. Amb PDF.
- **Correus finals** (pestanya Assignacions, gestors; acció manual):
  - **Envia a l'alumnat**: cada alumne/a rep el seu tutor/a amb el correu del centre.
  - **Envia al professorat**: cada docent rep l'alumnat que tutoritza, amb el tema i el correu.
  - **Envia als caps**: cada cap rep l'associació completa amb els correus de l'alumnat.
  - Només s'envien els dels departaments/àmbits amb vist-i-plau. Es fa amb la cua de correus (tipus `tr_alumne`, `tr_professor`, `tr_cap`; el cos es fa en el moment d'enviar-lo).
  - Es desa quan i quants se n'han enviat (`tr_estat.correus_finals`).
- **Documents**: ajuda interactiva i manual en PDF del TR, i la «Guia per als caps de departament/seminari».
- **Proves**: `t128c.mjs` (63; inclou t95) i `e2e128c.mjs` (8). Continuen correctes: `t95`, `t103`–`t106`, `e2e103`–`e2e106`.

## PAS 128d

**Servidor local (`netlify dev`)**: no arrencava. Donava «Timed out waiting for port '8080'».

- **Causa**: `netlify dev` només espera uns 15 s que Eleventy obri el port 8080. El netlify-cli fa 20 intents, tot i que el límit teòric és de 10 minuts. Amb la descàrrega nova de l'organigrama (PAS 128), Eleventy feia tres crides a l'Apps Script seguides abans de construir, i no hi arribava.
- **Canvi** a `eleventy.config.js`:
  - Les tres descàrregues (calendari, departaments i organigrama) es fan alhora.
  - Al build (Netlify o `npx eleventy`) s'esperen, com abans.
  - Al servidor local (`--serve`) no s'esperen. El servidor arrenca de seguida amb el que hi hagi a `.cache` (la descàrrega anterior). Quan acaben les descàrregues, el web es reconstrueix sol (es toca `src/_data/organigramaWeb.js`).
- **Code.gs no canvia.**

## PAS 129

**Code.gs canviat.**

- **Mòduls amagats** (categoria «Ocult»): Matrícula, Currículum, Desiderata, Llibres de text, Horaris · planificador, Horaris · editor, Horaris i Notificacions.
  - Funcionen igual que abans (mateixes dades i pantalles, amb el seu manual), però només els veu el desenvolupador (propietat de l'script `GESTIO_DESENVOLUPADOR`).
  - No els veuen ni els admins globals ni el permís «*», i no surten amb «Entra com a».
  - `IDS_AMAGATS_` i `amagat_()` (Currículum inclou `curriculum_grups`).
  - Els permisos de la matriu es conserven: per tornar a mostrar un mòdul, n'hi ha prou de treure'l de `IDS_AMAGATS_`.
  - Conseqüència: mentre siguin amagats, el professorat no veu Horaris i els caps no editen Llibres de text ni Desiderata.
- **Treball de recerca · importació**:
  - El botó **Importa** hi és sempre per als gestors, també quan l'associació ja és oberta als departaments/àmbits. Abans, desapareixia en publicar.
  - Desplegable amb el tipus d'importació:
    - **Incremental** (per defecte): només posa les dades que falten (preferències, tema, professor contactat, nota) i no toca les que ja hi són.
    - **Completa**: primer buida aquestes dades de tot l'alumnat del procés i després les omple amb les del full. Demana confirmació.
  - Cap de les dues no toca l'especialitat ni el professor/a.
  - Resum: alumnes trobats i dades noves (`importacio.nous`, `mode`).
- **Alumnat Batxillerat › camp `email`** («Correu institutjoanmiro», tipus correu, únic):
  - La importació de preferències del TR hi posa el correu del formulari, només si és del domini del centre i només a qui encara no en té. El que hi ha no es sobreescriu mai.
  - El camp s'afegeix sol a la primera importació (`asseguraEmailBat_`) o amb `configura`.
  - El TR fa servir aquest correu (si no n'hi ha, el de `tr_alumnes`) per als correus finals.
- **Treball de recerca · Informe del departament/àmbit**: botó al costat del nom, a la llista d'associació. Alumne/a, grup, especialitat, tema i professor contactat, per ordre alfabètic, amb PDF.
- **Guies** (`gestioAjuda.json › guies`, `python3 lib/gestio/manual.py`):
  - `guia-sancions-retards.pdf` i `guia-sancions-amonestacions.pdf` (per al cap d'estudis).
  - `guia-treball-recerca-caps.pdf` (per als caps de departament/àmbit).
- **Ajuda i manuals**: TR (importació, informe) i Batxillerat (camp Correu).
- **Proves**:
  - `t129.mjs` (83; inclou t128c i t95 adaptats) i `e2e129.mjs` (14).
  - Les proves antigues que fan servir els mòduls amagats posen `GESTIO_DESENVOLUPADOR`.
  - `t95`, `t128c` i `t88` passen a `proves/obsolets/`.

## PAS 130

Treball de recerca. **Code.gs canviat**.

- **Professor contactat = el nom**:
  - Ara és la columna «En cas afirmatiu, escriu el nom del professor/a» del formulari (`iNomCont`). Abans era el sí/no de «Pel TR, t'has posat en contacte amb algun professor/a?», que ara només es fa servir si el formulari no té la columna del nom.
  - En la importació **incremental**, un «Sí»/«No» desat abans compta com a buit: el substitueix el nom (o queda buit si no n'hi ha).
- **Tema i professor contactat ben visibles** a la llista d'associació:
  - La taula compacta no partia les línies (`white-space: nowrap`) i el tema trepitjava la columna següent.
  - Ara totes dues cel·les es parteixen en línies (`.gs-tr__tema`, `.gs-tr__cont`): el tema, tres com a màxim, i el professor contactat, dues. El text sencer surt al títol (ratolí) i a l'Informe.
- **Documents**: ajuda (tr-importa, tr-departaments), manual del TR i guia per als caps.
- **Proves**: `e2e130.mjs` (6). Continuen correctes: `t129` i `e2e129`.

## PAS 131

**Code.gs canviat.**

- **Càrrecs i Ocupació › Càrrecs**: botons **PDF** i **XLS** amb la llista de tots els càrrecs (`exportaCarC2`).
  - Columnes: Tipus, Càrrec, Àmbit, Docent, Grup i Reducció (h). Una fila per docent; si no en té cap, «—».
  - Segueixen l'ordre del tauler i inclouen els canvis sense desar (el subtítol ho avisa). El PDF porta el logo.
- **Treball de recerca · tema i professor contactat a mà** (gestors):
  - Columna nova «Tema i professor contactat» a la llista d'assignació, amb el llapis per escriure'ls o corregir-los.
  - Es desen amb **Desa els canvis** (`assigna_desa` accepta `tema` i `contactat`).
  - **Desa els canvis** ara també hi és amb l'associació oberta. Abans només hi era abans de publicar, i aleshores els canvis d'especialitat dels gestors no es podien desar.
  - Una importació incremental no toca el que s'ha escrit a mà; una de completa, sí.
- **Dades reals**: els temes de l'alumnat que en Romà ha passat al pas no van a cap fitxer del repositori; s'entren a GESTIO amb aquesta edició.
- **Documents**: ajuda (tr-assigna) i manual del TR. Càrrecs i Ocupació és ocult i no té ajuda.
- **Proves**: `e2e131.mjs` (10). Continuen correctes: `t129`, `e2e126`–`e2e130`, `e2e104`–`e2e106`.

## PAS 132

Currículum 2 (mòdul ocult). **Code.gs canviat**.

- **Fase 1 · PCC**: botons **PCC ESO** i **PCC Batxillerat** (`pccC2`) que generen la distribució curricular de l'etapa en PDF, amb el logo.
  - Una columna per nivell, amb hores A i hores B.
  - Una fila per matèria: la mateixa matèria de diversos nivells va a la mateixa fila (per nom, sense majúscules ni accents).
  - Grups:
    - ESO: Comunes (i diversitat), amb total, i Optatives.
    - Batxillerat: Comunes, amb total, Modalitat i Optatives.
    - La modalitat i les optatives són oferta del centre i no sumen total.
  - Les matèries ESO-BAT no hi surten. Si hi ha canvis sense desar a les matèries, també hi surten.
- **Fase 2 · Agrupament «Buit»** (`C2_BUIT_`, tipus `buit`):
  - N'hi pot haver un per nivell. Es crea a ⚙ Configuració (**+ Buit**) i es treu arrossegant-lo a la paperera.
  - Al repositori, s'arrossega sobre una matèria que s'ofereix però que no ha triat cap alumne. La matèria queda **buida**: es marca «∅ Buida», compta com a resolta i surt al KPI «buides».
  - Una matèria buida no és cap EC1. Es desa a `c2_ec1_agr` amb 0 hores, i `c2Llegeix_` la separa a `buides`, de manera que a partir de la fase 3 (EC2) no es té en compte.
  - Una matèria no pot ser buida i tenir agrupaments alhora (error al client i al servidor).
  - El xip «Buit» arrossegat al repositori es treu. «Genera agrupaments» deixa les buides com són.
- **Fase 2 · ⚙ Configuració**: nivell **ESO-BAT**, amb subgrups multinivell sense grups-classe (Atenció individual, Aula d'acollida…). `c2ValidaAgr_` ho accepta.
- **Esquema**: decisions «PCC» i «Buit».
- **Proves**: `e2e132.mjs` (18). `e2e120` i `e2e121` ara compten 7 carrils (+ ESO-BAT). Continuen correctes: `t119`–`t129` i `e2e124`–`e2e131`.

## PAS 133

Currículum 2 (mòdul ocult). **Code.gs canviat**.

- **PCC** (fase 1), refet:
  - Una columna per nivell. Cada cel·la porta les hores A + B, per exemple «2 + 2 B». Abans hi havia una columna per a les hores A i una altra per a les B, que es confonien amb grups-classe.
  - **ESO**: dues taules.
    - 1r, 2n i 3r ESO: les optatives van en una sola fila, «Optatives (vegeu la llegenda)», i al peu hi ha la llegenda amb les optatives de cada nivell.
    - 4t ESO: les optatives, una a una.
  - **Batxillerat**: dues taules, 1r BAT i 2n BAT.
  - El total de comunes no compta la diversitat, que substitueix les comunes (la llegenda ho explica).
  - PDF propi amb diverses taules (`pccC2`, `taulaPccC2`), amb el logo.
- **Buit = EC1**: el PAS 132 no en creava. Ara la matèria associada al Buit té una EC1 normal (EC0 + Buit, amb les hores de la matèria) i segueix totes les fases fins a la 5 (desiderata).
  - Les files desades pel PAS 132 amb 0 hores prenen les hores de la matèria.
  - Una matèria amb el Buit no pot tenir cap altre agrupament (error al client i al servidor).
- **Finestra de la matèria** (clic a la fila, fase 2): el **Buit** ara hi surt, el primer de la llista i només amb la part A. Abans no hi era. Cal haver-lo creat a ⚙ Configuració (**+ Buit**) per al nivell.
- **Esquema**: PCC i Buit actualitzats.
- **Proves**: `e2e133.mjs` (21) substitueix `e2e132` (passa a `obsolets/`). Continuen correctes: `e2e120`, `e2e121`, `e2e124`, `e2e127b`, `e2e128b`, `e2e131` i els `t12x`. `t129` té dos errors de la cua de correus que surten igual sense aquest pas (depenen de la data: informe setmanal).

## PAS 134

Currículum 2 (mòdul ocult). **Code.gs canviat**.

- **PCC ESO**:
  - **1r-3r ESO**:
    - Fora «Total comunes» i el títol «Optatives». Es manté la fila «Optatives (vegeu la llegenda)».
    - Fila nova **Total (hores setmanals de l'alumne/a)** = comunes (sense diversitat) + una optativa. Cada matèria compta A + B/2, perquè les hores B es reparteixen entre els dos subgrups. Ha de donar 30, i la llegenda ho explica.
  - **4t ESO**:
    - Va en un **full nou**, amb totes les comunes.
    - Les optatives surten de les franges configurades amb el botó **⚙ Franges 4t** (`franges4tC2`, config `c2_pcc_4t`, acció `c2_pcc4_desa`, en qualsevol fase).
    - Hi ha 3 franges de 3 h. Les franges 1 i 2 es divideixen en els itineraris Tecnològic, Científic, Social, Humanístic i Artístic, amb els noms de les matèries escrits a mà. La franja 3 és una llista de matèries.
    - Fila Total al final.
  - El PCC Batxillerat no canvia (es redissenyarà).
- **Fases 3 i 4 intercanviades**: 3 **Codocències** (EC2 = EC1 + codocència) i 4 **Especialitats** (EC3 = EC2 + especialitat).
  - Migració de `c2_fases`: v127 → v134. Les fases 3 i 4 tornen a quedar obertes; les dades es conserven.
- **Fase 3 · Codocències**:
  - Cada agrupament (EC1) té la icona dels dos ninotets. En clicar-la, l'EC2 es dobla en una parella relacionada (① i ②, dos docents alhora, totes les hores). Tornar-hi a clicar la desfà. Només 2 docents.
  - Full `c2_ec2_codo` (id_ec1, docents). La 2a EC2 té l'id de l'EC1 + «~2».
  - Acció `c2_codo_desa`. Filtres: cerca, nivells i «Només amb codocència».
- **Fase 4 · Especialitats (EC3)**: full `c2_ec3_esp` (id_ec2, sub, hores, especialitat, observacions), acció `c2_ec3_desa`.
  - Si el full nou encara no existeix, es llegeix el del PAS 127b (`c2_ec2_esp`): el seu `id_ec1` és l'id de la 1a EC2, i les especialitats es conserven.
  - Targetes: una per matèria i especialitat. Les ② (2n docent de codocència) i les parts van a part.
  - Cada targeta diu si té codocència («① 1 de 2 amb codocència» / «② 2n docent») i amb quina especialitat. Passant el ratolí per una targeta, es ressalten les relacionades.
  - **✂ Tisores**:
    1. **Separa per agrupament**: N agrupaments de l'especialitat pròpia + M d'una altra (les tutories, 0 + 4).
    2. Un cop separat, en una targeta d'un sol agrupament: **Divideix en parts** (ECX_S1…Sn, que sumen les hores: el mateix alumnat les fa totes, cadascuna amb el seu docent).
    3. Tornar a ajuntar.
  - El camp «separat» ja no existeix.
- **Esquema**: fases, entitats (EC2 codocència, EC3 especialitat), SVG i decisions.
- **Netlify**: `gestio-api.mjs` canvia `c2_ec2_desa` per `c2_codo_desa`, `c2_ec3_desa` i `c2_pcc4_desa`.
- **Proves**:
  - `t134.mjs` (21) i `e2e134.mjs` (21).
  - Adaptades: `t126` (versió 134), `e2e126`, `e2e127`, `e2e128` (ordre de les fases) i `e2e133` (total).
  - `t127b` i `e2e127b` (l'antiga fase 3 d'especialitats) passen a `obsolets/`.
  - Continuen correctes: `t119`–`t128b` i `e2e119`–`e2e133`. `t129` té els dos errors de data de la cua de correus que ja hi havia.

## PAS 135

Currículum 2 (mòdul ocult). **Code.gs canviat**.

- **PCC ESO**:
  - **1r-3r ESO**: cada matèria de diversitat va just a sota de la seva matèria. S'emparellen pel nom sense «(div.)» o «diversitat»; si una no té parella, va al final.
  - **4t ESO**:
    - Les hores surten només a la fila de cada franja («Franja 1 · la matèria de l'itinerari — 3»). Les matèries de dins ja no porten hores.
    - El total compta cada franja un sol cop.
    - Text del peu revisat: «Optatives de 4t ESO: tres franges de 3 h. A les franges 1 i 2, cada alumne/a cursa la matèria del seu itinerari; a la franja 3, en tria una de les ofertes.»
- **Fase 4 · ✂ Separa per agrupament**:
  - Ja no hi ha desplegable d'especialitat.
  - Els agrupaments de l'especialitat pròpia (N) queden junts. Els M separats queden **cadascun en una targeta**, «Sense especialitat».
  - Després es tria l'especialitat clicant la targeta o arrossegant-la a una columna.
  - Camp nou `separat` a `c2_ec3_esp`. Les targetes separades (`s:` + id de l'EC2) no s'ajunten encara que tinguin la mateixa especialitat.
  - «Torna a ajuntar la matèria» treu el `separat`.
- **«N agrupaments»** (targetes de la fase 4): passant-hi el ratolí, o amb el focus, surt la llista d'agrupaments en una bombolla fixa. Hi surten també ① i ② quan hi ha codocència. La fase 3 ja mostra cada agrupament com un xip.
- **Proves**: `e2e135.mjs` (29) substitueix `e2e134` (passa a `obsolets/`). Continuen correctes: `t134`, `t126`, `e2e133`, `e2e128b` i `e2e126`.

## PAS 136

Currículum 2 (mòdul ocult). **Code.gs canviat**.

- **Fases**: reobrir la fase X reobre automàticament totes les posteriors tancades (abans calia reobrir-les d'una en una, de la darrera cap enrere). El diàleg ho avisa («També es reobriran les fases posteriors tancades (4, 5)»); les dades no es perden. Tancar continua essent d'una en una.
- **Caixa d'eines**: panell plegable a l'esquerra («»»), com el repositori de la fase 2 (a la dreta). A les finestres baixes té desplaçament i la pestanya sempre es veu.
  - **Fase 1**: PCC ESO, PCC Batxillerat i ⚙ Configuració franges 4t (ja no són a la barra).
  - **Fase 4**: Hores per especialitat, Balanç i transferències, Document per especialitat (les eines del Currículum d'abans, ara amb les EC3) i el PDF i l'Excel de la vista. Des d'aquí, el Balanç no té «Desa» (la posició de les caixes no es guarda).
  - **Fase 5**: Hores per docent i el PDF i l'Excel de la vista.
- **PCC ESO · blocs simultanis**: cada alumne/a fa una de les matèries del bloc, per tant van a la mateixa fila i compten un sol cop al total (el màxim de les que no són de diversitat).
  - 1r-3r ESO: la matèria i la seva diversitat («Català / Català (div.)»).
  - 4t ESO: les matèries (A), (B) i la diversitat corresponent («Matemàtiques (A) / Matemàtiques (B) / Matemàtiques (div.)»). Amb les comunes i les tres franges de 3 h, el total ha de donar 30 h.
- **Fase 4 · Especialitats**:
  - Les EC3 iguals excepte l'agrupament (mateixa matèria, codocència i especialitat) van juntes. Un agrupament separat (`separat`) només és una targeta per ell sol mentre és «Sense especialitat»; quan rep una especialitat (clic o arrossegant-lo), s'ajunta amb les altres i perd el `separat`.
  - Fora el títol flotant del tauler; el text («Clic: canvia l'especialitat · arrossegueu una targeta… · ✂ separa o divideix») és al costat d'«Especialitats buides».
- **Fase 5 · Professorat (EC4 = EC3 + professor/a)**. Full nou `c2_ec4_prof` (id_ec3 = id de l'EC2 + `|` + part, id_professor, observacions). De moment, a mà; més endavant es carregarà de la Desiderata2.
  - Es treballa per especialitat (desplegable amb les que en tenen sense docent): «Sense professor/a» i una columna per docent de l'especialitat (amb «Tot el professorat», tots). Capçalera: hores aquí i en total, de les hores lectives de la fitxa (vermell si en passa).
  - Les targetes ajunten les EC3 iguals excepte l'agrupament. Arrossegada a un docent, li dona totes; clic: un desplegable per agrupament (i «Aplica a tots»).
  - Les EC3 del Buit no necessiten docent.
  - Comprovacions (en desar i en tancar): el docent ha de ser del professorat actiu; una codocència necessita dos docents diferents; per tancar la fase 5, totes les EC3 amb docent.
  - Acció nova `c2_ec4_desa` (Netlify inclosa).
- **Proves**: `e2e136.mjs` (46) substitueix `e2e135` (passa a `obsolets/`). `t134` (reobrir la 3 reobre la 4) i `e2e133` (el PCC, a la caixa d'eines) adaptats. Continuen correctes: `t126`, `e2e126`, `e2e127`, `e2e128` i `e2e131`.

## PAS 137

**Web** (pedaç a part, `canvis-2026-12-09-pas-137-web.patch`):
- Projectes › Erasmus+ › **Països Baixos**: pàgina nova de l'intercanvi Barcelona – Groningen (Augustinuscollege), en català, castellà i anglès. Mateixa plantilla que Itàlia (`erasmus.njk`).
  - Dades a `src/_data/erasmus.json › paisos-baixos`: text principal, xifres i una etapa «A Barcelona» amb 4 activitats (benvinguda, Barri Gòtic i Montjuïc, Castellers de Vilafranca, festa de comiat), amb les fotos que indicava el document (1-2, 3-5, 6-7 i 8-10).
  - Fotos a `src/assets/img/erasmus/paisos-baixos/nl-01…10-800.jpg` i `-1600.jpg`.
  - El botó «Països Baixos» de la llista de mobilitats ja enllaça a la pàgina («Barcelona – Groningen»).
  - Sense enllaç al web de l'Augustinuscollege (el document no en portava).

Currículum 2 (mòdul ocult). **Code.gs canviat**.

- **Fase 4 · Balanç i transferències**: torna a tenir «Desa». La posició de les caixes es desa a config › `c2_balanc_posicions` (acció nova `c2_balanc_desa`, en qualsevol fase; Netlify inclosa).
- **Fase 5 · Professorat**: per especialitat, tres vistes. Les EC3 sempre surten **separades** (una targeta per agrupament).
  - **Per professor**: una columna per docent del departament/àmbit (sense la columna «Sense professor/a»). El **repositori** (panell desplegable a la dreta, com el dels agrupaments) té totes les EC3 de l'especialitat per nivell; les assignades surten més clares. S'arrosseguen a un docent.
  - **Per nivell**: una columna per nivell amb les EC3 (i el docent de cadascuna). El repositori té targetes amb els docents; un docent arrossegat a una EC3 l'hi assigna.
  - **Resum**: les columnes per professor i, al repositori, el mateix resum que Desiderata («Docents: hores lectives amb alumnat i hores assignades»).
  - Una EC3 arrossegada al repositori es queda sense docent. Clic a una EC3: desplegable per triar el docent.
  - Al costat del nom de cada docent: ✓ gran si completa les hores lectives; +N en verd si encara té N hores per assignar; −N en vermell si en té N de més. Comptadors («aquí» i «total / lectives») amb lletra més gran.
  - El PDF i l'Excel de la vista segueixen la vista triada (per docent o per nivell).
- **Proves**: `e2e137.mjs` (56) substitueix `e2e136` (passa a `obsolets/`).

## PAS 138

Currículum 2 i Desiderata 2 (mòduls ocults). **Code.gs canviat**.

- **Tipologies**:
  - Matèries (EC0; la tipologia és de la matèria, no de l'EC1): ESO comuna, diversitat, optativa · Batxillerat comuna, modalitat, optativa (ja es comprovava en desar i en tancar la fase 1).
  - Agrupaments (subgrups), nou per etapa (`C2_TIPUS_AGR_`): ESO hores B, diversitat, optativa, itinerari, altres · Batxillerat **modalitat** (nou), optativa, altres · ESO-BAT, qualsevol. Es comprova en desar els agrupaments; l'editor només ofereix els de l'etapa.
  - **Revisa les tipologies** (caixa d'eines de la fase 1, i avís groc a Matèries i a ⚙ Configuració): llista els tipus no vàlids per a l'etapa i els sospitosos pel nom («(div.)» que no és diversitat, «Optativa: …» que no és optativa, matèries de 4t que surten a les franges però són comunes…).
- **Fase 5**:
  - Per professor: al repositori només hi ha les EC3 **sense docent**; en arrossegar-ne una a un docent, desapareix del repositori.
  - La vista «Resum» passa a ser **Desiderata**: tauler de la Desiderata 2.
    - «Estat dels departaments/àmbits» (per departament/àmbit i especialitat): esborrany (EC3 amb docent), fases del cap, estat, i les eines **Visible/Amagada**, **Oberta/Tancada**, **Bloquejada/Desbloquejada**, **Força el tancament** (només bloquejada) i **Aplica** (només tancada; l'esborrany substitueix les EC4 de l'especialitat a la fase 5). També «Totes visibles», «Obre-les totes» i «Tanca-les totes».
    - «Què veu el cap»: el resum de la fase 3 de la Desiderata 2 de l'especialitat triada.
    - **Hores B: compacta…**: graella matèries × nivells (les que tenen hores B). Compactada: a la Desiderata 2, el grup-classe i els seus subgrups d'hores B surten en una sola targeta (un docent per a tot). A la fase 5 continuen separades.
- **Desiderata 2** (mòdul `desiderata2`, per al cap; de moment només el veu el desenvolupador). Capçalera amb l'especialitat, el departament/àmbit, el percentatge d'hores assignades i les xifres. Tres fases, amb els mateixos botons que el Currículum 2:
  1. **Assignacions**: el Document per especialitat a la pantalla (balanç en targetes i taules) i el PDF. Botó **Revisat**: sense revisar, no s'obre la fase 2.
  2. **Repartiment**: la vista Per professor de la fase 5 amb el repositori (EC3 sense docent; les compactades, amb ⇲). PDF del repartiment, **Desa** i **Tanca/Obre** (sense tancar, no s'obre la fase 3; obrir-lo reobre el resum).
  3. **Resum**: «Docents: hores lectives amb alumnat i hores assignades» (les hores d'altres especialitats surten de les altres desiderates) i les observacions pedagògiques. **Desa** i **Tanca/Obre**.
  - Dades al full nou `c2_des2` (especialitat, estat, esborrany d'EC4, observacions, data d'aplicació) i `config › c2_des2_compacta`. Accions noves `d2_desa`, `d2_fase`, `d2_admin`, `d2_forca`, `d2_aplica` i `d2_compacta` (Netlify inclosa).
  - El cap només pot editar amb la desiderata visible, oberta i no bloquejada.
- **Proves**: `e2e138.mjs` (31). `e2e137` adaptat (la vista Resum ara és Desiderata).

## PAS 139

Code.gs **sense canvis**.

- **Document per especialitat** (Currículum 2 › fase 4 i Desiderata 2 › fase 1): la columna «Càrrec» del professorat ara surt del mòdul **Càrrecs i Ocupació** (tutors/es amb el grup, si ja s'ha decidit), i no del camp «Càrrec» de la fitxa del professorat. Aquell camp acumula càrrecs antics i escrits de maneres diferents (p. ex. «Coordinació de riscos laborals» i «Coord. R. Laborals»).
- **Treball de recerca › Alumnat i assignació**: amb permís d'edició (no cal ser admin global), «Desa els canvis» surt abans i després d'obrir l'associació als departaments (comprovat amb una persona amb permís d'edició). Si GESTIO està tancat (config › estat = «tancat»), només els admins globals poden desar: ara surt un avís que ho explica (abans, simplement no hi havia el botó).
- **Proves**: `e2e139.mjs` (5) i `e2e138` (33, + el càrrec del document).

## PAS 140

**Code.gs canviat** (cal executar `configura`: afegeix `config › moduls_visibles`).

- **Currículum 2 › Esquema**: imatge nova «Entitats curriculars enniuades»: EC5 ⊃ EC4 ⊃ EC3 ⊃ EC2 ⊃ EC1 ⊃ EC0, i a cada nivell les dades pròpies (EC0: nivell, matèria, tipus, hores A i B, especialitat pròpia, clau de Clickedu, observacions · EC1: agrupament, part A/B, hores · EC2: codocència ①/② · EC3: especialitat que la fa, parts S1…Sn, separat, observacions · EC4: professor/a, grup concret, tutor/a · EC5: espai, espais alternatius, sessions, blocs).
- **Comptadors dels docents** (fase 5 i Desiderata 2): «0 h aquí» volia dir les hores d'aquesta especialitat assignades al docent. Ara diu «0 h de Català» i «3 / 18 h en total» (totes les especialitats / hores lectives de la fitxa), amb una explicació en passar-hi el ratolí.
- **Mòduls ocults** (Equips i permisos › pestanya nova **Mòduls ocults**, només el desenvolupador): mostra o amaga els mòduls de la categoria «Ocult» (en desenvolupament i reals amagats). Es desa a `config › moduls_visibles` (per defecte, `desiderata2`).
  - Ocult: només el veu el desenvolupador. Visible: com qualsevol altre mòdul (permisos de la matriu; els admins globals, administració) i a la categoria que li toca (Desiderata 2: Organització del curs).
- **Desiderata 2 fora d'«Ocult»**: la veuen els **caps de departament/àmbit** (edició, automàticament) i els admins globals.
  - El cap només veu les especialitats del seu departament/àmbit (si no és cap de cap, la de la seva fitxa) i, fins que la direcció no la fa visible, un avís.
  - Acció nova `d2_dades` (Netlify inclosa); `d2_desa` i `d2_fase` ara les poden fer els caps (només de les seves especialitats). Les eines de la direcció (visible, oberta, bloquejada, força, aplica, hores B) continuen a Currículum 2 › fase 5 › Desiderata.
  - De les altres especialitats, el cap només rep l'esborrany (per a les hores «d'altres especialitats»), sense observacions.
  - Les dades són a la base dels mòduls 2 (per defecte, la còpia de desenvolupament).
- Ajuda interactiva: entrada nova «Desiderata 2» (fases, xifres de cada docent i què controla la direcció).
- **Proves**: `e2e140.mjs` (16). Continuen correctes `t129` (83), `e2e129`, `e2e137`, `e2e138`, `e2e139`, `e2e126` i `t134`.

## PAS 141

**Code.gs canviat** (cal executar `configura`: el camp «Orientació mates» passa a dir-se «Mates 4t»).

- **Erasmus+ › Alemanya**: no fet. El missatge no portava el document ni les fotos.
- **Currículum 2 › Esquema**: botó **PDF** a «Entitats curriculars enniuades» (A4 apaïsat, amb el logo).
- **Alumnat ESO** (només 4t ESO):
  - Els camps de 4t són **Mates 4t** (abans «Orientació mates»), **Català 4t** i **Castellà 4t** (A, B o DIV). A 4t ESO ja no s'apliquen **Div. mates, Div. català i Div. castellà** (surten ratllats, com els camps que no són del nivell): els Div. continuen de 1r a 3r. Les dades no es toquen.
  - Botó nou **Importa 4t ESO** (administració): enganxeu l'enllaç del full de registre i **Comprova**. Es llegeix la pestanya «Dades» (fila de «Cognoms i nom»), les columnes «orientació Mates» (→ Mates 4t), «Català 4t» i «Castellà 4t». Valors: A, B, DIV (també a, b, Div). Només l'alumnat de 4t ESO; es busca per nom i cognoms (sense accents ni ordre).
  - L'informe (abans d'importar i després) dona els alumnes que canvien, els que ja ho tenien i les incoherències: no trobats al mòdul, noms repetits al mòdul, alumnes que al mòdul no són de 4t (no es toquen), grup 26-27 diferent, valors que no són A, B ni DIV (no s'importen), alumnes de 4t del mòdul que no són al full i cel·les buides (no es toquen). Acció nova `alumnat_importa_4t` (Netlify inclosa).
  - Ajuda interactiva i manual d'Alumnat ESO actualitzats.
- **Proves**: `e2e141.mjs` (10).

## PAS 142

**Code.gs canviat** (no cal `configura`: el full nou `c2_hores_oferides` i la columna `validades` de `c2_des2` es creen sols en desar).

- **Currículum 2 · fases noves** (les dades es conserven; la numeració antiga es migra sola: la 5 nova comença oberta i, per tant, també les posteriors):
  1 Matèries · 2 Agrupaments · 3 Codocències · 4 Especialitats · **5 Hores lectives** · **6 Tauler de repartiment** (abans 5 Professorat) · **7 Grups concrets** (abans 6).
- **Fase 5 · Hores lectives**: per especialitat, el professorat amb una casella per a les hores lectives que **ofereix** al repartiment (en gris, les lectives amb alumnat de la fitxa; «Omple amb la fitxa»). Per especialitat: hores a impartir (EC3), hores oferides i si quadra. Per tancar-la, tots els docents de les especialitats amb EC3 han de tenir hores. Full `c2_hores_oferides`; acció `c2_oferides_desa` (Netlify inclosa).
  - Es veuen a **Desiderata 2 › Assignacions** (columna «Hores oferides») i són la referència de les targetes (✓ / +N / −N, «N / M h en total»).
- **Fase 6 · Tauler de repartiment**: dues eines.
  - **Repartiment professorat**: la pantalla de Desiderata 2 › Repartiment per a qualsevol especialitat (ja no hi ha la vista Per nivell).
  - **Estat dels departaments/àmbits** (abans «Desiderata»). «Aplica» passa a **Valida**: l'esborrany del cap passa a les EC4 i les hores de cada docent es desen (columna `validades` de `c2_des2`) per a **Càrrecs i Ocupació**. Nou **Valida-les totes** (les desiderates tancades; diu les pendents) i **↻ Actualitza** (torna a llegir les desiderates dels caps).
  - **Què veu el cap** (i Desiderata 2 › Resum): hores oferides, **ESO** i **Batxillerat** d'aquesta especialitat amb la tutoria (Atenció individual i Aula d'acollida = ESO), **d'altres especialitats** (desiderates d'altres especialitats), total (amb les matèries d'altres especialitats que hi ha, p. ex. «inclou 3 h Educació Física») i diferència.
- **Desiderata 2**: fora el primer comptador de la targeta del docent («N h de <especialitat>»); queda «N / M h en total» (M = hores oferides).
- **Càrrecs i Ocupació › Ocupació**: les columnes **Tut. 1r/2n, Tut. 3r/4t i Tut. Bat** surten del Currículum 2 (no editables), com ESO, Bat i atenció individual. ESO i Bat **no** compten la tutoria. Totes surten de les desiderates **validades** (`lectivesC2_`; abans no en tornava cap).
- **Velocitat** (error_servidor · HTTP 500 en obrir Currículum 2): a les accions dels mòduls 2 (`c2_*`, `d2_*`) cada full es llegeix un sol cop per petició, també quan s'escriu (en escriure un full se n'oblida la lectura: `c2Oblida_`). En desar, el client fa servir les dades que torna el servidor (abans en tornava a demanar: dues crides per desar). En tancar una fase, no es tornen a llegir les dades. Proves (dades inventades, `mesura142.mjs`): c2_dades 11 → 4 lectures; desar EC1 15 → 5; d2_admin 18 → 6.
- **Proves**: `e2e142.mjs` (34). Adaptades a la numeració nova: `e2e137`, `e2e138`, `e2e140`, `e2e126`.

## PAS 143

**Code.gs canviat**: cal executar `configura` (afegeix la clau `sancions_signatura` i el groc a l'estat de les amonestacions). Fulls nous o columnes noves es creen sols: `sancions › suspensio`, `c2_hores_oferides › carrec`.

- **Sancions**
  - **Eines en tres seccions**: 1 · Gestió i informe · 2 · Generació de sancions (Control d'entrada, Amonestacions lleus —amb els avisos— i Falta greu) · 3 · Documents (PDF, Actualitza, Signatura).
  - **Obsoleta** (groc): a Control d'entrada i Amonestacions lleus, clic a la boleta blanca → obsoleta; un altre clic → blanc. No compten per als avisos ni es poden triar per a cap sanció. Acció `registre_estat` (Netlify inclosa). Al Control d'entrada, el groc «justificat» passa a dir-se «obsoleta» (mateix comportament).
  - **Document Família** (sanció nova, també la falta greu): crea la sanció i baixa el PDF; després queda desactivat. **Tanca** en lloc de «Cancel·la»; fora «Crea la sanció». Editant: «Desa la sanció».
  - **Suspensió** (0-5 dies) entre Mesura i Descripció; al PDF per a la família si no és 0; columna a Gestió (boleta blava + dies, o blanca).
  - **Signatura i segell** al PDF (apartat «La direcció»): imatge a `config › sancions_signatura`, que es puja des de Sancions › Signatura (administració de Sancions). No és al codi ni al web públic.
  - **Batxillerat**: doble clic a una entrada → «Entrades i amonestació lleu» → **Genera l'amonestació lleu** (acció `entrades_amonestacio`): amonestació lleu amb les dates i hores dels retards als fets (professor/a = qui la genera; PDF com sempre) i entrades sancionades (verd) amb el codi AMO-.
  - **Dates del registre**: en editar una sanció, les cel·les de data es tornaven a escriure com «Fri Dec 11 2026 …» («Registrada el Fri Dec 11 a les 2026»). Ara es llegeixen i s'escriuen com a text `AAAA-MM-DD HH:MM` (les antigues es corregeixen en llegir i en desar).
- **Amonestacions › Informes setmanals**: una fila per tipus (tutor/a, coordinació, direcció) amb el seu **dia i hora** a la dreta (config `horari`); «Envia ara (prova)» → **Envia ara**. La darrera setmana enviada es guarda per tipus.
- **Departaments/àmbits (webs)**: desar, tancar, obrir i la imatge fan servir la memòria de lectures (cada full un cop; el full escrit es torna a llegir); els caps no rellegeixen els departaments per a cada comprovació; les matèries de cada departament es busquen amb un índex (abans es repassava tot el full per a cada departament).
- **Currículum 2**
  - **Fase 5 · Hores lectives i càrrecs**: el **Document per especialitat** a pantalla completa (com Desiderata 2 › Assignacions), amb el professorat en una graella: Professor/a, Jornada, **Càrrec (inicial)** (desplegable de Càrrecs i Ocupació; tutories per nivell, «Tutor/a de 1r d'ESO»; per defecte, el que ja té) i **Hores lectives (oferides)** (unitats senceres; per defecte, les de la fitxa). Balanç: ✓ verd (0), +N verd, −N vermell. **Balanç i transferències** i el PDF, amb les hores oferides. Fora de la fase 4 el Document per especialitat i el Balanç.
  - **Desiderata 2 › Assignacions**: la mateixa graella (només lectura).
  - **Fase 6**: primer **Estat dels departaments/àmbits**, després **Repartiment professorat**; sense cerca ni «Tot el professorat». «Actualitza» → **Importa Desiderata** (també en obrir el mòdul). El Repartiment professorat és l'**esborrany de la desiderata** (no les EC4): la direcció el pot retocar i desar (acció `d2_repartiment`). **Valida** passa les EC4, les hores i els **càrrecs inicials** a Càrrecs i Ocupació (s'hi afegeixen).
- **Proves**: `e2e143.mjs` (35, Sancions i Informes), `e2e143b.mjs` (24, Currículum 2), `e2e143c.mjs` (7, webs de departaments). Adaptades: `e2e116`, `e2e117`, `e2e137`, `e2e138`, `e2e142`.

## PAS 144

Currículum 2 · fase 6 i Càrrecs i Ocupació (resol les dues incongruències del PAS 143).

- **«Valida i tanca» (fase 6)**: `c2_fase {fase: 6, previsio: true}` torna l'estat de cada desiderata (`c2Estat6_`):
  `validada` (l'esborrany coincideix amb les EC4, o no n'hi ha i les EC4 són completes), `a_punt` (es valida sola), `avisos`
  (el cap no l'ha tancada o algun docent té hores ≠ oferides: «+N h (li falten)» / «−N h (en té de més)»; cal marcar-la a
  `valida: [...]`) i `incompleta` (EC3 sense docent o errors de les EC4: bloqueja). `c2Tanca6_` valida les a punt i les
  marcades, desa EC4, càrrecs i desiderates, comprova que no falti cap docent i tanca. Error `d2_avisos` si en queda alguna
  amb avisos sense marcar. A la interfície, «Tanca la fase 6» obre el resum (amb «Marca-les totes»).
- **Origen dels càrrecs**: columna nova `desiderata` a `c2_carrecs` (JSON {id docent: especialitat}), `D.carrecs[].d2`.
  `c2CarrecsD2_` (dins de `c2D2Valida_`): primer treu els docents que aquella desiderata hi havia posat i després posa els
  càrrecs inicials d'ara. Els manuals no es toquen (si el docent ja hi era, continua sent manual). Els càrrecs que va afegir el
  PAS 143 no tenen origen: compten com a manuals. `c2_carrecs_desa` manté l'origen (només dels docents que hi continuen).
- **Previsió**: `d2_aplica {previsio: true}` (una o `totes`) torna `canvis` [{tipus: treu|afegeix, docent, carrec}] sense
  desar; la finestra de Valida els mostra. A Càrrecs i Ocupació, etiqueta «Desiderata» (`.gs-c2__od2`).
- Proves: `e2e144` (nova, 28); `e2e137` adaptada (el tancament de la 6 passa pels esborranys).

## PAS 144b

- Currículum 2 › fase 2 (Agrupaments): l'estat «Hores» d'una matèria comuna es comprova **per grup-classe** (`estatEc1C2`).
  Un subgrup dona les seves hores a cadascun dels seus grups-classe (p. ex. LC4-AB-A, 3 h, cobreix 4t ESO A i B). Abans se
  sumaven les hores de les EC1 i s'esperava hores × nombre de grups-classe, i els subgrups de diversos grups donaven un fals avís.
  Avís nou: «Hores per grup-classe (A n · B n): 4t ESO C té A 0 · B 0» i «Subgrup sense grups-classe». Només client.
- Prova: `e2e144b` (nova, 5).

## PAS 145

Desiderata 2 i Currículum 2 (fases 6 i 7).

- **D2 · Repartiment**: amb el repositori obert, el tauler deixa marge (`body:has(.gs-c2__repo.is-obert) .gs-c2__tauler`) i les
  columnes es reorganitzen (graella auto-fill); l'alçada de les columnes s'ajusta en redimensionar també a Desiderata 2.
  Targetes només amb el nivell i el tipus d'agrupament (`nomesNivC2`, `etiqTipusC2`: D2 i fase 6; el concret, al títol).
  PDF del repartiment amb les hores B compactades (`exportaProfC2`: una fila per targeta de `cartesD2`).
- **Regla de les diversitats** (`diversitatsD2`, especialitats Català/Castellà/Matemàtiques): per a cada agrupament de diversitat
  (tipus de matèria o d'agrupament `diversitat`) amb grups-classe G, els agrupaments (no hores B ni part B) de la mateixa matèria
  arrel (primera paraula) del nivell amb grups ⊆ G són simultanis: calen tants docents diferents com agrupaments. Avís a la barra
  i al diàleg «Tanca el repartiment» (no bloqueja).
- **D2 · Resum**: PDF (`pdfResumD2`, amb observacions). «D'altres especialitats»: `esborranysDeC2` completa les especialitats
  sense esborrany amb les EC4 (al mòdul D2, `d2Cap_` envia `ec4` d'aquestes especialitats i el client no les fa servir per a
  l'especialitat que es reparteix). Capçalera sense «entitats (EC3)»; la barra diu «per repartir».
- **C2 · fase 6**: «Hores B compactades…» és a la vista Repartiment professorat (ja no a l'Estat ni a la caixa d'eines); la vista
  per professor agrupa les targetes compactades (`data-c2q`, `editaCompC2`, arrossegar `q:`). **Tancament provisional**
  (`c2_fase {fase: 6, provisional: true}` → `c2Tanca6_`): sense validar, EC4 = esborranys (o EC4 de les especialitats sense
  esborrany); no toca Càrrecs i Ocupació. És temporal, per provar la fase 7.
- **C2 · fase 7 Grups concrets** (`pintaG7C2`, de moment `NIVS_G7 = ['1r ESO']`): filtre per especialitat; graella grups-classe ×
  matèries (optatives juntes, al final); targeta = EC3 + docent de les EC4; un subgrup de diversos grups ocupa les seves columnes.
  Arrossegar a una altra columna de la mateixa fila → agrupament equivalent (`equivAgrG7`: grup-classe; o subgrup del mateix
  tipus de la mateixa matèria que comença per aquell grup); si és d'una altra targeta igual (EC0, part, ECX_S, codocència),
  intercanvi. Full nou `c2_grups_concrets` (id_ec3, id_agrupament: només els canvis respecte a l'EC1), acció `c2_grups_desa`
  (`c2ValidaGrups7_`: mateix nivell, no Buit, mateix tipus). Tancar la 7: `c2ValidaG7Tanca_` (dues targetes al mateix agrupament).
  Pendent: tutories dels grups-classe i la resta de nivells.
- Proves: `e2e145` (nova, 38); `e2e138` adaptada (botó d'hores B).

## PAS 146

- **Rebuts · retirar l'aplicació antiga**: GESTIO fa la còpia diària de rebuts_db (`activaCopiaRebutsDiaria` / `aturaCopiaRebutsDiaria`,
  activador `copiaRebuts` cada nit a les 2). Passos per desactivar-la (a la resposta del PAS 146 i a la nota del projecte):
  `rebuts_fase` = 4, `copiaRebuts`, `activaCopiaRebutsDiaria` a GESTIO, `aturaCopiaDiaria` al projecte antic, arxivar la
  implementació web de l'Apps Script antic, esborrar el lloc de Netlify i arxivar el repositori. rebuts_db NO s'esborra.
- **Informes setmanals d'amonestacions**: `encuaInformesAmon_` des de fa **7** dies (el mateix dia de la setmana anterior,
  inclòs) fins avui (abans, 6).
- **Sancions · boletes**: el clic canvia l'estat al client (`estatRegistreSan`, `S.sanPend`) i «Desa» els envia tots alhora
  (`registre_estats`, `registreEstats_`: {canvis: [{tipus, id, estat}]} → {fets, errors}); «Desfés» els torna enrere. Amb canvis
  pendents no es pot canviar de pestanya, obrir una sanció ni la falta greu.
- **Sancions · formulari**: Mesura · Suspensió (estreta) · Signada? (molt estreta) en una fila; Descripció de la mesura, textarea
  ampla a sota.
- **Document per a la família**: el nom de la direcció sota la línia (`direccioNom_`: càrrec `directiu` «Director/a…» de
  c2_carrecs; si no, `matricula_direccio`). `sancions_dades` → `direccio_nom`.
- **Incongruències resoltes**: esborrar una amonestació feta amb retards de batxillerat allibera les entrades (blanc, sense
  codi); una amonestació que forma part d'una sanció no s'esborra (`amonestacio_sancionada`).
- Proves: `e2e146` (nova, 14); `e2e143` adaptada (boletes amb Desa).

## PAS 147

Només client (gestio.js, gestio.css, ajuda); Code.gs no canvia.

- **Document per especialitat** (D2 › Assignacions i C2 › fase 5; `fontCurC2`, `dadesEspecialitat`): amb les hores B compactades,
  el grup-classe i els seus subgrups d'hores B compten com un grup (clau `Q:<grup>|k|sub`); EC3 del Buit → 0 grups i 0 h
  (`buit`); «· codocència» a la matèria (`codo`).
- **Etiquetes** (`etiqTipusC2(a, m)`): un agrupament de tipus diversitat és «Diversitat» a la matèria «(div.)» (`esDivMatC2`) i
  «Agrupament» a l'ordinària.
- **Regla de les diversitats** (`diversitatsD2`, per la matèria: Català/Castellà/Matemàtiques; grups per la lletra
  `grupLletraC2`): incompliment = un docent a dos agrupaments simultanis. Avís a la barra (D2 i C2 fase 6) i `comprovaDivC2`
  bloqueja Desa (D2 `desa`, C2 `desa-ec4`) i Tanca el repartiment.
- **PDF del repartiment**: botó amb icona; sense «(hores B compactades)» ni comptadors; avís «L'assignació dels grups-classe és
  orientativa…» sota el títol (`capcalera` de `pdfInforme`).
- **D2 · Resum**: sense Desa; les observacions es desen en sortir del quadre (`change` → `d2_desa`). «D'altres especialitats»
  inclou les matèries d'una altra especialitat que fa aquesta (abans «inclou matèries de…» al total). **Actualitza dades**
  (`data-d2="actualitza"`).
- **C2 · fase 6**: sense caixa d'eines; PDF, XLS i Hores per docent a la barra.
- **C2 · fase 7**: columnes per la lletra del grup; «Compactar hores B» (`cartesG7`, `mouCartaG7`; el G1 d'A va al G1 de B per
  ordre de nom); l'arrossegament es recull a tota la fila (`.gs-c7__cel[data-c7r]`, columna per la posició del ratolí), també
  a sobre d'una altra targeta.
- Proves: `e2e147` (nova, 31, amb arrossegament real del ratolí); adaptades `e2e145`, `e2e142`, `e2e138`, `e2e137`.

## PAS 148

- **Treball de recerca › Assignacions**: botons «Informe XLS» i «Informe PDF» (`informeAlumnesTr`): Alumne/a (cognoms, nom),
  Grup-classe, Tutor/a; ordenat pels cognoms de l'alumne/a; respecta «Només el meu alumnat». Només client.
- Prova: `e2e148` (nova, 3; base e2e98t; PAS 149: amb els correus).

## PAS 149

- **Treball de recerca · informes XLS i PDF**: + correu de l'alumne/a i del tutor/a. `treballRecercaDades_` envia `email_alumne` i
  `email_professor` només a les associacions amb tutor/a i vist-i-plau (o a la coordinació); abans el client no rebia cap
  correu d'alumne (només `te_email` per als gestors). El PDF passa a 5 columnes.

## PAS 150

- **Cua de correus**: `correusPendents_` amb `MEMO_FULLS_` i `TR_CACHE_` (`trCtxCorreu_`: estat, departaments, professorat i
  alumnat actiu del TR un sol cop per crida), estats escrits per columnes d'una vegada, límit de 6 s per crida; l'intent compta
  en començar (`intents + 1` en passar a «enviant»), `correusResultat_` no el torna a sumar; un «enviant» de més de 10 minuts
  (`ESPERA_ENVIANT_`, abans 30) es torna a provar, i al 3r intent (`MAX_INTENTS_CORREU_`) passa a «error». Causa: Netlify
  tallava la crida (cada correu del TR rellegia tots els fulls, ~3 s per correu) i els correus quedaven «enviant» amb 0
  intents, per sempre.
- Estat **aturat** (no s'envia mai). **Equips i permisos › Correus** (admin global): `correus_llista`, `correus_accio`
  {operacio: atura|reenvia, ids}; filtres, «Marca els filtrats», «Envia ara».
- **Treball de recerca**: `dep_vistiplau` ja no posa cap correu a la cua (`tr_assignacio` queda només per als antics); els
  correus surten amb els botons de Correus finals.
- Proves: `e2e150` (nova, 12; base e2e128c); `e2e148` adaptada.

## PAS 151

- El mòdul `equips` («Equips i permisos») es diu **Administració del sistema** (equips i membres, permisos, per persona, mòduls
  ocults i correus). `MODULS_PER_DEFECTE` i, als fulls existents, `configura` (només si encara té el nom antic). Textos de
  l'ajuda (comuns: tots els manuals regenerats). L'id del mòdul (`equips`) i l'enllaç `#equips` no canvien.
- Prova: `e2e151` (nova, 3).

## PAS 152 (15/12/2026)

- **Administració del sistema: id `sistema`.** L'id intern del mòdul passa de `equips` a `sistema`, i l'enllaç de `#equips` a `#sistema` (`#equips` encara funciona: hi porta). `configura` migra la fila del full `moduls`, els permisos (`id_modul`) i els destacats de les preferències. El manual passa a `manual-sistema.pdf`. Les accions de l'API (`equips`, `equips_desa`) i el full `equips` no canvien.
- **Comprova diversitats** (Desiderata 2 › Repartiment i Currículum 2 › fase 6, vista per professor): els grups-classe del repartiment són una proposta; un repartiment que incompleix la regla de les diversitats però la compleix amb una permuta de grups és vàlid. El botó comprova la regla; si cal, busca la permuta amb menys canvis (`solucionaDivC2`: targetes intercanviables = mateixa matèria, part, hores, tipus i nombre de grups), la fa, la mostra i desa; si no n'hi ha, ho diu. **Desa** queda bloquejat fins que s'ha comprovat (`S.c2.divOk` = especialitat comprovada; qualsevol canvi de docent l'esborra). La barra diu «N diversitats per comprovar (té solució)» o «… sense solució».
- **Currículum 2 · fase 7 · Desfés**: torna als grups desats sense tornar a carregar les dades del servidor.
- Prova: `e2e152` (29 comprovacions). Adaptades: `e2e137`, `e2e138`, `e2e140`, `e2e145`, `e2e147`, `e2e151` i les que obrien `#equips`.

## PAS 153 (15/12/2026)

- **Regla de disseny (permanent): Desiderata 2 › Repartiment i Currículum 2 › fase 6 › Repartiment professorat comparteixen les mateixes eines i funcionalitats.** El que es canvia en una pantalla s'ha de canviar també a l'altra (targetes, repositori, regla de les diversitats, «Comprova diversitats», PDF, XLS…). Només la fase 6 té, a més, les eines de la direcció: «Hores per docent», «Hores B compactades…», l'Estat i Valida.
- Fase 6: els botons **PDF** i **XLS** van a la dreta d'«Hores B compactades…» (ordre: Comprova diversitats · Hores per docent · Hores B compactades… · PDF · XLS).
- Desiderata 2 › Repartiment: botó **XLS** nou al costat del PDF (`xls-rep`, mateix `exportaProfC2`; fitxer `desiderata2-repartiment-…`).
- Web (pedaç a part, `canvis-2026-12-15-pas-153-web.patch`): fotos noves del carrusel de la pàgina d'inici (`assets/img/inici/banner-N-…`, retallades a 2400×900 i 1600×600; es mantenen el vestíbul i els logos), carrusels Exterior (12) i Interior (16) d'Instal·lacions (`assets/img/installacions/`, 1600 i 900 px, sense retallar) i foto sencera de la directora a Qui som (`qui-som/directora-1200.jpg`, 3:2; `centre.json`).
- Prova: `e2e153`.

## PAS 154 (15/12/2026)

- **Horaris · planificador 2 (mòdul ocult `horaris2`): el Taulell.** De moment, només 1r d'ESO. **S0 (sessió de fase 0) = EC4 + espais** (abans «EC5»; canviat a l'esquema i a les entitats enniuades). Cada S0 és una **targeta**.
  - Taulell: una columna per grup-classe (una targeta de diversos grups-classe els abraça; si no són contigus, es parteix en trossos «↔»). Selectors de nivell i d'especialitat. Repositori desplegable a la dreta amb les S0 que encara no són al Taulell (sense espai).
  - S0 recursiva: ✂ tisores → **subtargetes** (parts de les hores, que sumen el total; ⟲ les torna a unir); dues o més S0 amb les mateixes hores i docents diferents → **supertargeta** (bloc simultani; ✕ el desfà; un bloc sobre un altre s'ajunta en un de sol, sense blocs dins de blocs).
  - Ratolí: del repositori al Taulell (o →) la posa a la columna del seu grup-classe; doble clic → espai i espais alternatius (aules d'Horaris › Aules); una targeta sobre una altra → **Bloc simultani** (només amb les mateixes hores) o **En dies diferents** (insígnia ≠N a les dues; clic la treu); al repositori → torna sense espai; ▲▼ reordena.
  - Botons: Buida repositori · Blocs codocència (① + ②) · Blocs hores B (G1, G2… de cada matèria i grup-classe) · Bloc optatives (mateixes hores). Els automàtics no repeteixen docent.
  - **Itineraris**: ✂ a la capçalera d'un grup-classe crea un itinerari buit (un «grup-classe nou» dins del nivell). Arrossegar-ne un sobre un altre: **Ajunta** (itinerari inter-grup-classe; ⇹ el torna a separar) o **Vincula** (⇄N: el motor pot barrejar hora a hora les targetes de tots dos, sempre amb docents diferents). Les targetes s'hi arrosseguen.
  - **Reversibilitat**: pila de Desfés/Refés (↶ ↷, Ctrl+Z / Ctrl+Y, fins a 150 passos), acció inversa per a cada composició (⟲, ✕, ⇹, treure relacions i vincles) i **Descarta** (torna a l'estat desat). Res no arriba al servidor fins a **Desa**.
  - Estat per nivell a la base dels mòduls 2 (config › `h2_s0`, JSON `{nivell: {n, pos, rel, itin, vinc, seq}}`); les S0 de base no es desen (surten de les EC4 amb el grup concret de la fase 7). Acció nova `h2_desa`; `c2_dades` torna `h2` i `aules`.
  - Pendent: la resta de nivells, l'exportació al motor (S0, blocs, dies diferents, itineraris i vincles) i el motor que fa servir els vincles.
- Web (pedaç a part, `canvis-2026-12-15-pas-154-web.patch`): carrusel d'inici sense la 3a foto (pati andalús) i amb la del vestíbul de l'entrada redreçada 2° en sentit horari; text alternatiu de les fotos soltes d'Instal·lacions (Entrada principal, Cantina; el Gimnàs ja hi era).
- Prova: `e2e154` (37 comprovacions). Adaptada: `e2e140` (S0 a l'esquema).

## PAS 155 (15/12/2026)

- **Currículum 2 · fase 7 (i Planificador 2)**: les targetes fan servir el **repartiment actual** de la fase 6 (esborranys de les desiderates), no només les EC4 validades (`itemsG7C2`: `ec4real` + `ec4`). Abans, un canvi al repartiment (p. ex. Català de 1r d'ESO) no es veia a la fase 7 fins a Valida.
- Repartiment (fase 6 i Desiderata 2): el nivell/agrupament de les targetes (p. ex. «1r ESO A») és una mica més gran.
- **Planificador 2**:
  - Pestanyes **Marc horari · Aules · Sessions lectives** (el Taulell) i **⟳ Actualitza les dades**. Marc horari i Aules fan servir els editors del Planificador (`htmlMarc`, `htmlAules`, `lligaHoraris` en mode `S.horMode = 'h2'`) sobre una **còpia pròpia** desada a la base dels mòduls 2 (config › `h2_marc`, `h2_aules`; `h2_desa` amb `marc` o `aules`). Mentre no es desa, es mostren les del Planificador; «Importa del Planificador» les torna a copiar. Les dades del Planificador no es toquen. El Taulell tria els espais entre les aules pròpies.
  - **Blocs hores B** dos a dos, per grup-classe: el G1 d'una matèria amb el G2 d'una altra (mateixes hores, docents diferents); si no n'hi ha, el G2 de la mateixa matèria.
  - La targeta queda **on es deixa** (just després de l'element de les mateixes columnes que queda a sobre del punt; també dins dels itineraris).
  - **Desplaçament automàtic** mentre s'arrossega a prop de la vora de dalt o de baix; icona ✥ a les targetes.
- Prova: `e2e155` (27 comprovacions).

## PAS 155b (15/12/2026)

- **Comprova diversitats**: si el repartiment de l'especialitat ja compleix la regla sense cap permuta, **Desa** no demana res (abans es bloquejava, p. ex. a Orientació). Només es demana quan una permuta ho arregla (cal prémer el botó) o quan no hi ha solució.
- Fase 6: el botó «Comprova diversitats» surt segons totes les EC3 de l'especialitat (tots els nivells), com la comprovació (abans només els nivells marcats, i podia faltar el botó).
- Prova: `e2e152` (30).

## PAS 156 (16/12/2026)

- **Currículum 2 · tancar en cascada**: tancar la fase n tanca abans, en ordre, les anteriors obertes (`c2_fase` amb `tancades`); s'atura a la primera que no compleix les condicions (les que ja s'han tancat queden tancades). La 6 no es tanca sola (cal «Valida i tanca») si no és la fase que es tanca; la previsió de la 6 no tanca res. Botó «Tanca les fases a–n» quan l'anterior és oberta. Per a un retoc: Reobre la fase k (reobre les posteriors) → canvi → Tanca les fases k–n.
- Repartiment (fase 6 i Desiderata 2): a Català, Castellà i Matemàtiques de l'ESO, la targeta d'un subgrup de diversitat diu **«subgrup-LC1-A»** (el nom de l'agrupament) en lloc d'«Agrupament».
- Fase 4: «Especialitats buides» desmarcat per defecte.
- Fase 5 · Document per especialitat: la **codocència** va en una fila a part (clau amb `codo`), i els dos docents (① i ②) del mateix grup compten com un sol grup (grup `C:` + EC1).
- **Edició pàgina web › Administració**: amb el bloqueig general («Bloqueja-les totes» o la data límit superada), el cadenat de cada pàgina surt tancat (i no es pot canviar d'un en un).
- **Planificador 2 · Pantalla completa** (⛶; Esc per sortir; es recorda al navegador): amaga la capçalera del web, la barra de GESTIO, la capçalera del mòdul i la banda; el Taulell ocupa tota l'alçada i les pestanyes queden fixes a dalt.
- Proves: `e2e156` (25), `e2e156b` (3). Adaptada: `e2e147` (subgrup-MA1-A; files de codocència).

## PAS 157 (16/12/2026)

- **Pantalla completa** també al **Currículum 2** (botó al costat d'«Esquema») i a la **Desiderata 2** (botó al banner), a més del Planificador 2. Codi comú: `MAX_GS`, `maxGs`, `botoMaxGs`, `posaMaxGs`, `lligaMaxGs` (botó `[data-gsmax]`, Esc per sortir); classe `body.gs-max` (abans `gs-h2-max`); es recorda per mòdul (`localStorage` `gs_max_<mòdul>`; es llegeix també l'antic `gs_h2_max`).
- **Desiderata 2 · banner** més baix: comptadors en una sola fila, anell del percentatge més petit (58 px), títol més petit.
- **Amonestacions · finestra «Amonestacions i sancions»** (doble clic): la llista de la dreta són les amonestacions de l'alumne/a **que es veuen a la pantalla principal** (mateix període, filtres i cerca: `S.taula.getData('active')`); el títol diu «N de M, amb el filtre de la pantalla» quan n'hi ha d'amagades.
- **Planificador 2 · targeta sobre targeta**: cinc opcions: **Bloc simultani**, **Codocència** (la mateixa matèria i el mateix grup, docents diferents, **un sol espai**: el del bloc; doble clic al bloc o a una de les seves S0 tria l'espai compartit; desfer el bloc el copia a cada S0), **En dies diferents** (≠N), **El mateix dia** (=N, verd; estat `mdia`) i Cancel·la. Una parella no pot tenir alhora ≠ i =. «Blocs codocència» fa blocs de tipus codocència (amb l'espai compartit).
- Proves: no s'han pogut passar les e2e (l'entorn de proves es va perdre en canviar el contenidor); comprovació de sintaxi i d'identificadors no definits (eslint) sense errors nous, i captura del banner nou.

## PAS 158 (17/12/2026)

- Pantalla completa: al **Currículum 2**, a l'esquerra d'«Esquema» (en la mateixa fila, `.gs-c2__acc2`); a la **Desiderata 2**, a l'esquerra de «Visible» (fora del banner).
- **Planificador 2**:
  - **◈ Esquema** (com al Currículum 2; `htmlEsquemaDev('curriculum2')`), a la dreta de les pestanyes.
  - Pestanyes noves **Professorat** i **Guàrdies**: els editors del Planificador (`htmlProfessoratH`, `htmlGuardies`, `lligaHoraris`) sobre dades pròpies: config › `h2_prof` (per docent, només `fixes`, `prohibides`, `no_preferents`, `observacions` i `guardies`; per sobre del professorat del Planificador, `profsH2`) i `h2_guardies` (la demanda). «Importa del Planificador» les torna a copiar. Desar les Guàrdies desa també les guàrdies de cada docent (són del professorat).
  - Pestanya nova **Matèries** (config › `h2_mat`, `{id_matèria: {fixes, prohibides, no_preferents, dist}}`): per nivell, cada matèria amb les seves hores (A + B), les **distribucions permeses** (totes les particions: 3 → 3 · 2+1 · 1+1+1; cap de marcada = qualsevol) i la **graella d'ocupació** (l'editor de graelles del docent).
  - **Doble clic** a una targeta: la **fitxa de la S0** amb l'espai i els alternatius (al Taulell), la graella de cada docent i, de cada matèria, les distribucions i la graella. Les graelles i les distribucions es desen en tancar-les; l'espai, amb Desa (i Desfés).
  - **Ctrl+clic** (Cmd+clic al Mac) selecciona targetes; **Maj+clic**, l'interval des de l'última clicada (PAS 172); amb la selecció: Espais… (a totes), Bloc simultani, Codocència, Al repositori, Treu la selecció.
  - Acció `h2_desa` amb `prof`, `guardies` o `mat`; `c2_dades` torna `h2_prof`, `h2_guardies` i `h2_mat`.
- Proposta (no feta): blocs simultanis internivell (vegeu la nota del pas).
- Proves: no s'han pogut passar les e2e (no hi ha l'entorn de proves); sintaxi i eslint (no-undef) sense errors nous.

## PAS 159 (17/12/2026)

- **Correcció d'un error del PAS 158**: en afegir les pestanyes noves es van perdre, al Taulell, el canvi de **nivell**, **Desfés/Refés**, **Descarta** i **Desa**. Recuperats.
- **Planificador 2**:
  - El Taulell té **tots els nivells** (excepte ESO-BAT).
  - **Professorat**: les «hores assignades» surten del **Currículum 2** (suma de les EC4 de cada docent, `horesC2H2`).
  - **Distribució matèries** (abans «Matèries»): la distribució és **per EC4** (el que fa l'alumnat d'un grup o subgrup), no per matèria: Tecnologia 1r ESO A → A 1 h · G1 1 h · G2 1 h (no les 3 h del docent). Config › `h2_dist` (`{clau EC3: ['2+1', …]}`); la graella d'ocupació continua per matèria (`h2_mat`).
  - **Doble clic** (fitxa de la S0): finestra més gran i selector **Espais · Graella ocupació docent · Graella ocupació matèria · Distribució matèria**; les graelles s'editen a la mateixa finestra (`graellaInlineH2`); amb D'acord l'espai va al Taulell i les graelles i distribucions es desen.
  - **Blocs simultanis entre nivells** (`S.h2.inter`, desat a `h2_s0` › `_inter` amb el Desa del Taulell): la selecció (Ctrl+clic) es manté en canviar de nivell; «⇆ Bloc entre nivells»; insígnia ⇆N a cada membre (⚠ si ja no compleix: targeta partida o canviada, al repositori, hores diferents o docent repetit); clic: membres i «Desfés el bloc». Entren al Desfés.
  - **⇩ Exporta per al motor** (botó arrodonit taronja, al costat de «Bloc optatives»): segons el filtre actiu (nivell i especialitat). Abans comprova i avisa: S0 al repositori, sense docent, sense espai, parts que no són cap distribució permesa, «dies diferents» i «mateix dia» alhora, blocs entre nivells incorrectes, hores de cada grup-classe ≠ franges lectives de la setmana (sense filtre d'especialitat) i docents amb més hores que franges disponibles. Fitxer `planificador2-motor-<nivell>[-<especialitat>]-<data>.json` (format `planificador2-motor` v1: marc, aules, s0 amb les sessions, dies diferents, mateix dia, itineraris, vincles, blocs entre nivells, docents i matèries).
  - Acció `h2_desa` amb `dist`, i amb `inter` en desar un nivell; `c2_dades` torna `h2_dist`.
- Proves: no s'han pogut passar les e2e (no hi ha l'entorn de proves); sintaxi i eslint (no-undef) sense errors nous.

## PAS 160 (17/12/2026)

- **Proves e2e al repositori** (`proves/e2e/`, vegeu-ne el `README.md`): Playwright amb el servidor simulat i dades inventades. Abans eren fora del repositori i es van perdre en canviar l'entorn de treball de Claude; ara es conserven amb el projecte. `node proves/e2e/planificador2.cjs` (62 comprovacions del Planificador 2).
- **Planificador 2**:
  - **Càrrega de cop**: en obrir el mòdul (i amb «Actualitza les dades») totes les seccions es carreguen en una sola crida, `h2_dades` (Currículum 2 + dades del planificador). Canviar de secció ja no llegeix res. Amb l'Apps Script anterior, `c2_dades` i `horaris_dades` alhora.
  - **No es pot canviar de secció ni de nivell amb canvis sense desar**: avís amb Continua editant · Descarta els canvis · Desa.
  - **Pantalla completa**: en activar-la, l'alçada es torna a calcular (abans quedava la de sense pantalla completa i la part de sota no es veia).
  - **Professorat**: fora «Importa del Planificador» (les dades ja s'hi carreguen i «Actualitza les dades» les torna a llegir; les hores, del Currículum 2). Al Marc horari, les Aules i les Guàrdies es manté (és l'única manera de tornar a copiar les del Planificador).
  - **Distribució matèries**: una fila per **EC4** amb la seva **graella d'ocupació** (1r ESO A i 1r ESO B poden ser diferents) i les seves distribucions; una **codocència és una sola fila** (mateixa graella i distribució). `h2_mat` i `h2_dist` per clau d'EC3 (la de la 1a EC2 a la codocència); les graelles antigues per matèria es passen a cada EC4 en carregar (es desen en el format nou el primer cop).
  - **Coherència en desar** (Distribució matèries, Professorat i fitxa; avís al Desa del Taulell, que es pot desar igualment, i a l'exportació): les parts del Taulell (tisores) han de poder donar alguna de les distribucions permeses; cada bloc (simultani, codocència, hores B, optatives) i cada bloc entre nivells ha de tenir una distribució comuna; les graelles d'un bloc no poden fixar més franges que hores ni fixar on una altra S0 del bloc (o el seu docent) té prohibit; la graella d'una EC4 no pot tenir més fixes que hores ni fixar on el seu docent té prohibit.
  - **Fitxa (doble clic)**: el títol porta el docent; finestra més gran; Espais: selector estret i els **espais alternatius triats, per ordre de preferència** (▲▼✕ i «Afegeix…»), en comptes de la llista de totes les aules; les graelles i les distribucions són **les mateixes** de les pestanyes (Professorat i Distribució matèries) i es comproven abans de desar (la fitxa es queda oberta amb els errors).
  - **Esc** treu la selecció (Ctrl+clic); sense selecció, surt de la pantalla completa com sempre.
  - **Exporta per al motor**: format v2; cada sessió porta la `graella` de la seva EC4 i les distribucions `permeses` (amb les parts del Taulell); fora el bloc `materies`.
- Code.gs: acció `h2_dades`.

## PAS 161 (17/12/2026)

- **Planificador 2 · espai de les S0 d'un bloc**: una targeta del repositori deixada sobre una del Taulell feia el bloc simultani, però aquella S0 es quedava marcada «al repositori»: no mostrava l'espai i la fitxa deia que no en podia tenir. Ara les S0 d'un bloc són sempre on és el bloc (Taulell o repositori, i el seu itinerari); els blocs ja desats amb l'error es corregeixen en carregar (i queden bé en desar el Taulell).
- Proves e2e: prova 11 (69 comprovacions en total, totes correctes).

## PAS 162 (17/12/2026)

- **Planificador 2 · fitxa (doble clic) › Espais**: els **espais alternatius** són els **conjunts d'aules alternatives** definits a la pestanya **Aules** (secció 2), no la llista de totes les aules. Es trien per ordre de preferència (▲▼✕ i «Afegeix…»); cada conjunt mostra les seves aules. Si no n'hi ha cap, la fitxa diu on definir-los. `pos.alt` desa els ids dels conjunts (C1, C2…); els alternatius desats abans (ids d'aules) ja no compten i es poden tornar a triar com a conjunts.
- **Exporta per al motor**: versió 3; `conjunts` (els de la pestanya Aules) i, a cada S0, `alternatius` (ids dels conjunts, per ordre) i `alternatius_aules` (les seves aules, sense l'espai principal).
- Proves e2e: 72 comprovacions, totes correctes.

## PAS 163 (18/12/2026)

- **Sancions · permisos**: amb **edició** al mòdul Sancions ja es pot **sancionar** (crear, modificar, aplicar i registrar estats), a més de qui hi té administració i dels administradors de Control d'entrada o d'Amonestacions. La **signatura i el segell** de la direcció (botó Signatura) continuen sent **només de l'administració de Sancions**. Pensat per als coordinadors de nivell: edició a Sancions (amb els grups del seu nivell a l'equip, només el seu alumnat).
- Code.gs (`potSancionar_`), missatge de la finestra i ajuda (`gestioAjuda.json`: mòdul Sancions i guies de sancions). Per tornar a generar els manuals en PDF: `python3 lib/gestio/manual.py`.

## PAS 164 (18/12/2026)

- **Filtres de les graelles** (tots els mòduls amb graella: Sancions, Amonestacions, Control d'entrada, Alumnat…): el desplegable de valors (embut) sempre cap a la finestra **amb els botons** (Tots · Cap · Cancel·la · Accepta). S'obre a sota de l'embut o, si a sota no hi ha prou lloc i a sobre n'hi ha més, a sobre; la llista de valors s'escurça (amb barra de desplaçament) fins que hi cap tot, i es torna a col·locar si canvia la mida de la finestra. Abans s'obria sempre a sota amb la llista a 260 px i, si la finestra era baixa o la pàgina desplaçada, els botons quedaven fora.
- Proves e2e: `proves/e2e/filtres.cjs` (mòdul de graella simulat amb 42 grups; 4 mides de finestra i finestra baixa): 16 comprovacions correctes (amb el codi anterior, 5 errors).
- Cursos escolars (gestió a Sistema i traspàs de dades del Currículum 2, Desiderata 2, Planificador 2 i Editor): proposta al document de disseny, pendent de decisions; no s'ha fet cap canvi a les dades.

## PAS 165 (18/12/2026)

- **Cursos escolars als mòduls de planificació** (Currículum 2, Desiderata 2, Planificador 2 i Editor d'horaris). Decisions de Romà: un full de càlcul per curs; l'activació és el tancament de curs de l'ESO; qui imparteix què comença de zero; el Taulell del Planificador 2 es conserva.
  - **Registre**: config › `cursos` (JSON: curs, id i URL del full, origen, data, qui). El curs que ja hi havia (**2026-2027**) és «heretat»: les seves dades són on eren (base dels mòduls 2 —`GESTIO_MODULS2_DB` real/còpia, igual que abans— i l'horari de l'editor al nucli). **No s'ha mogut cap dada.** Mentre el registre és buit, el curs actual és l'heretat.
  - **Estat** (surt de config › curs): **actual** · **en preparació** (posterior) · **arxivat** (anterior; només lectura: el servidor rebutja les escriptures `c2_*`, `d2_*`, `h2_*` i de l'editor, error `curs_arxivat`).
  - **Selector «Curs»** a sota del títol dels quatre mòduls (al costat del nivell). Per defecte, el curs en preparació o, si no n'hi ha, l'actual; el navegador recorda el triat. Cada petició porta `curs_pla`; el servidor obre el full d'aquell curs (`ssModuls2_`, `ssHorari_`). La resta (signatura de Sancions, organigrama, càrrecs al Professorat, lectives a l'Ocupació, consulta d'horaris, substitucions) fa servir el curs actual. Canviar de curs amb canvis sense desar, avisa.
  - **Sistema › Cursos** (només direcció): llista, **Prepara el curs següent** (traspàs) i **Treu** (un curs en preparació; el full no s'esborra).
  - **Traspàs** (`preparaCursPla_`): full nou `gestio_planificacio_<curs>` a la carpeta del nucli amb còpia de `c2_materies`, `c2_agrupaments`, `c2_ec1_agr`, `c2_ec1`, `c2_ec2_esp`, `c2_ec2_codo`, `c2_ec3_esp`, `c2_grups_concrets`, `c2_carrecs` i `c2_tutors_grup`; `c2_ec4_prof`, `c2_des2` i `c2_hores_oferides`, només la capçalera; config: les claus `c2_*` i `h2_*` (Taulell, marc, aules, guàrdies, graella i distribució de cada EC4…) menys `h2_prof`, i `c2_fases` amb totes les fases obertes. L'horari de l'editor comença buit. Els identificadors no canvien. El curs d'origen no es toca.
  - **Tancament de curs de l'ESO** (= activació): abans d'avançar, el registre queda escrit; si el curs nou no s'havia preparat, se'n fa el traspàs (si falla, el tancament continua i el curs queda «sense full»: Sistema › Cursos › Prepara). El missatge del tancament ho diu. Desfer el tancament (`desfesTancament`) torna l'estat dels cursos sol (surt de config › curs).
  - **Ara** (desembre, preparant el 2026-2027, que és l'actual): no cal fer res; tot continua igual al curs 2026-2027. Quan toqui preparar el 2027-2028: Sistema › Cursos › Prepara el curs 2027-2028.
- Ajuda: Sistema (Cursos), Desiderata 2 i Editor d'horaris (selector «Curs»).
- Proves e2e: `proves/e2e/cursos.cjs` (servidor simulat amb cursos): 20 comprovacions correctes; Planificador 2 (72) i filtres (16), correctes.

## PAS 166 (18/12/2026)

- **Planificador 2 · Reunions i Regles** (pestanyes noves, entre Guàrdies i Distribució matèries): els mateixos editors del Planificador sobre una **còpia pròpia** (config › `h2_reunions` i `h2_regles`, a la base dels mòduls 2 del curs; acció `h2_desa` amb `reunions` / `regles`; `c2_dades` les torna). Mentre no se'n desen, són les del Planificador; «Importa del Planificador» les torna a copiar; Desa, Descarta i l'avís de canvis sense desar en canviar de secció, com a la resta.
  - **Reunions**: nom, hores, franja (del marc horari del Planificador 2) i docents. «**Proposa**» les fa a partir del **Currículum 2**: una per nivell amb les tutories (càrrec de tutoria del nivell i tutors/es dels grups concrets) i la coordinació de nivell (només si hi ha almenys dos docents).
  - **Regles**: les regles toves amb el seu pes i les opcionals obligatòries (Matemàtiques i el pati, màxim de forats, màxim de permanència), i la llista de les obligatòries del motor.
- **Exporta per al motor**: versió 4, amb `regles` (les toves i els pesos) i `reunions`; avisa dels errors de les reunions.
- En preparar un curs (Sistema › Cursos), les reunions i les regles es copien (claus `h2_*`).
- Proves e2e: prova 12 (Planificador 2: 84 comprovacions correctes).

## PAS 167 (18/12/2026)

- **Motor d'horaris i Planificador 2**: el generador d'horaris (repositori `generador-horaris`, pedaç `generador-horaris-pas167.patch`) ja llegeix el fitxer de **Exporta per al motor** del Planificador 2 (format `planificador2-motor`): abans deia «no és una exportació de GESTIO (format «horaris-dades»)». El converteix al model de sempre: valida, calcula i fa el fitxer per a l'editor com abans (vegeu-ne el README, secció «Planificador 2»).
- **Exporta per al motor**: versió 5, amb el curs, la demanda de **guàrdies**, i de cada docent l'especialitat, la jornada, les guàrdies i la clau de Clickedu; de cada sessió, l'especialitat (per a la regla de Matemàtiques i el pati). El motor també llegeix la versió 4.
- Proves e2e: Planificador 2, 84 correctes.

## PAS 169 (19/12/2026)

- **Cal fer, en aquest ordre**: (1) enganxar el `Code.gs` nou a l'Apps Script de GESTIO; (2) executar **`configura`** (afegeix els mòduls **Avisos** i **Butlletins** a la pestanya `moduls`; els fulls `avisos_gestio`, `avisos_vistos` i `butlletins` es creen sols el primer cop que es fan servir); (3) fer una **nova implementació**; (4) a **Administració del sistema › Equips i permisos**, donar **Butlletins · consulta** a l'equip del professorat i **administració** d'Avisos i Butlletins a qui els hagi de gestionar. Els admins globals ja hi tenen accés.
- **Funció de Netlify `gestio-api`**: hi faltaven les accions `h2_dades` (PAS 160) i `cursos_dades`, `cursos_prepara`, `cursos_treu` (PAS 165): en producció responien «acció desconeguda» (el Planificador 2 llegia amb el sistema antic i **Sistema › Cursos no funcionava**). Ara hi són, amb les d'Avisos i Butlletins. Nova prova `proves/e2e/accions.cjs`: comprova que cada acció de `gestio.js` és a la funció de Netlify i al `Code.gs`.
- **AVISOS** (mòdul nou, grup Administració): avisos interns breus (text amb enllaços `[text](https://…)` o l'adreça sola, i `**negreta**`). Surten a **tothom qui entra a GESTIO** (encara que no tingui cap permís a Avisos) en una **finestra flotant a dalt a la dreta**, i a la barra de dalt hi ha el botó **📣 n**. Cada avís té **No tornis a mostrar l'avís**: fins que no es marca, torna a sortir. **–** minimitza la finestra al botó 📣 (en aquesta pestanya). Avisos **puntuals** (des d'una data) o **periòdics** (uns dies de la setmana; cada setmana és una ocurrència nova), amb data final opcional, i actius o desactivats. Només l'administració del mòdul els gestiona: llista amb l'estat (Es mostra ara, Programat, Acabat, Desactivat), quantes persones l'han marcat, Edita, Desactiva i Esborra. Amb «Entra com a» no es desa cap marca.
- **BUTLLETINS** (mòdul nou, grup Comunicació, el primer de la portada): enllaços als butlletins del centre (document de Drive), per **curs escolar**. El professorat (consulta) veu els **publicats** del curs (selector, per defecte l'actual): el **darrer, destacat** a dalt; els anteriors, en targetes amb el color del mes. Per carregar de pressa: la llista de cada curs es guarda al navegador (surt de seguida i s'actualitza) i al servidor, a la memòria cau de l'script (6 h; es buida en desar). L'administració: alta, modificació, **Publica/Retira**, **Esborra** (el document de Drive no es toca) i **Avisa…**: crea o actualitza un avís del mòdul Avisos des del dia triat (per defecte, el **dilluns vinent**) fins al final del període del butlletí, amb l'enllaç. Retirar o esborrar un butlletí en desactiva l'avís.
- **Horaris · editor** (i la consulta d'Horaris): botó **⛶ Pantalla completa**, com al Planificador 2 (Esc per sortir; es recorda al navegador).
- **Sancions**: al camp **Mesura** de les finestres «Amonestacions lleus i sancions» i «Entrades i sancions», el valor **Mediació** (també a l'anàlisi i a l'exportació).
- Ajuda: tema comú «Avisos», mòduls Avisos i Butlletins, Pantalla completa a l'editor i Mediació a Sancions. **Manuals**: `python3 lib/gestio/manual.py` (surten `manual-avisos.pdf` i `manual-butlletins.pdf`).
- Proves: noves `proves/gas/` (simulador de l'Apps Script: provem les funcions **reals** del `Code.gs` a Node) i `proves/e2e/avisos.cjs`, que fa servir el `Code.gs` real com a servidor d'Avisos i Butlletins. Avisos i Butlletins (servidor) 45 correctes; e2e Avisos, Butlletins i pantalla completa 40; Planificador 2 84; Cursos 20; Filtres 16; accions 122 de 122.

## PAS 169b (19/12/2026)

- **Memòria cau del navegador**: el `gestio.js` i el `gestio.css` porten la versió de cada construcció del web (`?v=…`, `src/_data/build.js`). Abans, després d'un desplegament el navegador podia continuar fent servir el `gestio.js` antic: amb el `Code.gs` nou, el mòdul Avisos responia «modul_desconegut». Ara, cada desplegament (i cada vegada que s'arrenca `netlify dev`) obliga a baixar els fitxers nous.

## PAS 169c (19/12/2026)

- **Avisos** i **Butlletins** passen a la categoria **Ocult** (mòduls amagats, `IDS_AMAGATS_`) mentre es proven: només els veu el desenvolupador (propietat GESTIO_DESENVOLUPADOR), ni els admins globals ni «Entra com a». Els avisos de la finestra flotant, també només el desenvolupador. Els permisos de la matriu es conserven. Per mostrar-los a tothom qui hi tingui permís: **Administració del sistema › Mòduls ocults** (config › moduls_visibles), sense tocar el codi.

## PAS 169d (19/12/2026)

- **Administració del sistema › Mòduls ocults** (només el desenvolupador): ara hi surten **tots els mòduls**, els que estan en desenvolupament (mòduls 2) i tots els reals, agrupats com a la portada, cadascun amb **Ocult / 👁 Visible**. Abans només hi havia una llista fixa de mòduls amagats. Ocult = només el veu el desenvolupador; visible = el veu qui hi tingui permís a la matriu (i els admins globals). Es desa a config › `moduls_amagats` (mòduls reals) i `moduls_visibles` (mòduls en desenvolupament). Mentre no s'hi desa res, els amagats són els d'abans (i Avisos i Butlletins). **Administració del sistema** no s'hi pot amagar.
- **Avisos ocult**: els avisos de la finestra flotant només els veu el desenvolupador (per provar-los sense que surtin a ningú més). Quan es mostra Avisos, surten a tothom.

## PAS 170 (19/12/2026)

- **Currículum 2 › fase 4 (Especialitats)**: el tauler ocupa tota la superfície lliure, sigui quina sigui la mida de la pantalla: les columnes es reparteixen en les files que calguin amb l'amplada disponible (mínim 220 px cadascuna) i l'alçada es reparteix entre les files (mínim 240 px per fila; si no hi caben, amplada fixa i desplaçament horitzontal). Es torna a calcular en canviar la mida de la finestra o en obrir el repositori.
- **Currículum 2 › fase 7 (Grups concrets)**: ja es pot fer a **2n, 3r i 4t d'ESO** (abans, només 1r). El batxillerat, encara no.
- **Desiderata 2: sense «fases tancades»**. Les tres fases (Assignacions, Repartiment, Resum) s'obren i s'editen en qualsevol ordre: no cal haver marcat «Revisat» per repartir, el repartiment no es tanca (ja no hi ha «Tanca/Obre el repartiment») i el **resum** (i el seu PDF) es pot fer encara que el repartiment no sigui complet. El ✓ de cada fase només en diu l'estat (revisada, repartiment complet, desiderata tancada). L'única cosa que es tanca és la **desiderata sencera** (fase 3 · Tanca la desiderata; avisa si queden entitats sense docent i comprova la regla de les diversitats); tancada, les tres fases són de només consulta i es pot tornar a obrir. A la taula de la direcció (Currículum 2), els passos són «Assignacions revisades · Repartiment complet · Desiderata tancada».
- **Butlletins: data de publicació**. Al formulari, **Publicació**: Esborrany, Publicat ara o **Es publica el** dia triat. Programat, l'administració el veu amb l'etiqueta «Programat · dd/mm» i el professorat el veu a partir d'aquell dia (sense fer res més). **Avisa…** proposa per defecte el dia de publicació, i l'avís no pot sortir abans. Full `butlletins`: columna nova `data_publicacio` (s'afegeix sola).
- Proves: noves `proves/e2e/desiderata2.cjs` (Desiderata 2 sense fases tancades; Currículum 2 fase 4 a 1366×768 i 2560×1440; fase 7 de 2n d'ESO), 16 correctes. Avisos i Butlletins: servidor 62, e2e 49.

## PAS 171 (19/12/2026)

- **Currículum 2**: botó **Actualitza les dades** a la capçalera (torna a llegir la base, p. ex. després de canvis a Desiderata 2 o d'una altra persona). Si hi ha canvis sense desar, primer cal desar-los o desfer-los.
- **Planificador 2 › Blocs hores B** (per grup-classe, només les targetes d'hores B del Taulell):
  - 1 matèria: el G1 amb el G2 (si els fan docents diferents);
  - 2 o 3 matèries amb les mateixes hores B: blocs per parelles, el G1 d'una matèria amb el G2 d'una altra, sense deixar-se'n cap (rotació: Anglès G1 + Experimentals G2, Experimentals G1 + Tecnologia G2, Tecnologia G1 + Anglès G2); cada parella amb docents diferents;
  - 4 matèries o més, hores B diferents, parts o cap rotació possible: un **itinerari per subgrup** («3r ESO A · G1» amb els G1 de totes les matèries, «3r ESO A · G2» amb els G2), **vinculats**. El generador hi posa les hores B alhora lliurement.
  - El número de subgrup es llegeix del nom de l'agrupament (G1, G2…: «1ESOA-G1», «G1-A-B», «2n ESO A G1»).
- **Generador** (generador-horaris-pas171.patch): un subgrup per itinerari i grup-classe (si dos itineraris tenen el mateix nom, s'hi afegeix el grup-classe). Els vincles entre itineraris d'un mateix grup-classe ja no donen avís (van alhora perquè l'alumnat no pot tenir forats); avís si no tenen les mateixes hores. Els vincles entre grups-classe diferents encara no s'apliquen.
- Proves: `proves/e2e/blocsb.cjs` (15) i `tests/test_itineraris_hb.py` al generador (4).

## PAS 172 (19/12/2026)

- **Planificador 2 · selecció com a tot arreu**: **Ctrl+clic** (Cmd+clic al Mac) afegeix o treu una targeta; **Maj+clic** selecciona totes les targetes entre l'última clicada i aquesta (del mateix lloc: Taulell o repositori) i les afegeix a la selecció.
- **Espais…** (abans «Espai…») de la selecció: espai (per defecte «no el canviïs») i **espais alternatius** (conjunts d'aules alternatives) amb cinc opcions: no els canviïs, afegeix els marcats (al final), posa només els marcats (per aquest ordre), treu els marcats, treu-los tots. Els blocs simultanis no en canvien; les codocències, sí.
- Proves: `proves/e2e/blocsb.cjs` (24); `planificador2.cjs` fa servir Ctrl+clic.

## PAS 173 (19/12/2026)

- **Planificador 2 · hover de l'espai** d'una targeta: diu l'espai i els espais alternatius per ordre, cada conjunt amb les seves aules (o «Sense espais alternatius»). El «+N» també surt si hi ha alternatius sense espai.
- **Exporta per al motor · hores per grup-classe** (`horesGrupsH2`): es compten com les comptarà el motor (cada S0 ocupa els seus grups-classe; un bloc, una vegada; els itineraris, el més llarg), però la **codocència sense bloc** (les dues S0 d'una EC1 amb «docents a l'aula» = 2) ara compta **una sola vegada** (abans, dues). Si no quadra amb les franges lectives, l'avís detalla d'on surten les hores (grup sencer, blocs, codocència, itineraris, hores B / diversitat / optatives sense bloc) i, si en sobren i hi ha subgrups sense bloc, recorda que cal ajuntar-los en blocs: el motor posa cada subgrup sense bloc ocupant el grup-classe sencer.
- Proves: `proves/e2e/blocsb.cjs` (31).

## PAS 174 (19/12/2026)

- **Planificador 2 · Exporta per al motor**: primer es trien els **nivells** (casella «Tots els nivells» i una per nivell; per defecte, el nivell obert; recorda l'última tria a `localStorage gs_h2_exp_nivs`). Cada nivell aporta les seves S0, relacions, itineraris, vincles i blocs entre nivells (una sola vegada); docents, reunions, guàrdies, marc i aules són comuns. `filtre`: `{ nivell: '' si són tots, si no «1r ESO, 2n ESO»; nivells: [...]; tots; especialitat }`. Amb tots els nivells, el motor aplica la regla «cada docent fa classe cada dia». Fitxer `planificador2-motor-<nivells|tots>-AAAA-MM-DD.json`.
- Correcció: l'`itinerari` de cada S0 s'exporta amb el nivell (`1r ESO|i3`), com els itineraris; abans el motor no el reconeixia.
- **Últim nivell**: el Planificador 2 recorda el nivell en què treballàveu (`localStorage gs_h2_niv`), també en tornar a carregar la pàgina.
- **Generador** (generador-horaris-pas174.patch; aplicar amb `git am --keep-cr`): les hores d'un grup repartit en diverses S0 (parts de les tisores en blocs diferents, o un agrupament de diversitat amb dos docents alhora) són la suma de les seves S0: ja no surt «les parts sumen 6 h i en calen 3». **Executable**: `Crea l'executable.bat` fa `Motor-horaris.exe` (PyInstaller) a la carpeta del generador.
- Proves: `proves/e2e/blocsb.cjs` (42); al generador, `tests/test_parts_grup.py`.

## PAS 175 (19/12/2026)

- **Planificador 2 · codocència dins d'un bloc simultani** (p. ex. Castellà (div.) LS2-CD-DIV amb dos docents a la mateixa aula, alhora que LS2-C i LS2-D). Abans, en fer el bloc simultani amb una codocència seleccionada, la codocència es desfeia i els dos docents quedaven com dues S0 independents (dues aules). Ara la codocència es manté sencera dins del bloc: una sola fila marcada «Codocència», amb els dos docents i un sol espai (doble clic per canviar-lo). Els altres blocs seleccionats es continuen desfent.
- **Exportació**: la sessió del bloc porta `codocencia: [sessió de cada docent]`; el generador (generador-horaris-pas175.patch) en fa una codocència (una sola sessió amb els dos docents i una aula) a la mateixa hora que la resta del bloc. A l'editor surt com una sola targeta.
- Els blocs fets abans d'aquest pas amb la codocència desfeta s'han de refer: ✕ al bloc, Codocència amb les dues S0 i, després, Bloc simultani amb la codocència i la resta.
- Proves: `proves/e2e/blocsb.cjs` (49); al generador, `tests/test_codo_en_bloc.py`.

## PAS 175b (19/12/2026)

- Correcció del PAS 175: la codocència tampoc es desfà quan el bloc simultani es fa **arrossegant** (una codocència sobre una targeta, una targeta sobre una codocència o una codocència sobre un bloc). Abans només funcionava amb la selecció i el botó «Bloc simultani».
- Proves: `proves/e2e/blocsb.cjs` (55).

## PAS 176 (20/12/2026)

- **Forats** (editor d'horaris, `foratsDiaHE`; el mateix comptatge que el generador, `horaris/forats.py`): forat = franja lectiva lliure entre la primera i la darrera ocupació del dia, també les guàrdies de pati i de biblioteca; l'esbarjo lliure no compta. **Mitja hora de descans**: per cada guàrdia d'esbarjo amb **ocupació real** (classe, guàrdia o reunió; no reducció) abans i després aquell dia, si alguna franja del costat de l'esbarjo és lliure, es resta **mig forat una sola vegada** (abans, mig forat per cada costat: dues franges lliures al costat d'una guàrdia comptaven 1 en lloc d'1,5). Si abans o després no hi ha ocupació real, el forat compta sencer.
- **Per què hi havia docents amb més forats que el màxim obligatori**: el generador només comptava les franges lectives (sense l'esbarjo): un docent amb guàrdia de pati i classe a 6a hora no tenia forats per al motor, però sí a l'editor. Ara el motor, la comprovació final i l'editor compten igual i el màxim es compleix amb aquest comptatge.
- **Regles · Mitja hora de descans** (casella; obligatòria si està activa; `regles.toves.mitja_hora_descans_actiu`): amb guàrdia de pati o de biblioteca, no hi pot haver ocupació real just abans i just després de l'esbarjo alhora. Code.gs: `REGLES_PER_DEFECTE`, `horarisReglesDesa_`, `reglesMotor_`.
- **Planificador 2 · Sessions lectives · 5 fases** (Espais · Blocs i codocències · Dies · Itineraris · Exportació): es pot anar a qualsevol; cada fase explica què cal fer, ressalta les seves eines i, si es pot saber, en diu l'estat (sense espai, sense bloc, relacions, itineraris). Recorda la fase (`localStorage gs_h2_fase`).
- **Generador** (generador-horaris-pas176.patch): interfície nova (capçalera blava, pestanyes en píndola, botons com GESTIO), s'obre maximitzada; a l'informe final, les targetes més difícils de col·locar; forats i mitja hora de descans al motor i a la comprovació; el validador llista les obligatòries opcionals actives. Cal refer l'executable (`Crea l'executable.bat`).
- Proves: `proves/e2e/blocsb.cjs` (66); al generador, `tests/test_forats_descans.py` (7). Comptatge JS = Python en 3.000 casos aleatoris.

## PAS 177 (20/12/2026)

- **Regles · Classe cada dia** (dues caselles; per defecte, actives i obligatòries): **Jornada sencera: classe cada dia** (`classe_cada_dia_sencera`) i **Tot el professorat: classe cada dia** que és al centre (`classe_cada_dia_tots`; jornada reduïda, fins a dos dies del tot lliures). Guàrdies, reunions i reduccions no compten. Code.gs: `REGLES_PER_DEFECTE`, `horarisReglesDesa_`, `reglesMotor_` (substitueixen l'antiga `docencia_cada_dia` fixa).
- **Per què hi havia docents amb un dia sense classe**: l'exportació era només de 2n ESO i, amb un sol nivell, el generador desactivava la regla per a tothom. Ara, amb uns quants nivells, s'aplica al professorat que hi té totes les classes (les hores exportades arriben a les hores assignades del Currículum 2: `regles.docencia_cada_dia_docents`); amb tots els nivells, a tothom. La comprovació final del generador també la revisa.
- **Regles · PDF de les regles**: botó al costat de «Regles obligatòries»; les obligatòries (fixes + opcionals actives) i les toves (pes, activa), amb el logo, en una pestanya nova. La llista es calcula al client amb les caselles d'ara (`reglesAplicadesHor`), també abans de desar.
- **Editor · assistent de moviments**: s'obre de seguida («Cercant solucions…») i la cerca es fa un sol cop (abans, a cada clic d'una solució o d'un pas); índexs per docent i per relació, ocupació incremental (només les franges de les unitats mogudes) i el «falta un dia» de partida en memòria; en una guàrdia que falta, primer les guàrdies que hi poden anar sense xocar; com a molt 5 s (abans 8). Amb un horari de 1.220 hores, les mateixes solucions entre 2 i 5 vegades més de pressa.
- Proves: `proves/e2e/editor.cjs` (7, horari inventat `proves/e2e/horari-inventat.json`), `proves/e2e/blocsb.cjs` (73), `proves/forats.cjs` (10); al generador, `tests/test_classe_cada_dia.py`. L'entorn e2e serveix jsPDF i autoTable locals si hi són.

## PAS 177b (20/12/2026)

- **Regles**: la taula de pesos ocupa l'amplada (fins a 1.100 px; classe `gs-hor__pesos`) i tota la pestanya fa servir la mateixa lletra (.9rem; els aclariments en gris, .82rem). Cada regla opcional té la seva caixa (abans, les del PAS 176/177 quedaven dins la de Matemàtiques i el pati).
- **Guàrdia de pati (tova) i Mitja hora de descans (obligatòria)** són compatibles: la tova penalitza cada costat de l'esbarjo ocupat (també amb una reducció); l'obligatòria només prohibeix ocupació real als dos costats alhora. El text de la tova ho explica.

## PAS 178 (20/12/2026)

Planificador 2 · Sessions lectives:
- **Avisos dins la pantalla i comprovació prèvia** (`avisosNivH2`): sense passar pel generador, per fases i per grup-classe. 1 · targetes sense espai (també dins dels blocs); 2 · hores B / diversitat / optatives sense bloc, codocències sense «Codocència» o desfetes dins d'un bloc, hores de cada grup-classe respecte a les franges lectives; 3 · «en dies diferents» i «el mateix dia» alhora; 4 · itineraris buits, vinculats amb hores diferents, vincles entre grups-classe diferents; 5 · sense docent, targetes al repositori. Cada fase en mostra el nombre (vermell), la llista surt sota l'explicació de la fase (plegable, agrupada per grup-classe) i cada grup-classe del Taulell porta «⚠ n» amb els avisos de la fase (al passar-hi per sobre).
- **Desament automàtic** (casella «Desa automàticament», per defecte activada; `localStorage gs_h2_autodesa`): 2,5 s després de cada canvi del Taulell es desa sol, sense repintar («Desat sol a les hh:mm»). Si hi ha canvis en canviar de nivell o de secció, es desen i es continua (sense l'avís). Desactivada, tot és com abans (avís en sortir, en canviar de nivell o de secció).
- **Plantilles per nivell**: «⇩ Plantilla» desa en un fitxer el Taulell del nivell (blocs, codocències, parts, itineraris, vincles, relacions de dies i espais) amb cada S0 identificada per **matèria · agrupament · subgrup** (no pels identificadors del curs, que canvien cada any); «⇧ Aplica una plantilla…» la tradueix a les S0 d'aquest nivell, en mostra el resum (les S0 que no hi són, les noves) i, confirmada, substitueix el Taulell (es pot desfer). Els espais i conjunts que ja no existeixen es descarten.
- Proves: `proves/e2e/blocsb.cjs` (100).

## PAS 179 (20/12/2026)

Planificador 2 · Sessions lectives · capçalera compacta (el Taulell comença ~100 px més amunt: 128 px des de les seccions, abans 229):
- Fila 1: seccions + **fases** (compactes, sense subtítol; el detall en passar-hi per sobre) + Esquema, pantalla completa (⛶) i actualitza (⟳) com a icones.
- Fila 2: explicació de la fase + avisos («⚠ n avisos en aquesta fase», plegats; oberts, la llista flota sobre el Taulell) + **comptadors**.
- Fila 3: **nivells** + especialitat + Buida repositori + menús «Blocs automàtics ▾» (codocència, hores B, optatives) i «Plantilla ▾» (desa / aplica) + Exporta + ↶ ↷ + «Desa sol» + Desa.
- Proves: `proves/e2e/blocsb.cjs` (108).

## PAS 180 (21/12/2026)

- **Adreça del Planificador 2**: `gestio/#planificador2` (el mòdul continua sent `horaris2` per dins: permisos, dades i Code.gs no canvien). L'adreça antiga `#horaris2` encara funciona i passa sola a `#planificador2`; la rajola de la portada ja hi enllaça (`HASH_MODUL` / `hashModul` a `gestio.js`).
- **Currículum 2, Desiderata 2 i Horaris · editor amb els criteris del Planificador 2**: pantalla completa **⛶** i actualitza **⟳** com a icones (el nom en passar-hi el ratolí); a l'editor, **↶** (Desfés) també com a icona i amb **Ctrl+Z**; «Desfés» de Currículum 2 i Desiderata 2 (que llença tots els canvis sense desar) ara es diu **Descarta**.
- **Desa sol** comú (`AUTO_GS`, `botoAutoGs`, `lligaAutoGs`): si hi ha canvis sense desar i fa 2,5 s que no es toca el mòdul, es prem el botó «Desa» de la pantalla (amb les mateixes comprovacions); un intent per tanda de canvis; mai amb un diàleg obert o escrivint en un camp. Es recorda per mòdul (`localStorage gs_autodesa_<mòdul>`): activat per defecte a Currículum 2 i Desiderata 2, desactivat a l'editor d'horaris (l'horari el veu tothom).
- L'editor no té «Refés» (només desfà); el Planificador 2 manté el seu «Desa sol» (PAS 178).
- Proves: `proves/e2e/capcaleres.cjs` (18).

## PAS 181 (21/12/2026)

- **Amonestacions › Compactar alumnat** (casella entre «Informes setmanals» i «Actualitza»; per a qui no administra, al mateix lloc de la barra): una fila per alumne/a, la de la darrera amonestació del **Període**, amb un comptador (nombre d'amonestacions del període; s'explica en passar-hi el ratolí). És un filtre de la graella (`compactaAmon`, `S.amonComp`); es recorda al navegador (`gestio|amon_compacte`).
- **Amonestació múltiple**: a «Nova amonestació» s'hi poden posar diversos alumnes (xips, un darrere l'altre). Una sola crida `amonestacio_nova` amb `id_alumnes` (màx. 30): el Code.gs fa una amonestació lleu a cadascun amb el mateix contingut, cadascuna amb el seu codi; els PDF es fan en segon pla un darrere l'altre. Amb un sol alumne, com sempre.
- **Mòdul REVISTA** (grup Comunicació): text de presentació i enllaços als números en PDF (alta, baixa, consulta i modificació; edició a partir del nivell «edició»). Fulls nous al nucli: `revista` i `revista_text` (es creen sols). Accions `revista_dades`, `revista_desa`, `revista_esborra`, `revista_text_desa` (gestio-api.mjs i Code.gs).
- **Web · Projectes › Revista Joanmi** (`projectes-revista-joanmi.html`, també `es/` i `en/`; menú de Projectes): text i enllaços publicats automàticament des de GESTIO (`/api/gestio-publics?quin=revista`, 5 minuts de memòria cau). Plantilla `_includes/revista.njk`, `assets/js/revista.js`, `assets/css/revista.css`.
- **Cal**: publicar el Code.gs (PAS 181) i executar **configura** una vegada (afegeix el mòdul Revista a la pestanya `moduls`); després, donar el permís d'edició del mòdul a l'equip que fa la revista (Administració del sistema).
- Proves: `proves/gas/revista-amonestacions.cjs` (28) i `proves/e2e/revista.cjs` (42; la pàgina pública necessita `nunjucks`).

## PAS 182 (21/12/2026)

- **Amonestacions › Compactar alumnat**: el doble clic obre la finestra de l'alumne/a amb **totes** les seves amonestacions del període (i nivell), no només la de la fila compactada (`S.amonBase`).
- **Revista**: text de presentació proposat (per enganxar a GESTIO › Revista › Text de presentació) a `claude/canvis-2026-12-21-pas-182.md` del projecte.
- Proves: `proves/e2e/revista.cjs` (43).

## PAS 182b (21/12/2026)

- La revista es diu **Revista MésJoanmi** (menú de Projectes, títol i capçalera de la pàgina, GESTIO, ajuda i descripció del mòdul). L'adreça de la pàgina no canvia: `projectes-revista-joanmi.html`.
- Code.gs (PAS 182b): la descripció del mòdul Revista; si ja s'havia executat «configura» amb el PAS 181, tornar-lo a executar posa la descripció nova.

## PAS 182c (21/12/2026)

- L'adreça de la pàgina de la revista és **`projectes-revista-mesjoanmi.html`** (també `es/` i `en/`; abans `projectes-revista-joanmi.html`): fitxers de pàgina, menú de Projectes (base.njk), botó «Veure al web» de GESTIO i proves. El Code.gs no canvia.

## PAS 183 (22/12/2026)

- **Planificador 2 › Blocs automàtics ▾ › Parelles d'hores B…** (assistent): per a cada grup-classe del nivell amb un nombre parell de matèries d'hores B (un G1 i un G2 de cada una, les mateixes hores), totes les maneres d'aparellar-les (amb 4 matèries, 3), amb:
  - **impossibles** (✗): el mateix docent a les dues meitats d'un bloc, la mateixa aula alhora, cap dia possible, o més hores A de les que caben fora del dia de la parella;
  - **dies possibles** de cada parella segons les franges prohibides dels docents (avís si en queden 1 o 2) i hores A justes (avís);
  - la **recomanada** (més dies possibles, menys avisos; desempat: menys franges no preferents), triada per defecte; «La mateixa a tots els grups» (si tenen les mateixes matèries) i «No canviïs res d'aquest grup».
- **Munta les parelles**: per a cada parella X + Y, dos blocs «Hores B» (X G1 + Y G2 i Y G1 + X G2) amb la relació «el mateix dia». Desfà abans els blocs «Hores B» i els itineraris automàtics G1/G2 (PAS 171) d'aquelles S0; les que són en blocs fets a mà, en altres itineraris o al repositori no es toquen (s'hi diu). Un sol ↶ ho desfà tot.
- Funcions: `grupsHoresBH2`, `avaluaParellesH2`, `aparellamentsH2`, `assistentParellesBH2`, `muntaParellesH2`. Sense ajuda (mòdul de desenvolupament amagat).
- Proves: `proves/e2e/parellesb.cjs` (24).

## PAS 184 (23/12/2026)

- **Planificador 2**: «Distribució matèries» ja no és una pestanya: és la **fase 1 de Sessions lectives** (és la distribució horària de les sessions lectives). Les fases del Taulell passen a ser 2 Espais · 3 Blocs i codocències · 4 Dies · 5 Itineraris · 6 Exportació (per dins, `S.h2.fase` continua sent 1–5; la fase 1 és `data-n="0"`, que obre `S.h2.tab = 'materies'` amb la pestanya «Sessions lectives» marcada). La fase recordada (`gs_h2_fase`) és sempre una del Taulell.
- **Generador (patch a part, `generador-horaris-pas184.patch`)**: a la validació, si les aules d'un tipus (p. ex. desdoblament) no hi caben, ara és un **avís** quan el que sobra cap a les aules ordinàries lliures («calen 73 h i n'hi ha 60; 13 h aniran a les alternatives o a una aula ordinària lliure»), perquè el motor reparteix les aules al final i fa servir una ordinària lliure. Error només si no hi caben ni així (aules ordinàries: franges − les seves hores − les sessions sense aula preferent).
- Proves: `blocsb.cjs` (110) i `planificador2.cjs` (84) adaptades; generador: `test_aules_de_tipus_que_sobren_a_les_ordinaries` (100 proves).

## PAS 185 (23/12/2026)

- **Planificador 2 › espais alternatius**: a més dels conjunts d'aules alternatives, ara es pot posar **una aula sola** (p. ex. l'aula del grup, A31, per a les hores B). A `pos.alt`, una aula sola és `a:<id de l'aula>` (`altsH2`, `altInfoH2`, `opcionsAltH2`).
  - Fitxa (doble clic › Espais): el desplegable té dos grups, «Conjunts d'aules alternatives» i «Una aula»; a la llista, l'aula surt com a «una sola aula».
  - «Espais…» (selecció): sota els conjunts, «Aules soltes» (plegat) amb una casella per aula.
  - Hover de l'espai, exportació (`alternatius_aules`, per ordre, sense repetir l'espai) i plantilles (PAS 178) també les tenen en compte. El generador no canvia.
- Proves: `blocsb.cjs` (116, prova 6b nova) i `planificador2.cjs` (85).

## PAS 186 (23/12/2026)

- **Mòduls nous DESTACATS i NOTÍCIES** (grup Comunicació): alta, baixa, consulta i modificació (edició a partir del nivell «edició»). Fulls nous al nucli: `destacats` i `noticies` (es creen sols). Accions `destacats_dades|desa|esborra` i `noticies_dades|desa|esborra` (Code.gs: `webDades_`, `webAccio_`, `webPublics_`, `WEB_`).
  - Destacats: data, «fins a» (opcional), títol i text en català i, opcionalment, castellà i anglès (si no n'hi ha, es mostra el català).
  - Notícies: data, títol, text (en català) i imatge (https, opcional).
  - Data futura = programat (es publica aquell dia); «fins a» passat = retirat. El text: paràgrafs, línies «- » (llista), **negreta** i [text](https://…); al web s'escapa tot (cap HTML de GESTIO).
- **Web**: la portada (`index.html`, `es/`, `en/`) i la pàgina Notícies (`noticies.html`, `es/`, `en/`) llegeixen `/api/gestio-publics?quin=destacats|noticies` (memòria cau: 5 min a Netlify, 1 h com a molt a l'Apps Script, i es buida en desar). Portada: 2 destacats i 4 notícies. Fora: `destacats-data.njk`, `_data/destacats.json`, `noticies-data.njk` i `_data/noticies.js` (Sanity ja no es fa servir; les dependències de Sanity del package.json es poden treure més endavant).
- **Contingut inicial** (`webInicial_`, des de `configura`, una sola vegada): destacats «Benvinguts i benvingudes al nou web» i «Reunió de famílies» (fins al 20/1/2027), en ca/es/en, i la notícia «Inici de classes (després de Nadal)». Les notícies de Sanity ja no surten.
- **Cal, en aquest ordre**: publicar el Code.gs (PAS 186), executar **configura** (crea els mòduls, els fulls i el contingut inicial) i, després, `git am` + push del web (si es fa al revés, la portada diu «No s'han pogut carregar…» fins que el Code.gs estigui publicat).
- Proves: `proves/gas/destacats-noticies.cjs` (19) i `proves/e2e/web.cjs` (32: GESTIO i les 6 pàgines del web amb el seu pageScript).

## PAS 186b (23/12/2026)

- **Error del PAS 186**: l'acció `destacats_desa` ja existia (PAS 85: l'estrella ★ de la portada de GESTIO, els mòduls destacats de cada persona). En desar un destacat del web, el Code.gs feia aquella acció: el destacat no es desava, la pantalla quedava buida i **la llista de mòduls destacats (★) de qui desava quedava buida**. Ara les accions dels mòduls del web són `destacatsweb_dades|desa|esborra` i `noticiesweb_dades|desa|esborra` (`webQ_`).
- **Previsualització** (Destacats i Notícies): el títol i el text del camp que s'edita, també de les traduccions (castellà i anglès), amb un sol escoltador (`previWeb`).
- Proves: `web.cjs` (36) i `destacats-noticies.cjs` (19).

## PAS 186c (23/12/2026)

- **Formulari de Destacats i Notícies**: dues columnes. A l'esquerra, els camps; a la dreta, sempre a la vista, la **previsualització** com una targeta del web (data en l'idioma, títol, text i, a les notícies, la imatge). Es refresca en escriure al títol o al text (també les traduccions: mostra l'idioma del darrer camp editat), en canviar la data o la imatge (`previWeb`, `refrescaPreviWeb`). Abans, la previsualització quedava sota les traduccions, separada del seu títol.
- Les ajudes dels camps (data, «fins a», imatge) ja no es munten sobre els camps (classe pròpia `gs-web__camp`).

## PAS 187 (23/12/2026)

- **Domini propi**: el web és a **institutjoanmiro.cat** (l'adreça antiga, institutjoanmiro.netlify.app, hi redirigeix). Canvien les adreces que encara deien netlify.app:
  - ajuda de GESTIO (`gestioAjuda.json`: «Obriu institutjoanmiro.cat/gestio…»);
  - guia de criteris de PROGRAMACIONS (`lib/guies/guia_criteris.py`, cal regenerar el PDF) i `LEGIR_PROGRAMACIONS.md`;
  - Code.gs: el logo dels PDF (`logo_pdf`; «configura» canvia també el valor del full config si encara era l'antic) — Code.gs línia 1 PAS 187;
  - `Rebuts.gs` (la resposta «traslladat» apunta a institutjoanmiro.cat/gestio/) i un comentari de `procesa-contacte.js`.
- El sitemap i el robots.txt ja feien servir https://institutjoanmiro.cat. A Google Cloud (client OAuth de GESTIO) ja hi ha els orígens https://institutjoanmiro.cat i https://www.institutjoanmiro.cat.

## PAS 188 (23/12/2026)
- **Currículum 2: 8 fases.** La fase 2 (Agrupaments) es parteix en dues:
  - **Fase 2 · Agrupaments**: l'antiga «⚙ Configuració» (grups-classe, subgrups, Buit i ESO-BAT de cada nivell; `pintaAgrC2`). Es tanca amb `c2ValidaAgr_`.
  - **Fase 3 · Matèria-Agrupament**: les antigues associacions EC1 (`pintaEc1C2`, «Genera agrupaments», repositori). Es tanca amb `c2ValidaEc1_`.
  - Les altres es desplacen: 4 Codocències, 5 Especialitats, 6 Hores lectives i càrrecs, 7 Tauler de repartiment («Valida i tanca», tancament provisional), 8 Grups concrets.
- Code.gs: `C2_FASES_` = 1…8 i `C2_F_` (número de cada fase per nom: mat, agr, ec1, codo, esp, ofe, rep, g7), que fan servir `c2_fase`, les accions de desar (`c2_agrupaments_desa` → 2, `c2_ec1_desa` → 3…), `c2Tanca6_` i la Desiderata 2 (cal la 6 tancada i la 7 oberta).
- Migració de l'estat (`c2Fases_`, v 142 → 188): la 2 i la 3 noves prenen l'estat de l'antiga 2; les antigues 3…7 passen a 4…8. Code.gs línia 1 PAS 188.
- gestio.js: `NOM_FASES_C2`, `FETES_C2`, sense el botó «⚙ Configuració» ni la vista `v2`; avisos d'espera, textos i Desiderata 2 renumerats; **Esquema** (fases, SVG amb la fase 2 nova i el Taulell del Planificador 2 a part, entitats enniuades i decisions) actualitzat.
- Proves: `proves/e2e/desiderata2.cjs` (+ prova 3: 8 fases i Esquema; captura `c2-esquema-8fases.png`), `proves/gas/c2-fases.cjs` (migració).

## PAS 190 (23/12/2026)
- **Grup mixt entre nivells**: alumnat de grups-classe de nivells diferents (p. ex. part de 1r ESO A i part de 2n ESO C) que fa unes matèries **pròpies** junt, amb un docent per matèria. Guies: «Currículum 2 · Grup mixt entre nivells.docx» i «Planificador 2 · Grup mixt entre nivells.docx».
- **Currículum 2**:
  - fase 1: les matèries del grup mixt, al nivell ESO-BAT (una per matèria; un docent i les hores una vegada);
  - fase 2: un subgrup ESO-BAT pot dir de quins grups-classe surt l'alumnat, de **qualsevol nivell** («1r ESO A», «2n ESO C»). Code.gs: `c2PartGcMixt_`, `c2GcMixt_` (normalitza «nivell + lletra»), `c2ValidaAgr_` (el grup-classe ha d'existir) i `c2_agrupaments_desa` (no passa a majúscules els de l'ESO-BAT). Client: la finestra del subgrup ofereix els grups-classe de tots els nivells; reanomenar o esborrar un grup-classe també els canvia als grups mixtos. Helpers `gcMixtC2`, `esMixtC2`, `nivsMixtC2`, `lletresMixtC2`;
  - fase 3: les EC1 de les matèries del grup mixt, al subgrup (ja funcionava).
- **Planificador 2**:
  - `itemsMixtH2`: les EC3 del grup mixt surten a tots els nivells dels seus grups-classe (`x.mixt`: agr, niv, de, propi, nivs). Al primer nivell s'editen i s'exporten; als altres són **còpia** (`mirallH2`: sense eines, no s'arrosseguen ni se seleccionen, doble clic avisa; l'espai és el del primer nivell).
  - `netejaH2`: un **itinerari automàtic** `mx-<subgrup>` per nivell (lletres d'aquell nivell) amb les targetes del grup mixt; no s'elimina, ni s'ajunta, ni es vincula; no s'hi poden posar altres targetes ni treure'n les seves.
  - Avisos (fase Itineraris): cal un itinerari amb la resta de cada grup-classe, i amb les mateixes hores que el del grup mixt. Blocs automàtics: el grup mixt només entra a «Blocs codocència».
  - Exportació: cada S0 del grup mixt una sola vegada, amb `mixt: {nom, grups_classe, itineraris}`; els itineraris porten `mixt`. Avís si no s'exporten tots els nivells del grup.
- **Generador** (`generador-horaris-pas190.patch`): `planificador2.py` converteix el grup mixt en una assignació amb els grups-classe dels dos nivells i un subgrup «Grup mixt · …» que només ocupa l'itinerari del grup mixt de cada grup-classe (com un subgrup amb `itineraris` del PAS 76); `_sg_itin` (un subgrup per itinerari i grup-classe). Prova `tests/test_grup_mixt.py` (4).
- Proves: `proves/e2e/grupmixt.cjs` (14), `proves/gas/grup-mixt.cjs` (5). Esquema del Currículum 2: decisió «Grup mixt entre nivells».

## PAS 191 (24/12/2026)
- **Currículum 2 · fase 5 (Especialitats):** una EC3 sense dividir (una sola part) pren sempre les hores de l'EC2, és a dir, les de la fase 3, que surten de la fase 1 (`c2Llegeix_`). Abans conservava les hores desades: si després es canviaven les hores de la matèria, sortia «les parts sumen 2 h i l'agrupament en té 1» i s'havia de trossejar la targeta per arreglar-ho. Només les parts fetes amb ✂ conserven les seves hores.
- Text de l'avís (`c2ValidaEc3_`): «les parts (✂) sumen X h i la matèria en té Y (fases 1 i 3)».
- En carregar, les targetes ja surten bé; en desar la fase 5 queden bé al full. Code.gs línia 1 PAS 191.
- Prova `proves/gas/c2-hores-ec3.cjs` (3). `proves/gas/gas.cjs` exporta també `ss`.

## PAS 192 (24/12/2026) · pas 191 del document
- **Planificador 2 · Distribució matèries:** el desplegable de nivell té també **ESO-BAT** (`nivsDistH2`) quan hi ha matèries multinivell amb EC3. S'hi poden definir les distribucions permeses i la graella d'ocupació, com a qualsevol altre nivell (`itemsEsoBatH2`, `filesDistH2('ESO-BAT')`). Les del **grup mixt** s'exporten amb aquesta distribució i aquesta graella (la clau és la mateixa EC4); les altres (Acollida, Atenció individual…) no van al Taulell. `itemsMixtH2` ara surt d'`itemsEsoBatH2`.
- Guia «Planificador 2 · Grup mixt entre nivells.docx»: nou apartat 1 (Distribució matèries, nivell ESO-BAT).
- Prova `proves/e2e/grupmixt.cjs` (+ prova 3: 18 en total).
- Fotos i Sanity: el que encara depèn de Sanity és només la secció **Fotos** (`src/_data/fotos.js`, `fotos-data.njk`, `@sanity/client`, `@sanity/image-url`, variables SANITY_* de Netlify, el webhook de Sanity cap a Netlify i la línia de Sanity a la política de privacitat). Proposta d'un mòdul Fotos de GESTIO al resum del pas.

## PAS 193 (24/12/2026) · Mòdul Fotos i adeu a Sanity
- **Mòdul Fotos** (Comunicació): àlbums amb data, títol (ca, i si voleu es/en), adreça (`slug`), portada, estat (esborrany/publicat) i fotos.
  - Fulls `fotos_albums` (ALB-0001) i `fotos` (FOT-00001: `id_album`, `gran`, `mini`, `ordre`, `origen`). Els números no es reaprofiten (`seq_<full>` a les propietats).
  - El navegador redueix cada foto abans de pujar-la (`reduiFot`): gran (costat llarg ≤ 1800 px, JPEG 0,85) i mini (480×480 retallada, JPEG 0,8). Una crida `fotos_puja` per foto.
  - Les fotos es desen a Drive: config › `carpeta_fotos` (en blanc, «GESTIO · Fotos» a l'arrel). La carpeta **no** es comparteix.
  - Accions: `fotos_dades`, `fotos_album` (miniatures en base64 per a l'editor), `fotos_album_desa`, `fotos_album_esborra`, `fotos_puja`, `fotos_foto_esborra`, `fotos_ordre`, `fotos_portada`, `fotos_importa`. Un àlbum nou sempre és esborrany; per publicar-lo cal que tingui fotos. Com a molt 300 fotos per àlbum.
  - **Importa de Sanity** (`fotosImporta_`, una sola vegada; els ja importats porten `origen: sanity:<slug>`): llegeix l'API pública de Sanity (projecte `c2rmqj1h`, conjunt `production`) i baixa cada foto en les dues mides des del CDN de Sanity (`fm=jpg`). Un àlbum per crida.
- **Web**:
  - `fotos.html` i `fotos-repositori.html` (ca/es/en) llegeixen `/api/gestio-publics?quin=fotos` (`fotosPublics_`: els àlbums publicats amb data ≤ avui, els més nous primer, amb els identificadors de les fotos en ordre). Els títols, amb `textContent`.
  - Les imatges, de la nova funció **`/api/gestio-foto?f=FOT-…&m=m|g`** (`netlify/functions/gestio-foto.mjs` → `foto_publica` → `fotoPublica_`, que només dona fotos d'àlbums publicats). 1 dia al CDN de Netlify i 1 hora al navegador.
  - El carrusel només carrega la foto actual i les del costat.
- **Sanity, fora del codi**: esborrats `src/_data/fotos.js`, `src/fotos-data.njk`, `LEGIR_ABANS.md` i `LEGIR_ABANS_FOTOS.md`; fora de `package.json` els paquets `@sanity/client`, `@sanity/image-url` i `@portabletext/to-html` (ja no es feia servir). A la política de privacitat (ca/es/en), Sanity → Google Workspace (emmagatzematge de notícies i fotos); data 24/12/2026.
- **Fora del codi (ho fa Romà, després d'importar)**: a Netlify, esborrar `SANITY_PROJECT_ID` i `SANITY_DATASET`; a Sanity, treure el webhook cap a Netlify; finalment, tancar el projecte de Sanity.
- Ajuda: mòdul `fotos` a gestioAjuda.json (versió PAS 193). Manuals PDF regenerats. `lib/gestio/manual.py`: + ★ ✕ amb DejaVu.
- Proves:
  - `proves/e2e/fotos.cjs` (46): GESTIO i pàgines del web;
  - `proves/gas/fotos.cjs` (23);
  - `gas.cjs` simula DriveApp, blobs, `Utilities.base64*` i UrlFetchApp (`G.op.fetch`).
- Code.gs línia 1 PAS 193.

## PAS 194 (24/12/2026) · pas 193 del document: Planificador 2 i eficiència del Generador
- **Distribució matèries**: botons de nivell (`data-h2="matniv"`) com a Espais, en lloc del desplegable.
- **Regles**: «Màxim de forats» (0–5) i «Màxim de permanència setmanal» (21–27) van de 0,5 en 0,5 (`step="0.5"`). Code.gs `n2` arrodoneix a mitges.
- **Hores comodí** (Currículum 2 · ESO-BAT, EC4 amb professor i sense grup mixt: Acollida, Atenció individual):
  - `comodinsH2()` les envia a l'exportació (`comodins`);
  - no cal gestionar-les al Planificador 2;
  - el Generador les posa a l'horari del docent sense grup ni aula.
- **Generador** (`generador-horaris`):
  - mode flexible per defecte: les regles obligatòries opcionals passen a penalització de 100.000 per unitat i el resultat diu què s'incompleix i per a qui;
  - `--estricte` torna al mode d'abans;
  - botó «Diagnosi…» / `--diagnosi`: quina regla bloqueja;
  - 0,5 a forats i permanència;
  - Matemàtiques i pati: el motor agrupa la codocència («@») i la comprovació reconeix «Matemàtiques» amb accent.
- Amb les dades reals d'ESO, la regla que impedeix trobar horari és **«màxim de forats 2»**. Sense ella, o en mode flexible, hi ha primera solució en uns 5 s.
- Proves: e2e `grupmixt.cjs` (comodins i botons), `planificador2.cjs` (botons); generador `tests/test_flexible.py` (7).

## PAS 196 (25/12/2026) · pas 195 del document: taulell de regles del Planificador 2
- **Planificador 2 › Regles**:
  - és un taulell de tres columnes (Obligatòries, Flexibles, Toves) amb un repositori plegable a la dreta per a les regles desactivades;
  - les targetes s'arrosseguen pel títol o es mouen amb el desplegable;
  - cada regla només pot anar a les columnes que té permeses.
- **Regles (9)**: Forats, Permanència setmanal, Classe cada dia, Mitja hora de descans, Matemàtiques i pati, Ocupació diària, Costats de la guàrdia de pati, Caselles no preferents i Aula.
  - Fusions: forats (evitar i màxim), permanència (tova i màxim), aula (alternativa, qualsevol i no preferent) i Matemàtiques i pati (i 13:45).
- **Camps**:

  | Camp | Què és | Columnes |
  |---|---|---|
  | límit | el valor de la regla | totes (si la regla en té) |
  | marge | % de la població | flexibles |
  | mitjana | màxim; buit = sense | flexibles i toves |
  | pes | 1–10 | flexibles i toves |

- **Conversió automàtica** (`migraTauH2`):
  - en obrir la pestanya Regles es crea el taulell amb les regles d'abans i s'ha de desar;
  - Forats arrenca a flexible (2,5 · 20 % · mitjana 2,5 · pes 5) i Aula a flexible (20 % · pes 3).
- Desat: `h2_regles` › `toves.taulell`. Code.gs `c2TauNet_` el neteja: columnes permeses, rangs i les 9 regles.
- Exportació: `regles.taulell`. El Generador el compila (`horaris/taulell.py`) i el resultat diu com s'ha complert cada regla.
- PDF de les regles: el taulell i les regles bàsiques, amb el logo, en pestanya nova.
- Proves:
  - e2e `taulellregles.cjs` (23) i `planificador2.cjs` (prova 12);
  - gas `taulell-regles.cjs` (6);
  - generador `tests/test_taulell.py` (11).

## PAS 197 (25/12/2026) · Guàrdies a l'exportació d'uns quants nivells
- «Exporta per al motor» del Planificador 2 només hi posava els docents que fan classe als nivells exportats.
  - En una exportació d'ESO, el professorat només de Batxillerat no hi era i les seves guàrdies tampoc.
  - Per això el Generador deia «Guàrdies ordinàries: 102 demanades i 99 del professorat» i «de pati: 38 i 37», mentre que el Planificador les donava per quadrades.
- Ara hi va **tot docent amb guàrdies**, encara que no faci classe als nivells exportats. Amb el filtre d'especialitat, no.
- Prova e2e `guardiesexport.cjs` (4).

## PAS 200 (25/12/2026) · Guàrdies: «Omple totes les caselles» i repàs al Generador
- Planificador 2 › Guàrdies: «Omple totes les caselles» és una fila compacta (`.gs-hor__omple`). Abans, amb `.gs-form-fila`, cada camp ocupava una columna amplíssima.
- Generador (pedaç a part):
  - etapa 3, «repàs de les guàrdies»: amb les classes fixes, les guàrdies es tornen a col·locar perquè omplin forats i els repartexin;
  - icona nova de l'executable.

## PAS 201 (26/12/2026) · Regla «Cap matèria amb totes les hores a les 13:45»
- Taulell de regles del Planificador 2: regla nova `ultima_hora`, a Obligatòries per defecte (també pot anar a Flexibles). La població són les matèries de cada grup.
- Els taulells desats abans la reben a Obligatòries: `TAU_NOVES` a gestio.js i `nova` a `TAU_CAT_` del Code.gs. Code.gs línia 1: PAS 201.
- Generador: `_ultima_hora` (pedaç a part).
- Proves:
  - e2e `taulellregles.cjs` (26);
  - gas `taulell-regles.cjs` (7).

## PAS 202 (26/12/2026) · Currículum 2: les hores de la matèria arriben a les EC1 (i a Especialitats)
- **Error**: les hores de cada associació matèria-agrupament (EC1, fase 3) són una còpia de les de la matèria, feta quan es crea l'associació. Si després es canviaven les hores a la fase 1, l'EC1 es quedava amb les velles, i Especialitats (EC3) i el repartiment també (p. ex. Acollida: 18 h en lloc de 14 h).
- **Code.gs** `c2SincEc1_`: en desar les matèries, les EC1 que tenien les hores d'abans passen a les noves. Les que tenien unes hores diferents a propòsit no es toquen i es comptabilitzen. El client ho diu al missatge de «Matèries desades». Code.gs línia 1: PAS 202.
- **Fase 3**: avís «N associacions tenen unes hores diferents de les de la matèria» i botó «Iguala-les a la matèria». Serveix per a les dades que ja estaven desfasades abans d'aquest pas.
- Proves:
  - gas `c2-hores-ec1.cjs` (4); `gas.cjs` té `clearContent`;
  - e2e `c2horesec1.cjs` (4).

## PAS 203 (26/12/2026) · Hores de les EC1 sempre de la fase 1; regla de les 13:45 sense les matèries d'1 h
- **Currículum 2 › fase 3**: les hores de cada associació matèria-agrupament (EC1) ja no s'editen ni es desen; surten sempre de la fase 1 (`c2HoresEc1_` al Code.gs, `horesEc1C2` a gestio.js):

  | Associació | Hores |
  |---|---|
  | Part A | les hores A |
  | Part B en un subgrup d'hores B | les hores B repartides entre els subgrups d'hores B del grup-classe (2 h B amb G1 i G2 → 1 h cadascun) |
  | Part B en un grup-classe o un altre subgrup | les hores B |
  | El Buit | les hores de la matèria |

  - `c2Llegeix_` les calcula en llegir, i les EC2 i EC3 sense dividir les hereten.
  - S'han tret la sincronització, l'avís i el botó «Iguala-les a la matèria» del PAS 202 (l'avís comparava malament les parts B).
- **Fase 5**: avís «N matèries dividides en parts (✂) no sumen les hores de la fase 1». Són les úniques hores que, a partir de la fase 3, poden no quadrar.
- **Taulell**: «Cap matèria amb totes les hores a les 13:45» no s'aplica a les matèries d'1 h.
- Code.gs línia 1: PAS 203.
- Proves:
  - gas `c2-hores-ec1.cjs` (5);
  - e2e `c2horesec1.cjs` (8).

## PAS 203b (26/12/2026) · Currículum 2 › fase 5: tantes parts com hores
- «Divideix en parts» (✂):
  - fins a una part per hora (abans, com a molt 10 i triades d'entrada);
  - «+ Afegeix una part» crea una SX nova i pren 1 h de la part més gran;
  - «×» treu una part, i les seves hores passen a la primera;
  - «Reparteix a parts iguals».
- Una EC3 ja dividida té l'opció nova de les tisores «Canvia les parts (afegeix o treu subtargetes)», amb les parts que ja té.
- En treure una part, les següents es tornen a numerar; el docent que tingués assignat una part que canvia de número s'ha de tornar a posar a la fase 7.
- Sense canvis al Code.gs: ja accepta fins a S99.
- Prova e2e `c2parts.cjs` (9).

## PAS 204 (26/12/2026) · Currículum 2 › fase 3 per ordre alfabètic
- Dins de cada nivell, les matèries surten per ordre alfabètic, i també els agrupaments (EC1) de cada matèria.
- Codocència parcial (p. ex. 4t ESO LC3 AB-DIV: 3 h, 1 h amb codocència): proposta pendent de confirmar (vegeu el pas al document de canvis).

## PAS 205 (26/12/2026) · Codocència parcial (2n docent en només unes quantes hores)
- Cas: 4t ESO LC3 AB-DIV, 3 h; 1 h amb dos docents i 2 h amb un de sol.
- **Currículum 2 › fase 4**:
  - a cada codocència, el desplegable «②» tria si el 2n docent hi és totes les hores o només N (1…H−1);
  - `S.c2.codoH`, enviat a `c2_codo_desa` com a `codo_h`;
  - Code.gs: columna `hores` de `c2_ec2_codo`; `c2Llegeix_` dona a l'EC2 ② aquestes hores (`parcial: true`) i `codo_h`; la ① continua amb totes.
- Fases 5 i 7: la ② té les seves hores (1 h). Les parts (✂) de la ② es comparen amb aquestes hores (Code.gs `c2ValidaEc3_`, avís de la fase 5).
- **Planificador 2**:
  - la ② parcial no és cap S0 (`basesH2`);
  - surt a la targeta de la ① («② docent · 1 de 3 h») i, si la ① està partida, a la part amb més hores (`suportsH2`);
  - a l'exportació, la sessió de la ① porta `suport: [{ec3, docent, hores, especialitat}]` i el docent entra a la llista;
  - si la ② no té docent, surt un avís.
- **Generador** (pedaç a part): `suport` → assignació amb `suport_de` (no ocupa el grup; coincideix amb sessions de la ①).
- Code.gs línia 1: PAS 205.
- Proves:
  - e2e `codoparcial.cjs` (9);
  - gas `c2-codo-parcial.cjs` (5);
  - generador `tests/test_codo_parcial.py` (3).

## PAS 206 (26/12/2026) · Currículum 2: fase 4 per ordre alfabètic, flux de la fase 7 i fase 8 amb Batxillerat
- **Fase 4**: les matèries de cada nivell, per ordre alfabètic.
- **Fase 7 (Desiderata 2), revisat**: el flux ja es complia al servidor (ara amb prova gas `d2-flux.cjs`, 8):
  - oberta: el cap edita tantes vegades com vulgui;
  - el cap la tanca quan ho ha revisat tot;
  - bloquejada: la direcció en pren el control (pot editar des del Tauler i tancar-la) i el cap no hi pot canviar res;
  - només es validen les tancades;
  - es tanca de dues maneres: la tanca el cap, o la tanca la direcció (abans la bloqueja).
- **Canvis de la fase 7**:
  - si el cap torna a obrir una desiderata validada, la validació ja no val (`aplicada` = ''), i cal tornar-la a tancar i validar;
  - Tauler de la direcció: estats «Oberta · …», «🔒 Bloquejada: la direcció en té el control», «Encara no oberta al cap», «Tancada pel cap / per la direcció»;
  - commutador «Oberta / No oberta» (abans «Tancada», que es confonia amb el tancament del cap);
  - «Tanca-les totes» passa a «🔒 Bloqueja-les totes»;
  - «Força el tancament» passa a «Tanca-la (direcció)»;
  - text d'ajuda nou.
- **Fase 8**: 1r i 2n BAT (`NIVS_G7`). El servidor no tenia cap límit per nivell.
- `gas.cjs` exposa `vm`, per substituir funcions en una prova.
- Code.gs línia 1: PAS 206.

## PDF
- Tots els PDF que genera GESTIO (graella, informes, anàlisis, llistat per signar, alta de professorat) porten el **logo del centre** a la part superior (PAS 30).

## Proves en local
`netlify dev` (vegeu `LEGIR_PROVES_LOCALS.md`) i obre http://localhost:8888/gestio/ — fa servir els fulls reals.

// PAS 206 · 26/12/2026 · versió del Code.gs (Desiderata 2: si el cap la torna a obrir, cal tornar-la a validar)
/**
 * GESTIO · pont entre Netlify (web de l'institut) i els fulls de càlcul ijm_nucli_db i ijm_alumnat_db
 *
 * On va aquest codi: al full ijm_nucli_db › Extensions › Apps Script (fitxer Code.gs).
 * Aquest fitxer és una còpia de referència: si el canvies aquí, enganxa'l també a l'editor
 * i torna a desplegar (Desplega › Gestiona els desplegaments › ✏️ › Versió nova › Desplega).
 *
 * Seguretat: només respon si la petició porta el secret correcte (propietat de l'script GESTIO_SECRET),
 * que coneixen només aquest script i Netlify (variable GESTIO_SCRIPT_SECRET). Netlify comprova la sessió
 * amb Google i envia el correu de qui fa la petició; AQUEST script decideix què pot fer cada correu
 * (equips → permisos per mòdul). Ningú no entra directament als fulls.
 *
 * Fitxers:
 *   ijm_nucli_db   (on viu aquest script): professorat, equips, permisos, camps i historial de tots els mòduls.
 *   ijm_alumnat_db (fitxer a part, amb els seus permisos de Drive): pestanya «alumnes». L'obre aquest mateix
 *                  script amb l'ID que hi ha a config › db_alumnat. No necessita cap Apps Script propi.
 *
 * Pestanyes de ijm_nucli_db (es creen soles amb «configura»; les columnes es llegeixen pel nom de la capçalera):
 *   config      : clau | valor | descripcio          (admins d'emergència, estat, curs, fitxers i fonts d'importació)
 *   professorat : id_professor | <un camp per columna, definits a «camps»; els calculats no es desen> | data | desat_per
 *   pas         : id_pas | <camps del mòdul PAS> | data | desat_per        (PAS 28: personal d'administració i serveis)
 *   equips      : id_equip | nom | tipus (gestio/docent) | descripcio | actiu | grups (PAS 30: grups-classe als quals es limita la consulta)
 *   membres     : id_equip | id_membre (PRO-… o PAS-…) | carrec
 *   moduls      : id_modul | nom | descripcio | ordre | actiu
 *   permisos    : id_equip | id_modul (o *) | nivell (consulta/edicio/admin)
 *   camps       : modul | clau | nom | tipus | valors | obligatori | unic | visible_des_de | origen | ordre | actiu
 *   historial   : data | usuari | accio | taula | id | detall
 * Pestanya de ijm_alumnat_db:
 *   alumnes     : id_alumne | <camps del mòdul alumnat> | data | desat_per
 *   copia_<curs>_<data> : còpia de seguretat que fa el tancament de curs abans de canviar res (PAS 28)
 *
 * Nivells (cadascun inclou l'anterior):
 *   consulta : veure, filtrar i exportar (només els camps «visible_des_de = consulta»)
 *   edicio   : alta, baixa i modificació de files
 *   admin    : a més, camps (columnes) del mòdul · permisos del mòdul: pot donar «consulta» i «edicio» (PAS 26: només admin)
 *   admin global (equip amb permís «*» admin, o correu a config › admins): tots els mòduls, equips i nivell admin
 */

const FULL = { conf: 'config', prof: 'professorat', pas: 'pas', eq: 'equips', memb: 'membres', mod: 'moduls', perm: 'permisos',
  camps: 'camps', hist: 'historial', alu: 'alumnes', bat: 'alumnes_bat', ent: 'entrades', amo: 'amonestacions', co: 'consell_orientador', cur: 'curriculum', curg: 'curriculum_grups', des: 'desiderata', dep: 'departaments', hses: 'horaris_sessions', hprof: 'horaris_professorat', subg: 'subgrups', mat: 'matricula', cal: 'calendari', hres: 'horari_resultat', sanc: 'sancions', pref: 'preferencies', correus: 'correus' };
const CAP = {
  // PAS 47: una fila per especialitat; «dades» = JSON {clau assignació: [{prof, grups}]}
  desiderata: ['especialitat', 'dades', 'observacions', 'data', 'desat_per'],
  // PAS 48: departaments/àmbits (especialitats separades per |) i el seu cap (codi del professorat)
  departaments: ['id_departament', 'nom', 'especialitats', 'cap', 'data', 'desat_per'],
  // PAS 50: planificador d'horaris (posicions = «dia F1» separades per |)
  horaris_sessions: ['id_assignacio', 'distribucio', 'aula', 'conjunt', 'fixes', 'prohibides', 'parts', 'data', 'desat_per'],   // PAS 54: parts = JSON
  // PAS 111 · Catàleg únic de subgrups (abans dins de config › horaris_subgrups): una fila per subgrup, compartit pels mòduls
  subgrups: ['id_subgrup', 'nivell', 'nom', 'clau_clickedu', 'tipus', 'grups_classe', 'itineraris', 'data', 'desat_per'],
  horaris_professorat: ['id_professor', 'fixes', 'prohibides', 'observacions', 'clau_clickedu', 'guardies_o', 'guardies_b', 'guardies_p', 'data', 'desat_per', 'no_preferents'],   // PAS 55: clau de Clickedu i guàrdies; PAS 104: no preferents
  // PAS 56: calendari del curs (una fila per esdeveniment; dates AAAA-MM-DD; nivells separats per |)
  calendari: ['id_event', 'data_inici', 'data_fi', 'hora', 'categoria', 'nivells', 'descripcio', 'data', 'desat_per'],
  equips: ['id_equip', 'nom', 'tipus', 'descripcio', 'actiu', 'grups'],
  membres: ['id_equip', 'id_membre', 'carrec'],
  moduls: ['id_modul', 'nom', 'descripcio', 'ordre', 'actiu', 'grup'],
  permisos: ['id_equip', 'id_modul', 'nivell'],
  camps: ['modul', 'clau', 'nom', 'tipus', 'valors', 'obligatori', 'unic', 'visible_des_de', 'origen', 'ordre', 'actiu'],
  historial: ['data', 'usuari', 'accio', 'taula', 'id', 'detall'],
  preferencies: ['email', 'destacats', 'data', 'amon_vist'],   // PAS 85: mòduls destacats de cada persona · PAS 126c: darrera vegada que va obrir les Amonestacions
  // PAS 95: cua de correus (els envia la funció programada de Netlify des de no-reply@). Sense dades de l'alumnat: el cos
  // del missatge es fa en el moment d'enviar-lo
  correus: ['id', 'creat', 'tipus', 'destinatari', 'params', 'estat', 'intents', 'enviat', 'error'],
};
const ESQUEMA = 80;   // versió de l'estructura dels fulls (la desa «configura» a config › esquema)
const CONFIG_PER_DEFECTE = [
  ['admins', '', 'Accés d\'emergència: correus (separats per comes) que sempre entren com a admin global, encara que els permisos tinguin un error. Només es canvia aquí.'],
  ['estat', 'obert', 'obert o tancat. Si és tancat, només els admins globals poden desar.'],
  ['moduls_visibles', 'desiderata2', 'PAS 140: mòduls de la categoria «Ocult» que es mostren a tothom qui hi té permís (separats per comes). Es canvia des del web: Administració del sistema › Mòduls ocults.'],
  ['curs', '2026-2027', 'Curs actual (aaaa-aaaa). El tancament de curs de l\'alumnat el fa avançar i canvia els títols dels grups (Grup-Classe 25-26 / 26-27).'],
  ['font_professorat', '', 'Per a importaProfessorat: ID (o URL) del full amb les dades actuals del professorat.'],
  ['font_professorat_pestanya', '', 'Per a importaProfessorat: nom de la pestanya (en blanc = la primera).'],
  ['db_alumnat', '', 'ID (o URL) del full ijm_alumnat_db, on es desen les dades del mòdul Alumnat.'],
  ['font_alumnat', '', 'Per a importaAlumnat: URL dels fulls de registre (1r ESO, 2n ESO…), separats per comes.'],
  ['font_alumnat_pestanya', 'Dades', 'Per a importaAlumnat: nom de la pestanya amb les dades de cada full de registre.'],
  ['esquema', '', 'Versió de l\'estructura dels fulls. La posa «configura»: no la canvieu.'],
  ['copia_tancament', '', 'La posa el tancament de curs de l\'ESO: pestanya d\'ijm_alumnat_db amb la còpia d\'abans del darrer tancament (per a desfesTancament).'],
  ['curs_batxillerat', '', 'Curs actual del mòdul Alumnat Batxillerat (aaaa-aaaa; en blanc = el mateix que «curs»). El fa avançar el tancament de curs del batxillerat.'],
  ['font_dades_professorat', '', 'Per a importaDadesProfessorat: URL del llistat del professorat de Clickedu (CSV pujat a Drive o full de càlcul) amb DNI, data de naixement, nacionalitat, adreça i telèfon.'],
  ['font_pas', '', 'Per a importaPAS: URL del llistat del PAS de Clickedu (CSV pujat a Drive o full de càlcul).'],
  ['retards_quantitat', '5', 'Control d\'entrada: nombre de retards (de 3 a 50) que activa l\'avís, dins del període de retards_periode.'],
  ['retards_periode', 'tot el curs', 'Control d\'entrada: període de l\'avís de retards (1 setmana, 2 setmanes, 3 setmanes, 1 mes, 2 mesos, 3 mesos o tot el curs).'],
  ['carpeta_consell', '', 'Consell orientador: carpeta de Drive dels PDF per grup (en blanc = es crea «GESTIO · Consell orientador»).'],
  ['consell_poblacio', 'Cornellà', 'Consell orientador: població que surt al peu dels PDF («Cornellà, 18 de juny de 2026»).'],
  ['font_pendents_2eso', 'https://docs.google.com/spreadsheets/d/1tBJtFxmzX6VDzYch5gw2XgneAr1GoXk3DYZlU6M7gOw/edit', 'PAS 89 · Per a provaPendents2ESO / importaPendents2ESO: full amb el camp «Pendents» de l\'alumnat de 2n d\'ESO (només s\'actualitza 2n d\'ESO).'],
  ['font_consell_final', 'https://docs.google.com/spreadsheets/d/1RsFMoB7uaPRA1Lb14ZRfLQnFRL42boQQ7E4w97Ht388/edit', 'Per a importaConsellFinal: URL del full amb el consell orientador final del curs anterior.'],
  ['carpeta_copies', '', 'Per a copiaSeguretat: URL de la carpeta de Drive on es desen les còpies (en blanc = es crea «GESTIO · còpies de seguretat»).'],
  ['horaris_marc', '', 'Horaris › Marc horari (JSON). Es canvia des del web (mòdul Horaris · planificador).'],
  ['horaris_aules', '', 'Horaris › Aules (JSON: aules i tipus d\'aula de cada matèria). Es canvia des del web.'],
  ['horaris_regles', '', 'Horaris › Regles i blocs (JSON: blocs paral·lels i regles amb pes). Es canvia des del web.'],
  ['desiderata_tancament', '', 'Desiderata: data de tancament (AAAA-MM-DD) que veuen els caps de departament/àmbit. Es canvia des del web.'],
  ['desiderata_bloquejada', 'no', 'Desiderata: «si» = bloquejada (els caps només la poden consultar). Es canvia des del web.'],
  ['horaris_guardies', '', 'Horaris › Guàrdies (JSON: quantes guàrdies de cada tipus calen a cada franja). Es canvia des del web.'],
  ['horaris_subgrups', '', 'Horaris › Subgrups (JSON: claus dels grups-classe, subgrups i blocs simultanis). Es canvia des del web.'],
  ['carpeta_horaris', '', 'Per a exportaHoraris: URL de la carpeta de Drive on es desa el JSON per al generador d\'horaris (en blanc = es crea «GESTIO · Horaris»).'],
  ['curriculum_grups_classe', '', 'Currículum: grups-classe de cada nivell (JSON {"1r ESO": "A, B, C, D", …}). Es canvia des del web (Currículum › Grups-classe); en blanc = els de sempre.'],
  ['font_hores_lectives', 'https://docs.google.com/spreadsheets/d/1Rhz9uHF8PtJFjvS5LqaqUIF4NcaHYPw1h9Z3G9b7Gcc/edit?gid=1977250486', 'Per a importaHoresLectives: URL del full de plantilla amb les hores lectives de cada docent (la pestanya del gid de l\'URL; sense gid, la que té «Total lectives»).'],
  ['font_control_entrada', '', 'Per a importaControlEntrada: URL del full amb el registre d\'entrades amb retard que es feia fins ara.'],
  // PAS 72 · Formulari de matrícula: dades del centre que surten als documents (no van al codi)
  ['matricula_direccio', '', 'Matrícula: nom i cognoms de la directora o el director (signa la carta de compromís educatiu).'],
  ['matricula_iban_afa', '', 'Matrícula: IBAN del compte de l\'AFA (per a la quota de l\'AFA).'],
  ['matricula_iban_taquilles', '', 'Matrícula: IBAN de l\'empresa de les taquilles.'],
  ['font_amonestacions', 'https://docs.google.com/spreadsheets/d/1hMJhDk_W1BwmwhwPd1u6jlw7jg8vZi715p95zwwtE6Q/edit', 'Per a importaAmonestacions: URL del full de respostes del formulari d\'amonestacions que es feia servir fins ara.'],
  ['carpeta_amonestacions', 'https://drive.google.com/drive/folders/1vas-tQlX2zA1iLub1_zxbFfqZ1LMGDaE', 'Amonestacions: carpeta de Drive on es desa el PDF de cada amonestació nova (es pot canviar des del web: Configuració).'],
  ['amonestacions_avis_eso', '5', 'Amonestacions: nombre d\'amonestacions (ESO) que activa l\'avís (NOFC 5.3.2: cinc a l\'ESO).'],
  ['amonestacions_avis_bat', '2', 'Amonestacions: nombre d\'amonestacions (batxillerat) que activa l\'avís (NOFC 5.3.2: dues al batxillerat).'],
  ['amonestacions_periode', 'tot el curs', 'Amonestacions: període de l\'avís (1 setmana, 2 setmanes, 3 setmanes, 1 mes, 2 mesos, 3 mesos o tot el curs).'],
  ['logo_pdf', 'https://institutjoanmiro.cat/assets/programacions/logo-ijm.png',   // PAS 187: domini propi
   'Logo que surt als PDF que fa l\'Apps Script (amonestacions).'],
  ['calendari_dates', '', 'Calendari › Dates clau (JSON: curs, inici i final de classes, trimestres, festius, lliure disposició, festes locals i vacances). Es canvia des del web; en blanc = les del curs 2026-2027.'],
  ['calendari_publicat', '', 'Calendari › darrera publicació (JSON amb les dates clau i els esdeveniments «General»). La posa el botó «Publica» del web: no la canvieu a mà.'],
  ['organigrama_publicat', '', 'PAS 128 · Organigrama del web › darrera publicació (JSON). La posa «Publica l\'organigrama» de Càrrecs i Ocupació: no la canvieu a mà.'],
  ['font_calendari', 'https://docs.google.com/spreadsheets/d/1SelRalLXDda9N81vVuMQop1LzwAu_ad2HogWG5UO5GQ/edit', 'Per a importaCalendari: URL del full del calendari del curs (columnes J = data i K = esdeveniment).'],
  ['font_calendari_pestanyes', '1r Trimestre|2n Trimestre-PER REVISAR|3r_Trimestre-PER REVISAR', 'Per a importaCalendari: pestanyes que es llegeixen (separades per |).'],
  ['carrecs', '', 'Currículum › Assignacions › Càrrecs (JSON: llista de noms). Es canvia des del web; en blanc = la llista per defecte. Els de tutoria (Tutor/a 1r ESO A…) i de cap (Cap de …) surten sols.'],
  ['tutories_sense_materia', '', 'PAS 89 · Tutor/a dels grups-classe que no tenen la matèria Tutoria al Currículum (JSON grup → id_professor). Es canvia a Currículum › Assignacions › Càrrecs.'],
  ['claustre_des_de', '2026-11-16', 'Equip «Claustre (tot el professorat)»: a partir d\'aquest dia (AAAA-MM-DD) tot el professorat en actiu en forma part automàticament (en blanc = des d\'ara).'],
  ['horaris_reunions', '', 'Horaris › Reunions fixes (JSON: reunions de nivell amb els docents que hi van, a la mateixa franja cada setmana). Es canvia des del web.'],
  ['netlify_build_hook', '', 'Calendari › Publica: URL d\'un «build hook» de Netlify (Site configuration › Build & deploy › Build hooks). Si hi és, en publicar es torna a construir el web i el calendari surt al cap d\'uns minuts.'],
  ['copia_tancament_batxillerat', '', 'La posa el tancament de curs del batxillerat (per a desfesTancamentBatxillerat).'],
  ['carpeta_fotos', '', 'Fotos: carpeta de Drive on es desen les fotos dels àlbums (en blanc = «GESTIO · Fotos» a l\'arrel). No cal compartir-la: el web les mostra a través de GESTIO.'],   // PAS 193
  ['carpeta_departaments', '', 'Departaments/àmbits: carpeta de Drive on es desen les imatges de les presentacions (en blanc = «GESTIO · Departaments» a l\'arrel).'],
  ['departaments_publicat', '', 'Departaments/àmbits › darrera publicació (data, qui i quants). La posa el botó «Publica» del web: no la canvieu a mà.'],
  ['departaments_limit', '', 'Departaments/àmbits › data límit d\'edició (AAAA-MM-DD). L\'endemà l\'edició queda bloquejada sola. Es canvia des del web (Administració).'],   // PAS 76
  ['departaments_bloqueig', '', 'Departaments/àmbits › «si» = edició bloquejada per l\'administració (botó «Bloqueja» del web).'],
  ['db_llibres', '', 'Llibres de text: ID (o URL) del full joanmiro_db (llibres, matèries, seguiment…). El compte que executa GESTIO hi ha de tenir permís d\'edició.'],   // PAS 88
  // PAS 94 · Declaració horària (editor d'horaris): dades del centre i franges fixes de tarda (no van al codi)
  ['declaracio_codi_centre', '', 'Declaració horària: codi del centre (8 xifres).'],
  ['declaracio_centre', 'INS Joan Miró', 'Declaració horària: nom del centre.'],
  ['declaracio_municipi', 'Cornellà de Llobregat', 'Declaració horària: municipi (també és el «Lloc» de la signatura).'],
  ['declaracio_carrec_direccio', 'La directora', 'Declaració horària: com signa la direcció («La directora» o «El director»). El nom és el de matricula_direccio.'],
  ['declaracio_tarda', '', 'Declaració horària: franges fixes de tarda de tot el professorat, separades per «;» (p. ex. «dimecres 15:30-16:30 RDC; dimecres 16:30-17:30 RD»). Codis: RD, RDC o RA.'],
  // PAS 95 · Informes setmanals d'amonestacions per correu (des de no-reply@, amb la funció programada de Netlify)
  // PAS 97 · Rebuts dins de GESTIO
  ['db_rebuts', '', 'Rebuts: ID (o URL) del full rebuts_db. El compte que executa GESTIO hi ha de tenir permís d\'edició.'],
  ['rebuts_fase', '1', 'Rebuts: fase de la integració a GESTIO. 1 = només Consulta / Informes; 2 = + Nou rebut, editar i anul·lar; 3 = + Administració (alumnat, conceptes, curs nou); 4 = a més, l\'aplicació antiga queda desactivada (només mostra on és ara).'],
  ['rebuts_alumnat', '', 'Rebuts: buit = des de la fase 2, l\'alumnat de Nou rebut és el de GESTIO (actiu), automàticament. «propi» = l\'alumnat propi de rebuts_db (com abans).'],
  ['tr_estat', '', 'Treball de recerca › estat de la fase 1 (JSON: quotes, vist-i-plau, data límit i estat de cada departament/àmbit). El canvia el web; sense dades de l\'alumnat.'],
  ['amonestacions_informes', '', 'Amonestacions › Informes setmanals (JSON: tutor, coord, direccio, dia, hora). Es canvia des del web (Informes setmanals).'],
  ['amonestacions_informes_darrer', '', 'Amonestacions › setmana (dilluns, AAAA-MM-DD) del darrer informe setmanal posat a la cua. La posa GESTIO.'],
  ['sancions_signatura', '', 'Sancions › imatge de la signatura i el segell de la direcció per als PDF de comunicació a la família (data URL). Es canvia des del web (Sancions › Signatura).'],   // PAS 143
  ['db_notificacions', '', 'Notificacions: ID (o URL) del full notificacions_db (subscripcions i avisos enviats). «configura» hi crea les pestanyes.'],   // PAS 81
];
const MODULS_PER_DEFECTE = [
  ['professorat', 'Professorat', 'Dades administratives de cada docent: graella amb filtres, alta, baixa i modificació.', 1, 'si', 'Personal'],
  ['pas', 'PAS', 'Personal d\'administració i serveis: administració, consergeria… Graella amb filtres, alta, baixa i modificació.', 2, 'si', 'Personal'],
  ['alumnat', 'Alumnat ESO', 'Dades acadèmiques de l\'alumnat d\'ESO (1r a 4t): grups, optatives, itinerari, diversitat i autoritzacions.', 3, 'si', 'Alumnat'],
  ['batxillerat', 'Alumnat Batxillerat', 'Dades acadèmiques de l\'alumnat de batxillerat: grups, itinerari, matèries, pendents i autoritzacions.', 4, 'si', 'Alumnat'],
  ['nou_alumne', 'Nou alumne/a', 'Formulari d\'alta d\'un alumne/a: nom, cognoms, nivell, estat i autoritzacions. La resta de dades les completa l\'equip directiu.', 6, 'si', 'Secretaria'],
  ['matricula', 'Matrícula', 'Matrícula de l\'alumnat (Secretaria). De moment: importació de l\'exportació del Departament amb l\'alumnat assignat al centre.', 7, 'si', 'Secretaria'],
  ['rebuts', 'Rebuts', 'Rebuts de secretaria (cobraments i devolucions): nou rebut, consulta i informes, administració de l\'alumnat i dels conceptes. Dades a rebuts_db.', 8, 'si', 'Secretaria'],   // PAS 97
  ['nou_professor', 'Nou professor/a', 'Formulari d\'alta d\'un docent nou (secretaria): dades, validació i PDF per signar.', 5, 'si', 'Secretaria'],
  ['control_entrada', 'Control d\'entrada', 'Registre de les entrades amb retard de l\'alumnat (ESO i batxillerat) i anàlisi per alumne.', 6, 'si', 'Alumnat'],
  ['amonestacions', 'Amonestacions', 'Amonestacions lleus (NOFC 5.3): les redacta el professorat amb accés al mòdul; registre, PDF per a la família, avisos i anàlisi.', 7, 'si', 'Alumnat'],
  ['sancions', 'Sancions', 'Sancions de l\'alumnat (les valora i les aplica l\'administració, mai automàticament): acumulació de retards (Control d\'entrada), ús indegut del mòbil, acumulació d\'amonestacions lleus i amonestació greu.', 8, 'si', 'Alumnat'],   // PAS 76
  ['curriculum', 'Currículum', 'Disseny curricular d\'ESO i batxillerat: matèries de cada nivell amb hores, especialitat i grups; assignació de cada matèria i grup a una especialitat i document dels equips docents.', 9, 'si', 'Organització del curs'],
  ['consell_orientador', 'Consell orientador 4t ESO', 'Orientació inicial i final de l\'alumnat de 4t d\'ESO: les omple el tutor/a; PDF per grup per lliurar i anàlisi per grup.', 8, 'si', 'Alumnat'],
  ['desiderata', 'Desiderata', 'Proposta de cada cap de departament/àmbit: quin docent imparteix cada assignació de les especialitats del seu departament/àmbit, observacions pedagògiques i coherència amb les hores lectives.', 10, 'si', 'Organització del curs'],
  ['horaris', 'Horaris · planificador', 'Generador d\'horaris, fase PLANIFICADOR: marc horari, aules, regles i blocs paral·lels, i exportació de les dades per al MOTOR.', 12, 'si', 'Horaris'],
  ['ocupacio', 'Càrrecs i Ocupació', 'Càrrecs del professorat (equip directiu, coordinacions, caps, tutors/es de cada nivell) i hores fixes de cada docent: lectives (del Currículum), reduccions, guàrdies, amb el semàfor 18 + 4 = 22 (en proporció a la jornada).', 11, 'si', 'Organització del curs'],   // PAS 126: ocult (vegeu MODULS_OCULTS_)
  ['horaris_editor', 'Horaris · editor', 'Generador d\'horaris, fase EDITOR: importa l\'horari calculat pel MOTOR i el mostra per docent i per grup-classe (PDF).', 13, 'si', 'Horaris'],
  // PAS 95: consulta dels horaris per al professorat (només lectura) i Treball de recerca (batxillerat)
  ['horaris_consulta', 'Horaris', 'Consulta dels horaris (només lectura): el vostre horari i el de qualsevol docent, grup-classe, espai, guàrdies, reunions i espais lliures, amb PDF.', 15, 'si', 'Horaris'],
  ['treball_recerca', 'Treball de recerca', 'Gestió i seguiment del treball de recerca de batxillerat: assignació de l\'alumnat a les especialitats i al professorat, seguiment, avaluació i resultats.', 9, 'si', 'Alumnat'],
  ['departaments', 'Edició pàgina web departaments/àmbits', 'Pàgina web de cada departament/àmbit (El Nostre Centre › Departaments i àmbits): presentació amb imatge, projectes, feines d\'estiu i altres; el professorat, les matèries i els criteris surten sols. Cada cap edita el seu; l\'administració publica.', 14, 'si', 'Organització del curs'],
  ['llibres', 'Llibres de text', 'Llibres de text, lectures i materials de cada matèria i curs (pàgina pública Estudis › Llibres): el cap de cada departament/àmbit edita els de les seves especialitats; l\'administració en fa el seguiment, les observacions, prepara el curs següent i en tria el publicat.', 15, 'si', 'Organització del curs'],   // PAS 88
  ['calendari', 'Calendari', 'Calendari del curs: esdeveniments generals i interns (per nivells), dates clau i festius; vistes de dia, setmana, mes i trimestre amb PDF, i publicació al web (Secretaria › Calendari escolar).', 14, 'si', 'Organització del curs'],
  ['notificacions', 'Notificacions', 'Avisos importants i excepcionals al mòbil o a l\'ordinador (notificacions del web) a qui s\'hi ha subscrit a la pàgina Avisos del web: a tot el centre, per etapa o per curs. Només els envia l\'administració del mòdul.', 98, 'si', 'Administració'],   // PAS 81
  // PAS 169: avisos interns (finestra flotant; només l'administració els gestiona) i butlletins del centre
  ['avisos', 'Avisos', 'Avisos interns de GESTIO (text breu amb enllaços) a la finestra flotant de dalt a la dreta, puntuals o periòdics, fins que cadascú marca «No tornis a mostrar l\'avís». Només els gestiona l\'administració.', 30, 'si', 'Administració'],
  ['butlletins', 'Butlletins', 'Butlletins del centre (document de Drive amb els esdeveniments de les properes setmanes) per curs escolar: el professorat veu els publicats; l\'administració els gestiona, els publica i n\'avisa.', 14, 'si', 'Comunicació'],
  // PAS 181: Revista MésJoanmi (text de presentació i enllaços als números en PDF; es publica sola a Projectes › Revista MésJoanmi)
  // PAS 186: Destacats (portada) i Notícies del web, publicats automàticament (abans: un fitxer del codi i Sanity)
  ['destacats', 'Destacats', 'Destacats de la portada del web (data, títol i text, en català i, si voleu, en castellà i anglès). Es publiquen sols; a la portada surten els dos més nous.', 29, 'si', 'Comunicació'],
  ['noticies', 'Notícies', 'Notícies del web (data, títol, text i imatge opcional). Es publiquen soles a la portada i a la pàgina Notícies.', 30, 'si', 'Comunicació'],
  // PAS 193: Fotos del web (abans, a Sanity)
  ['fotos', 'Fotos', 'Àlbums de fotos del web (Viu el Miró › Fotos): data, títol, portada i fotos, que es pugen des del navegador. Es publiquen sols quan l\'àlbum està «Publicat».', 31, 'si', 'Comunicació'],
  ['revista', 'Revista', 'Revista MésJoanmi: text de presentació i enllaços als números (PDF). Es publica automàticament al web (Projectes › Revista MésJoanmi). Edició: alta, baixa i modificació dels enllaços i el text.', 31, 'si', 'Comunicació'],
  ['sistema', 'Administració del sistema', 'Equips i membres, permisos de cada equip a cada mòdul, mòduls ocults i correus enviats per GESTIO. Només direcció.', 99, 'si', 'Administració'],   // PAS 151: abans «Administració del sistema»
];
// Camps inicials (els admins del mòdul en poden afegir, canviar i arxivar des del web)
// [clau, nom, tipus, valors, obligatori, unic, visible_des_de, origen]
// PAS 30: especialitats (desplegable) i dades personals (des d'edició; les omple importaDadesProfessorat)
const ESPECIALITATS = ['Català', 'Castellà', 'Matemàtiques', 'Anglès', 'Francès', 'Alemany', 'Italià', 'Història', 'Orientació', 'Economia',
  'Educació Física', 'Física i Química', 'Biologia', 'Dibuix', 'Música', 'Religió', 'Clàssiques', 'Filosofia', 'Tecnologia']
  .sort((a, b) => a.localeCompare(b, 'ca'));   // PAS 40: per ordre alfabètic als desplegables
const ESPECIALITAT_ALIES = { 'llengua catalana': 'Català', 'catala': 'Català', 'llengua castellana': 'Castellà', 'castella': 'Castellà', 'llengua i literatura catalana': 'Català',
  'llengua i literatura castellana': 'Castellà', 'matematiques': 'Matemàtiques', 'angles': 'Anglès', 'frances': 'Francès', 'italia': 'Italià', 'geografia i historia': 'Història',
  'historia': 'Història', 'socials': 'Història', 'ciencies socials': 'Història', 'orientacio educativa': 'Orientació', 'psicologia i pedagogia': 'Orientació',
  'educacio fisica': 'Educació Física', 'fisica i quimica': 'Física i Química', 'biologia i geologia': 'Biologia', 'dibuix': 'Dibuix', 'visual i plastica': 'Dibuix',
  'educacio visual i plastica': 'Dibuix', 'musica': 'Música', 'religio': 'Religió', 'llati': 'Clàssiques', 'grec': 'Clàssiques', 'cultura classica': 'Clàssiques',
  'classiques': 'Clàssiques', 'filosofia': 'Filosofia', 'tecnologia': 'Tecnologia', 'economia': 'Economia', 'alemany': 'Alemany' };
// PAS 42 · Hores lectives del professorat: [clau, nom, capçalera del full de plantilla (normCap_)]
const LECTIVES_ALUMNAT = [
  ['lectives_eso', 'Lectives matèries ESO', /^lectives materies eso/],
  ['lectives_bat', 'Lectives matèries Bat', /^lectives materies bat/],
  ['atencio_individual', 'Atenció individual (ahl)', /^atencio individual/],
  ['tutoria_eso12', 'Tutoria (matèria) ESO 1r/2n', /^tutoria materia eso 1r/],
  ['tutoria_eso34', 'Tutoria (matèria) ESO 3r/4t', /^tutoria materia eso 3r/],
  ['tutoria_bat', 'Tutoria (matèria) Bat', /^tutoria materia bat/]];
const LECTIVES_REDUCCIONS = [
  ['red_tutoria_eso12', 'Red. tutoria ESO 1r/2n (ahl)', /^red tutoria eso/],
  ['carrec_directiu', 'Càrrec directiu (cd1)', /^carrec directiu/],
  ['coordinacio_lectiu', 'Coordinació lectiu (cc)', /^c ?coordinacio lectiu|^coordinacio lectiu/],
  ['red_coord_nivell', 'Red. coord. nivell (ahl)', /^r ?coord nivell|^red coord nivell/],
  ['red_lectiva_55', 'Red. lectiva 55 (ahl)', /^red lectiva 55/]];
// Màxim d'hores lectives segons la jornada (avís si el total el supera)
const MAX_LECTIVES = { 'Sencera': 18, '1/2': 9, '⅔': 12 };
const CAMPS_PROFESSORAT = [
  ['nom', 'Nom', 'text', '', 'si', 'no', 'consulta', 'gestio'],
  ['cognom1', '1r cognom', 'text', '', 'si', 'no', 'consulta', 'gestio'],
  ['cognom2', '2n cognom', 'text', '', 'no', 'no', 'consulta', 'gestio'],
  ['estat', 'Estat', 'llista', 'actiu|baixa laboral|permís|baixa', 'si', 'no', 'edicio', 'gestio'],   // PAS 59: sense «substitut» (és la situació laboral)
  ['nif', 'NIF', 'nif', '', 'no', 'si', 'edicio', 'gestio'],
  ['data_naixement', 'Data naixement', 'data', '', 'no', 'no', 'edicio', 'gestio'],
  ['nacionalitat', 'Nacionalitat', 'text', '', 'no', 'no', 'edicio', 'gestio'],
  ['telefon', 'Telèfon', 'text', '', 'no', 'no', 'edicio', 'gestio'],
  ['adreca', 'Adreça (carrer i número)', 'text', '', 'no', 'no', 'edicio', 'gestio'],
  ['poblacio', 'Població', 'text', '', 'no', 'no', 'edicio', 'gestio'],
  ['codi_postal', 'Codi postal', 'text', '', 'no', 'no', 'edicio', 'gestio'],
  ['provincia', 'Província', 'text', '', 'no', 'no', 'edicio', 'gestio'],
  ['especialitat', 'Especialitat', 'llista', ESPECIALITATS.join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['email_xtec', 'Correu XTEC', 'correu', '@xtec.cat', 'no', 'si', 'consulta', 'gestio'],
  ['email', 'Correu institutjoanmiro', 'correu', '@institutjoanmiro.cat', 'si', 'si', 'consulta', 'gestio'],
  ['jornada', 'Jornada', 'llista', 'Sencera|1/2|⅔', 'no', 'no', 'edicio', 'gestio'],
  ['situacio', 'Situació laboral', 'llista', 'Definitiu|Comissió de serveis|Provisional|Interí|Substitut', 'no', 'no', 'edicio', 'gestio'],
  ['substitueix', 'Substitueix a', 'text', '', 'no', 'no', 'edicio', 'gestio'],
  ['anys', 'Anys docència', 'numero', '', 'no', 'no', 'edicio', 'gestio'],
  ['catala', 'Català', 'text', '', 'no', 'no', 'edicio', 'gestio'],
  ['carrec', 'Càrrec', 'text', '', 'no', 'no', 'consulta', 'gestio'],
  // PAS 42: hores lectives (importades del full de plantilla amb importaHoresLectives; s'editen al Professorat i al Currículum).
  // Els dos totals es calculen sols: «Total lectives alumnat» (el que fa servir el Currículum) i «Total lectives».
  ...LECTIVES_ALUMNAT.map((x) => [x[0], x[1], 'numero', '', 'no', 'no', 'consulta', 'gestio']),
  ['hores_lectives', 'Total lectives alumnat', 'calculat', LECTIVES_ALUMNAT.map((x) => x[0]).join(' + '), 'no', 'no', 'consulta', 'gestio'],
  ...LECTIVES_REDUCCIONS.map((x) => [x[0], x[1], 'numero', '', 'no', 'no', 'consulta', 'gestio']),
  ['total_lectives', 'Total lectives', 'calculat', LECTIVES_ALUMNAT.concat(LECTIVES_REDUCCIONS).map((x) => x[0]).join(' + '), 'no', 'no', 'consulta', 'gestio'],
  ['data_arribada_centre', 'Data arribada al centre', 'data', '', 'no', 'no', 'edicio', 'gestio'],
  ['prova', 'Fitxa de prova', 'si_no', '', 'no', 'no', 'edicio', 'gestio'],
];
// PAS 30: al formulari Nou professor/a són obligatoris aquests camps (a la graella no, per no bloquejar les fitxes antigues)
const NOU_OBLIGATORIS = ['nom', 'cognom1', 'estat', 'nif', 'especialitat', 'data_naixement', 'nacionalitat', 'email', 'telefon', 'adreca', 'poblacio', 'codi_postal',
  'provincia', 'jornada', 'situacio'];
// Província a partir de les dues primeres xifres del codi postal
const PROVINCIES = { '01': 'Àlaba', '02': 'Albacete', '03': 'Alacant', '04': 'Almeria', '05': 'Àvila', '06': 'Badajoz', '07': 'Illes Balears', '08': 'Barcelona', '09': 'Burgos',
  '10': 'Càceres', '11': 'Cadis', '12': 'Castelló', '13': 'Ciudad Real', '14': 'Còrdova', '15': 'La Corunya', '16': 'Conca', '17': 'Girona', '18': 'Granada', '19': 'Guadalajara',
  '20': 'Guipúscoa', '21': 'Huelva', '22': 'Osca', '23': 'Jaén', '24': 'Lleó', '25': 'Lleida', '26': 'La Rioja', '27': 'Lugo', '28': 'Madrid', '29': 'Màlaga', '30': 'Múrcia',
  '31': 'Navarra', '32': 'Ourense', '33': 'Astúries', '34': 'Palència', '35': 'Las Palmas', '36': 'Pontevedra', '37': 'Salamanca', '38': 'Santa Cruz de Tenerife', '39': 'Cantàbria',
  '40': 'Segòvia', '41': 'Sevilla', '42': 'Sòria', '43': 'Tarragona', '44': 'Terol', '45': 'Toledo', '46': 'València', '47': 'Valladolid', '48': 'Biscaia', '49': 'Zamora',
  '50': 'Saragossa', '51': 'Ceuta', '52': 'Melilla' };
// PAS 28: personal d'administració i serveis (es gestiona com el professorat; poques persones, alta a mà)
// PAS 30: fora àmbit, horari i càrrec (s'arxiven: les dades es conserven); dades personals, situació i data d'arribada
const CAMPS_PAS = [
  ['nom', 'Nom', 'text', '', 'si', 'no', 'consulta', 'gestio'],
  ['cognom1', '1r cognom', 'text', '', 'si', 'no', 'consulta', 'gestio'],
  ['cognom2', '2n cognom', 'text', '', 'no', 'no', 'consulta', 'gestio'],
  ['estat', 'Estat', 'llista', 'actiu|baixa laboral|permís|substitut|baixa', 'si', 'no', 'edicio', 'gestio'],
  ['nif', 'NIF', 'nif', '', 'no', 'si', 'edicio', 'gestio'],
  ['data_naixement', 'Data naixement', 'data', '', 'no', 'no', 'edicio', 'gestio'],
  ['nacionalitat', 'Nacionalitat', 'text', '', 'no', 'no', 'edicio', 'gestio'],
  ['email', 'Correu institutjoanmiro', 'correu', '@institutjoanmiro.cat', 'no', 'si', 'consulta', 'gestio'],
  ['telefon', 'Telèfon', 'text', '', 'no', 'no', 'edicio', 'gestio'],
  ['adreca', 'Adreça (carrer i número)', 'text', '', 'no', 'no', 'edicio', 'gestio'],
  ['poblacio', 'Població', 'text', '', 'no', 'no', 'edicio', 'gestio'],
  ['codi_postal', 'Codi postal', 'text', '', 'no', 'no', 'edicio', 'gestio'],
  ['provincia', 'Província', 'text', '', 'no', 'no', 'edicio', 'gestio'],
  ['jornada', 'Jornada', 'llista', 'Sencera|1/2|⅔', 'no', 'no', 'edicio', 'gestio'],
  ['situacio', 'Situació laboral', 'llista', 'Definitiu|Comissió de serveis|Provisional|Interí|Substitut', 'no', 'no', 'edicio', 'gestio'],
  ['data_arribada_centre', 'Data arribada al centre', 'data', '', 'no', 'no', 'edicio', 'gestio'],
  ['prova', 'Fitxa de prova', 'si_no', '', 'no', 'no', 'edicio', 'gestio'],
];
// PAS 33: camps que han d'estar plens a cada fitxa (avís de dades incompletes a la graella)
const COMPLETESA = {
  professorat: ['nom', 'cognom1', 'estat', 'nif', 'especialitat', 'data_naixement', 'nacionalitat', 'email', 'telefon', 'adreca', 'poblacio', 'codi_postal', 'provincia', 'jornada', 'situacio'],
  pas: ['nom', 'cognom1', 'estat', 'nif', 'data_naixement', 'nacionalitat', 'email', 'telefon', 'adreca', 'poblacio', 'codi_postal', 'provincia', 'jornada', 'situacio']
};
// PAS 87: també 2 i 3 mesos i tot el curs (des de l'inici de classes, dates clau del calendari); per defecte, tot el curs
const PERIODES_RETARDS = { '1 setmana': 7, '2 setmanes': 14, '3 setmanes': 21, '1 mes': 30, '2 mesos': 61, '3 mesos': 92, 'tot el curs': 366 };
const esProva_ = (r) => norm_(r.prova) === 'sí' || norm_(r.prova) === 'si';
const PAS_ARXIVATS = ['categoria', 'horari', 'carrec'];
// PAS 30: equips docents de cada grup-classe (document «Equips docents 26-27»): [nom, 1r cognom, 2n cognom] o el nom tal com era
// si no s'ha trobat al llistat del professorat. creaEquipsDocents() en fa un equip per grup (EQ-1ESOA…) amb els membres.
const EQUIPS_DOCENTS = {"1r ESO A":[["Nora","Manchado","Safont"],["Asunción","Muñoz","Cantueso"],["Josep","De Nicolás","Roman"],["Gemma","Montero","Carpio"],["Adria","Boix","Argemi"],["Laura","León","García"],["Cristina","Mora","Lobato"],["Gonzalo","Flox","Chillarón"],["Daniel","Álvarez","Gorgojo"],["Anna","Nos","Ripollés"],["Deborah","Silvestre","Terron"],["Patricia","Gelis","Doblado"],["Begoña","Balaña","Alonso"],["Noelia","Torrego","Solana"],["Romà","Mendoza","Niella"],["Marco","Albano",""],["Xavier","Garcia","Ros"],["Carla","Sancho",""],["Archi","Montañés","Sales"],["Tania","Biscarri","Israel"],["Ferran","Adam","Chavarría"]],"1r ESO B":[["Noelia","Torrego","Solana"],["Elisabet","Armengol","Gimeno"],["Josep","De Nicolás","Roman"],["Nora","Manchado","Safont"],["Adria","Boix","Argemi"],["Josep","Fas","Coma"],["Genis","Prats","Pueyo"],["Gonzalo","Flox","Chillarón"],["Daniel","Álvarez","Gorgojo"],["Anna","Nos","Ripollés"],["Patricia","Gelis","Doblado"],["Ana Isabel","Ridruejo","Millán"],["Silke","Fresno","Moreno"],["Marco","Albano",""],["Xavier","Garcia","Ros"],["Carla","Sancho",""],["Archi","Montañés","Sales"],["Tania","Biscarri","Israel"],["Ferran","Adam","Chavarría"],["Cristina","Mora","Lobato"]],"1r ESO C":[["Gemma","Montero","Carpio"],["Nora","Manchado","Safont"],["Josep","De Nicolás","Roman"],["Adria","Boix","Argemi"],["Laura","León","García"],["Cristina","Mora","Lobato"],["Carlos","Carrasco","Córdoba"],["Daniel","Álvarez","Gorgojo"],["Anna","Nos","Ripollés"],["Patricia","Gelis","Doblado"],["Begoña","Balaña","Alonso"],["Noelia","Torrego","Solana"],["Silke","Fresno","Moreno"],["Marco","Albano",""],["Xavier","Garcia","Ros"],["Carla","Sancho",""],["Archi","Montañés","Sales"],["Tania","Biscarri","Israel"],["Ferran","Adam","Chavarría"]],"1r ESO D":[["Josep","Fas","Coma"],["Dolors","Mateo","García"],["Josep","De Nicolás","Roman"],["Sergi","Batlle","Ferrer"],["Adria","Boix","Argemi"],["Genis","Prats","Pueyo"],["Carlos","Carrasco","Córdoba"],["Daniel","Álvarez","Gorgojo"],["Anna","Nos","Ripollés"],["Patricia","Gelis","Doblado"],["Ana Isabel","Ridruejo","Millán"],["Josep","Sunyer","Monfort"],["Silke","Fresno","Moreno"],["Marco","Albano",""],["Xavier","Garcia","Ros"],["Carla","Sancho",""],["Archi","Montañés","Sales"],["Tania","Biscarri","Israel"],["Ferran","Adam","Chavarría"],["Cristina","Mora","Lobato"]],"2n ESO A":[["Vanesa","García","Rovira"],["Elisabet","Armengol","Gimeno"],["Dolors","Mateo","García"],["Montse","Díaz","Gutiérrez"],["Nora","Manchado","Safont"],["José Maria","Navero","Cazorla"],["Gonzalo","Flox","Chillarón"],["José Luís","Blanco","Martínez"],["Patricia","Gelis","Doblado"],["Laura","García","Salgado"],["Miquel","de los Cobos","Ruiz"],["Xavier","Figueredo","Rodríguez"],["Marco","Albano",""],["Archi","Montañés","Sales"],["Carla","Sancho",""],["Montse","Roquet","Pugès"],["Josep","De Nicolás","Roman"],["Raquel","Vilda","Andrés"]],"2n ESO B":[["Arnau","Baldoví","Fletes"],["Dolors","Mateo","García"],["Eva","Carretero","Ordoñez"],["Nora","Manchado","Safont"],["Mireia","Burguès","Vela"],["Beatriz","Martínez","Pascual"],["Gonzalo","Flox","Chillarón"],["José Luís","Blanco","Martínez"],["Patricia","Gelis","Doblado"],["Antonia","Salido","Porcel"],["Joan","Florit","Llorens"],["Ernesto","Prieto","Merino"],["Marco","Albano",""],["Archi","Montañés","Sales"],["Carla","Sancho",""],["Montse","Roquet","Pugès"],["Josep","De Nicolás","Roman"],["Raquel","Vilda","Andrés"]],"2n ESO C":[["Ernesto","Prieto","Merino"],["Tania","Biscarri","Israel"],["Elisabet","Armengol","Gimeno"],["Arnau","Baldoví","Fletes"],["Gemma","Munné","Esteban"],["Montse","Díaz","Gutiérrez"],["Gemma","Montero","Carpio"],["Deborah","Silvestre","Terron"],["José Maria","Navero","Cazorla"],["Vanesa","García","Rovira"],["Gonzalo","Flox","Chillarón"],["Eugenia","Colell","Sort"],["Esther","Saranga",""],["Asunción","Muñoz","Cantueso"],["José Luís","Blanco","Martínez"],["Patricia","Gelis","Doblado"],["Laura","García","Salgado"],["Miquel","de los Cobos","Ruiz"],["Ana Isabel","Ridruejo","Millán"],["Marco","Albano",""],["Archi","Montañés","Sales"],["Carla","Sancho",""],["Montse","Roquet","Pugès"],["Josep","De Nicolás","Roman"],["Raquel","Vilda","Andrés"]],"2n ESO D":[["Miquel","de los Cobos","Ruiz"],["Balbi","Iglesias","Ferrer"],["Arnau","Baldoví","Fletes"],["Gemma","Munné","Esteban"],["Eva","Carretero","Ordoñez"],["Gemma","Montero","Carpio"],["Deborah","Silvestre","Terron"],["Josep","Fas","Coma"],["Beatriz","Martínez","Pascual"],["Gonzalo","Flox","Chillarón"],["Eugenia","Colell","Sort"],["Esther","Saranga",""],["Asunción","Muñoz","Cantueso"],["José Luís","Blanco","Martínez"],["Patricia","Gelis","Doblado"],["Antonia","Salido","Porcel"],["Ernesto","Prieto","Merino"],["Marco","Albano",""],["Archi","Montañés","Sales"],["Carla","Sancho",""],["Montse","Roquet","Pugès"],["Josep","De Nicolás","Roman"],["Raquel","Vilda","Andrés"]],"3r ESO A":[["Joan","Florit","Llorens"],["Balbi","Iglesias","Ferrer"],["Elisabet","Armengol","Gimeno"],["Sergi","Batlle","Ferrer"],["Montse","Díaz","Gutiérrez"],["Josep","Fas","Coma"],["Eugenia","Colell","Sort"],["Carlos","Carrasco","Córdoba"],["Daniel","Álvarez","Gorgojo"],["Gemma","Gamarra","Rúbio"],["Xavier","Figueredo","Rodríguez"],["Sergi","Rodríguez","Toha"],["Raquel","Vilda","Andrés"],["Arnau","Baldoví","Fletes"],["Marco","Albano",""],["Archi","Montañés","Sales"],["Carla","Sancho",""],["Xavier","Garcia","Ros"],["Eva","Carretero","Ordoñez"]],"3r ESO B":[["Genis","Prats","Pueyo"],["Dolors","Mateo","García"],["Elisabet","Armengol","Gimeno"],["Adria","Boix","Argemi"],["Montse","Díaz","Gutiérrez"],["Laura","León","García"],["Carlos","Carrasco","Córdoba"],["Xavier","Garcia","Ros"],["Silke","Fresno","Moreno"],["Lluis","Marías","Barber"],["Mar","Martín","Navarro"],["Raquel","Vilda","Andrés"],["Marco","Albano",""],["Archi","Montañés","Sales"],["Carla","Sancho",""],["Eva","Carretero","Ordoñez"]],"3r ESO C":[["Ferran","Adam","Chavarría"],["Nora","Manchado","Safont"],["Elisabet","Armengol","Gimeno"],["Sergi","Batlle","Ferrer"],["Montse","Díaz","Gutiérrez"],["José Maria","Navero","Cazorla"],["Eugenia","Colell","Sort"],["Carlos","Carrasco","Córdoba"],["Daniel","Álvarez","Gorgojo"],["Xavier","Garcia","Ros"],["Sergi","Rodríguez","Toha"],["Raquel","Vilda","Andrés"],["Arnau","Baldoví","Fletes"],["Marco","Albano",""],["Archi","Montañés","Sales"],["Carla","Sancho",""],["Eva","Carretero","Ordoñez"]],"3r ESO D":[["Raquel","Vilda","Andrés"],["Dolors","Mateo","García"],["Elisabet","Armengol","Gimeno"],["Adria","Boix","Argemi"],["Montse","Díaz","Gutiérrez"],["Laura","León","García"],["Genis","Prats","Pueyo"],["Carlos","Carrasco","Córdoba"],["Xavier","Garcia","Ros"],["Silke","Fresno","Moreno"],["Joan","Florit","Llorens"],["Mar","Martín","Navarro"],["Arnau","Baldoví","Fletes"],["Marco","Albano",""],["Archi","Montañés","Sales"],["Carla","Sancho",""],["Eva","Carretero","Ordoñez"]],"4t ESO A":[["Pere","Rios","Marin"],["Josep","De Nicolás","Roman"],["Arnau","Baldoví","Fletes"],["Balbi","Iglesias","Ferrer"],["Sergi","Batlle","Ferrer"],["Gemma","Montero","Carpio"],["Adria","Boix","Argemi"],["Genis","Prats","Pueyo"],["Cristina","González","Simón"],["Beatriz","Martínez","Pascual"],["José Luís","Blanco","Martínez"],["Laura","García","Salgado"],["Antonia","Salido","Porcel"],["Gemma","Munné","Esteban"],["Noelia","Torrego","Solana"],["Lluis","Marías","Barber"],["Xavier","Figueredo","Rodríguez"],["Esther","Saranga",""],["Ferran","Adam","Chavarría"],["Anna","Nos","Ripollés"],["Marc","Monereo","Cuscó"],["Mar","Martín","Navarro"],["Oscar","Rescalvo","Palomares"],["Romà","Mendoza","Niella"],["Patricia","Gelis","Doblado"],["Archi","Montañés","Sales"],["Carla","Sancho",""],["Marco","Albano",""],["Gonzalo","Flox","Chillarón"],["Ernesto","Prieto","Merino"]],"4t ESO B":[["Cristina","González","Simón"],["Josep","De Nicolás","Roman"],["Arnau","Baldoví","Fletes"],["Balbi","Iglesias","Ferrer"],["Sergi","Batlle","Ferrer"],["Gemma","Montero","Carpio"],["Adria","Boix","Argemi"],["Mireia","Burguès","Vela"],["Genis","Prats","Pueyo"],["Beatriz","Martínez","Pascual"],["José Luís","Blanco","Martínez"],["Antonia","Salido","Porcel"],["Laura","García","Salgado"],["Gemma","Munné","Esteban"],["Noelia","Torrego","Solana"],["Lluis","Marías","Barber"],["Xavier","Figueredo","Rodríguez"],["Esther","Saranga",""],["Ferran","Adam","Chavarría"],["Anna","Nos","Ripollés"],["Marc","Monereo","Cuscó"],["Mar","Martín","Navarro"],["Oscar","Rescalvo","Palomares"],["Romà","Mendoza","Niella"],["Patricia","Gelis","Doblado"],["Archi","Montañés","Sales"],["Carla","Sancho",""],["Marco","Albano",""],["Gonzalo","Flox","Chillarón"],["Ernesto","Prieto","Merino"]],"4t ESO C":[["Laura","García","Salgado"],["Josep","De Nicolás","Roman"],["Arnau","Baldoví","Fletes"],["Balbi","Iglesias","Ferrer"],["Sergi","Batlle","Ferrer"],["Gemma","Montero","Carpio"],["Adria","Boix","Argemi"],["Eva","Carretero","Ordoñez"],["Pere","Rios","Marin"],["Cristina","González","Simón"],["Gonzalo","Flox","Chillarón"],["Eugenia","Colell","Sort"],["Beatriz","Martínez","Pascual"],["José Luís","Blanco","Martínez"],["Antonia","Salido","Porcel"],["Gemma","Munné","Esteban"],["Noelia","Torrego","Solana"],["Lluis","Marías","Barber"],["Xavier","Figueredo","Rodríguez"],["Esther","Saranga",""],["Ferran","Adam","Chavarría"],["Anna","Nos","Ripollés"],["Marc","Monereo","Cuscó"],["Mar","Martín","Navarro"],["Oscar","Rescalvo","Palomares"],["Romà","Mendoza","Niella"],["Patricia","Gelis","Doblado"],["Archi","Montañés","Sales"],["Carla","Sancho",""],["Marco","Albano",""],["Ernesto","Prieto","Merino"]],"4t ESO D":[["Gonzalo","Flox","Chillarón"],["Josep","De Nicolás","Roman"],["Arnau","Baldoví","Fletes"],["Balbi","Iglesias","Ferrer"],["Sergi","Batlle","Ferrer"],["Gemma","Montero","Carpio"],["Adria","Boix","Argemi"],["Eva","Carretero","Ordoñez"],["Mireia","Burguès","Vela"],["Cristina","González","Simón"],["Eugenia","Colell","Sort"],["Beatriz","Martínez","Pascual"],["Antonia","Salido","Porcel"],["Laura","García","Salgado"],["Gemma","Munné","Esteban"],["Noelia","Torrego","Solana"],["Lluis","Marías","Barber"],["Xavier","Figueredo","Rodríguez"],["Esther","Saranga",""],["Ferran","Adam","Chavarría"],["Anna","Nos","Ripollés"],["Marc","Monereo","Cuscó"],["Mar","Martín","Navarro"],["Oscar","Rescalvo","Palomares"],["Romà","Mendoza","Niella"],["Patricia","Gelis","Doblado"],["Archi","Montañés","Sales"],["Carla","Sancho",""],["Marco","Albano",""],["Ernesto","Prieto","Merino"]],"1r ESO GR":[["Asunción","Muñoz","Cantueso"],["Deborah","Silvestre","Terron"],["Sergi","Rofes","Barceló"],["Anna","Nos","Ripollés"],["Gemma","Munné","Esteban"],["Josep","De Nicolás","Roman"],["Adria","Boix","Argemi"],["Gonzalo","Flox","Chillarón"],["Daniel","Álvarez","Gorgojo"],["Nora","Manchado","Safont"]],"2n ESO GR":[["Asunción","Muñoz","Cantueso"],["Deborah","Silvestre","Terron"],["Sergi","Rofes","Barceló"],["Anna","Nos","Ripollés"],["Gemma","Munné","Esteban"],["Arnau","Baldoví","Fletes"],["Gemma","Montero","Carpio"],["Gonzalo","Flox","Chillarón"],["Eugenia","Colell","Sort"],["Esther","Saranga",""],["Patricia","Gelis","Doblado"],["Tania","Biscarri","Israel"],["José Luís","Blanco","Martínez"],["Ernesto","Prieto","Merino"]],"1r BAT A":[["Adria","Boix","Argemi"],["Balbi","Iglesias","Ferrer"],["Montse","Roquet","Pugès"],["Daniel","Álvarez","Gorgojo"],["Marc","Monereo","Cuscó"],["Beatriz","Martínez","Pascual"],["Ferran","Adam","Chavarría"],["Romà","Mendoza","Niella"],["Anna","Nos","Ripollés"],["Miquel","de los Cobos","Ruiz"],["Asunción","Muñoz","Cantueso"],["Archi","Montañés","Sales"],["Marco","Albano",""],["Lluis","Marías","Barber"],["Joan","Florit","Llorens"],["Mireia","Burguès","Vela"]],"1r BAT B":[["Sergi","Rofes","Barceló"],["Balbi","Iglesias","Ferrer"],["Sergi","Batlle","Ferrer"],["Ana Isabel","Ridruejo","Millán"],["Daniel","Álvarez","Gorgojo"],["Marc","Monereo","Cuscó"],["Cristina","Mora","Lobato"],["Oscar","Rescalvo","Palomares"],["Mar","Martín","Navarro"],["Sergi","Rodríguez","Toha"],["Pere","Rios","Marin"],["Gemma","Munné","Esteban"],["Esther","Saranga",""],["Asunción","Muñoz","Cantueso"],["Archi","Montañés","Sales"],["Marco","Albano",""],["Lluis","Marías","Barber"],["Joan","Florit","Llorens"],["Mireia","Burguès","Vela"]],"1r BAT C":[["Laura","León","García"],["Balbi","Iglesias","Ferrer"],["Sergi","Batlle","Ferrer"],["Ana Isabel","Ridruejo","Millán"],["Daniel","Álvarez","Gorgojo"],["Marc","Monereo","Cuscó"],["Cristina","González","Simón"],["Eugenia","Colell","Sort"],["Esther","Saranga",""],["Olga","Garcia","Chacón"],["Pere","Rios","Marin"],["Gemma","Munné","Esteban"],["Asunción","Muñoz","Cantueso"],["Archi","Montañés","Sales"],["Marco","Albano",""],["Lluis","Marías","Barber"],["Joan","Florit","Llorens"],["Mireia","Burguès","Vela"]],"2n BAT A":[["Eugenia","Colell","Sort"],["Dolors","Mateo","García"],["Eva","Carretero","Ordoñez"],["Montse","Roquet","Pugès"],["Marc","Monereo","Cuscó"],["José Maria","Navero","Cazorla"],["Xavier","Figueredo","Rodríguez"],["Raquel","Vilda","Andrés"],["Sergi","Rofes","Barceló"],["Lluis","Marías","Barber"],["Sergi","Rodríguez","Toha"],["Marco","Albano",""],["Carla","Sancho",""],["Mireia","Burguès","Vela"]],"2n BAT B":[["Dolors","Mateo","García"],["Eva","Carretero","Ordoñez"],["Montse","Roquet","Pugès"],["Marc","Monereo","Cuscó"],["Josep","Fas","Coma"],["Cristina","Mora","Lobato"],["Oscar","Rescalvo","Palomares"],["Josep","Sunyer","Monfort"],["Sergi","Rofes","Barceló"],["Elisabet","Armengol","Gimeno"],["Joan","Florit","Llorens"],["Sergi","Rodríguez","Toha"],["Archi","Montañés","Sales"],["Marco","Albano",""],["Carla","Sancho",""],["Mireia","Burguès","Vela"],["Montse","Díaz","Gutiérrez"]],"2n BAT C":[["Montse","Díaz","Gutiérrez"],["Josep","De Nicolás","Roman"],["Montse","Roquet","Pugès"],["Marc","Monereo","Cuscó"],["José Maria","Navero","Cazorla"],["Cristina","González","Simón"],["Oscar","Rescalvo","Palomares"],["Olga","Garcia","Chacón"],["Pere","Rios","Marin"],["Elisabet","Armengol","Gimeno"],["Archi","Montañés","Sales"],["Mireia","Burguès","Vela"]]};
// PAS 24: el nivell consulta del professorat només veu aquests camps (la resta passen a «des d'edició»)
const PROFESSORAT_CONSULTA = ['nom', 'cognom1', 'cognom2', 'especialitat', 'email_xtec', 'email', 'carrec'];
const GRUPS_1R = ['1r ESO A', '1r ESO B', '1r ESO C', '1r ESO D', '1r ESO GR'];
const GRUPS_2N = ['2n ESO A', '2n ESO B', '2n ESO C', '2n ESO D', '2n ESO GR'];
const OPTATIVES_1R = ['Alemany', 'Francès', 'Italià', 'Anglès', 'Tècniques d\'estudi', 'Esports de raqueta', 'Taller de matemàtiques', 'Taller d\'expressió'];
const OPTATIVES_2N = ['Alemany', 'Francès', 'Italià', 'Anglès', 'Taller d\'expressió', 'Expressió artística', 'Esports de raqueta'];
// PAS 29: 3r i 4t d'ESO (amb els grups UEC) i batxillerat
const GRUPS_3R = ['3r ESO A', '3r ESO B', '3r ESO C', '3r ESO D', '3r ESO E', '3r ESO GR', '3r ESO UEC'];
const GRUPS_4T = ['4t ESO A', '4t ESO B', '4t ESO C', '4t ESO D', '4t ESO E', '4t ESO GR', '4t ESO UEC'];
const GRUPS_ESO = GRUPS_1R.concat(GRUPS_2N, GRUPS_3R, GRUPS_4T);
const GRUPS_1BAT = ['1r BAT A', '1r BAT B', '1r BAT C'];
const GRUPS_2BAT = ['2n BAT A', '2n BAT B', '2n BAT C'];
const OPTATIVES_3R = ['Alemany', 'Francès', 'Italià', 'Anglès', 'Teatre', 'Esports de raqueta', 'Cultura científica'];
const ITINERARIS_4T = ['Tecnològic', 'Científic', 'Social', 'Humanístic', 'Artístic'];
const ITINERARIS_BAT = ['Tecnològic', 'Científic', 'Social', 'Humanístic'];
// Matèries de cada franja de 4t (canvien cada curs: l'admin del mòdul les pot editar a «Gestió camps»)
const FRANJA1_4T = ['Física-Química-Tec', 'Física-Química-Cien-G1', 'Física-Química-Cien-G2', 'Biologia-G1', 'Informàtica-Soc-G1', 'Economia-G2', 'Filosofia', 'EVIP'];
const FRANJA2_4T = ['Informàtica-Tec', 'Física-Química-Cien-G1', 'Biologia-G2', 'Informàtica-Soc-G2', 'Economia-G1', 'Llatí', 'Música'];
const FRANJA3_4T = ['Francès', 'Alemany', 'Italià', 'Emprenedoria-G1', 'Emprenedoria-G2', 'Tecnologia'];
const ESTATS_ALUMNAT = ['promociona', 'repeteix 1r', 'repeteix 2n', 'repeteix 3r', 'repeteix 4t', 'alumne extern', 'baixa'];
const ESTATS_BAT = ['promociona', 'repeteix 1r BAT', 'repeteix 2n BAT', 'alumne extern', 'baixa'];
// PAS 28: nivells d'ESO en ordre (el tancament de curs fa avançar «promociona» al següent) i decisió de final de curs
const NIVELLS_ESO = ['1r ESO', '2n ESO', '3r ESO', '4t ESO'];
const NIVELLS_ALUMNAT = NIVELLS_ESO;
const NIVELLS_BAT = ['1r BAT', '2n BAT'];
const DECISIONS = ['promociona', 'repeteix', 'baixa'];
// Etapes: nivells en ordre i com es diu «repeteix» a cada nivell. A 1r d'ESO no hi ha «promociona» (vénen de primària).
const ETAPES = {
  alumnat: { nivells: NIVELLS_ESO, repeteix: (n) => 'repeteix ' + String(n).split(' ')[0], primerSensePromocio: true },
  batxillerat: { nivells: NIVELLS_BAT, repeteix: (n) => 'repeteix ' + n, primerSensePromocio: false },
};
// Camps que només s'omplen en alguns nivells (la resta, a tots). n = 1, 2, 3, 4 dins de l'etapa.
const QUART_ESO = ['itinerari', 'franja1', 'franja2', 'franja3', 'mates_orientacio', 'mates_pares', 'catala_4t', 'castella_4t'];
const DIV_ESO_ = ['div_mates', 'div_catala', 'div_castella'];   // PAS 141: de 1r a 3r ESO
function aplica_(modul, clau, n) {
  if (!n) return true;
  if (modul === 'alumnat') {
    if (clau === 'optativa_2n') return n >= 2;
    if (clau === 'optativa_3r') return n >= 3;
    if (QUART_ESO.indexOf(clau) >= 0) return n === 4;
    if (DIV_ESO_.indexOf(clau) >= 0) return n <= 3;   // PAS 141: a 4t ESO, Mates 4t, Català 4t i Castellà 4t (A, B o DIV)
  }
  if (modul === 'batxillerat') {
    if (/^m1_/.test(clau)) return n === 1;
    if (/^m2_/.test(clau) || clau === 'materies_soltes') return n === 2;
  }
  return true;
}
const restringit_ = (modul, clau) => !!ETAPES[modul] && ETAPES[modul].nivells.some((x, i) => !aplica_(modul, clau, i + 1));
const CAMPS_ALUMNAT = [
  ['nom', 'Nom', 'text', '', 'si', 'no', 'consulta', 'gestio'],
  ['cognom1', '1r cognom', 'text', '', 'si', 'no', 'consulta', 'gestio'],
  ['cognom2', '2n cognom', 'text', '', 'no', 'no', 'consulta', 'gestio'],
  ['nivell', 'Nivell', 'llista', NIVELLS_ALUMNAT.join('|'), 'si', 'no', 'consulta', 'gestio'],
  ['grup_anterior', 'Grup-Classe 25-26', 'llista', GRUPS_ESO.join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['grup_actual', 'Grup-Classe 26-27', 'llista', GRUPS_ESO.join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['estat', 'Estat', 'llista', ESTATS_ALUMNAT.join('|'), 'si', 'no', 'consulta', 'gestio'],
  ['decisio_final', 'Decisió final', 'llista', DECISIONS.join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['pendents', 'Pendents', 'text', '', 'no', 'no', 'consulta', 'gestio'],
  ['optativa_1r', 'Optativa 1r', 'llista', OPTATIVES_1R.join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['optativa_2n', 'Optativa 2n', 'llista', OPTATIVES_2N.join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['optativa_3r', 'Optativa 3r', 'llista', OPTATIVES_3R.join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['itinerari', 'Itinerari 4t', 'llista', ITINERARIS_4T.join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['franja1', 'Franja 1', 'llista', FRANJA1_4T.join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['franja2', 'Franja 2', 'llista', FRANJA2_4T.join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['franja3', 'Franja 3', 'llista', FRANJA3_4T.join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['mates_orientacio', 'Mates 4t', 'llista', 'A|B|DIV', 'no', 'no', 'consulta', 'gestio'],   // PAS 141: abans «Orientació mates»
  ['mates_pares', 'Mates (pares)', 'llista', 'A|B|DIV', 'no', 'no', 'consulta', 'gestio'],
  ['catala_4t', 'Català 4t', 'llista', 'A|B|DIV', 'no', 'no', 'consulta', 'gestio'],
  ['castella_4t', 'Castellà 4t', 'llista', 'A|B|DIV', 'no', 'no', 'consulta', 'gestio'],
  ['div_mates', 'Div. mates', 'si_no', '', 'no', 'no', 'consulta', 'gestio'],
  ['div_catala', 'Div. català', 'si_no', '', 'no', 'no', 'consulta', 'gestio'],
  ['div_castella', 'Div. castellà', 'si_no', '', 'no', 'no', 'consulta', 'gestio'],
  ['nouvingut', 'Nouvingut', 'si_no', '', 'no', 'no', 'consulta', 'gestio'],
  ['data_arribada', 'Data arribada', 'data', '', 'no', 'no', 'consulta', 'gestio'],
  ['pi_psp', 'PI/PSP', 'si_no', '', 'no', 'no', 'consulta', 'gestio'],
  ['nese_a', 'NESE-A', 'si_no', '', 'no', 'no', 'consulta', 'gestio'],
  ['nese_b', 'NESE-B', 'si_no', '', 'no', 'no', 'consulta', 'gestio'],
  ['nee', 'NEE', 'si_no', '', 'no', 'no', 'consulta', 'gestio'],
  ['aut_imatge', 'Aut. imatge', 'llista', 'sí|no', 'no', 'no', 'consulta', 'gestio'],
  ['aut_dies_especials', 'Aut. dies especials', 'llista', 'sí|no', 'no', 'no', 'consulta', 'gestio'],
  ['aut_medicaments', 'Aut. medicaments', 'llista', 'sí|no', 'no', 'no', 'consulta', 'gestio'],
  ['aut_sortida_metge', 'Aut. sortida metge', 'llista', 'sí|no', 'no', 'no', 'consulta', 'gestio'],
  ['aut_sortida_1a_6a', 'Aut. sortida 1a/6a', 'llista', 'sí|no', 'no', 'no', 'consulta', 'gestio'],
  ['observacions', 'Observacions', 'text', '', 'no', 'no', 'consulta', 'gestio'],
];
// PAS 29 · matèries de batxillerat: una columna sí/no per matèria (i per grup quan n'hi ha més d'un: G1, G2…).
// [clau, nom, capçaleres del full de registre que s'hi importen]. m1_ = 1r BAT, m2_ = 2n BAT.
const MATERIES_1BAT = [
  ['m1_mates_tec', 'Matemàtiques (tec.)', ['mates-tec']], ['m1_mates_cient', 'Matemàtiques (cient.)', ['mates-cient']],
  ['m1_mates_soc_g1', 'Mat. aplicades CS G1', ['mates socials-g1']], ['m1_mates_soc_g2', 'Mat. aplicades CS G2', ['mates socials-g2']],
  ['m1_llati', 'Llatí', ['llatí']], ['m1_grec', 'Grec', ['grec']],
  ['m1_tecno', 'Tecnologia i enginyeria', ['tecnologia i enginyeria']], ['m1_dibuix', 'Dibuix tècnic', ['d. tècnic']],
  ['m1_biogeo', 'Biologia i geologia', ['biologiageo']],
  ['m1_fq_tec', 'Física i química (tec.)', ['físicaquímica- tec']], ['m1_fq_cient', 'Física i química (cient.)', ['físicaquímica- cient']],
  ['m1_economia_g1', 'Economia G1', ['economia-g1']], ['m1_economia_g2', 'Economia G2', ['economia-g2']],
  ['m1_hc_g1', 'Hist. món contemporani G1', ['h.comtemp-g1', 'h.contemp-g1']], ['m1_hc_g2', 'Hist. món contemporani G2', ['h.comtemp-g2', 'h.contemp-g2']],
  ['m1_amp_fis_tec', 'Ampliació física (tec.)', ['ampliacio fisica- tec']], ['m1_amp_fis_cient', 'Ampliació física (cient.)', ['ampliacio fisica-cient']],
  ['m1_amp_qui_tec', 'Ampliació química (tec.)', ['ampliació química tec']], ['m1_amp_qui_cient', 'Ampliació química (cient.)', ['ampliació química cient']],
  ['m1_robotica', 'Robòtica', ['robòtica']], ['m1_biomedicina', 'Biomedicina', ['biomedicina']], ['m1_programacio', 'Programació', ['programació']],
  ['m1_amp_bio', 'Ampliació biologia', ['ampliació bio']], ['m1_amp_geo', 'Ampliació geologia', ['ampliació geo']],
  ['m1_prob_socials', 'Problemàtiques socials', ['prob. socials']], ['m1_creacio_lit', 'Creació literària', ['cr. literaria']],
  ['m1_func_empresa', 'Funcionament de l\'empresa', ['func. empresa']], ['m1_mon_classic', 'Món clàssic', ['món clàssic']],
  ['m1_ciutadania', 'Ciutadania, política i dret', ['ciu. pol. i dret']], ['m1_fopp', 'FOPP', ['fopp']], ['m1_psicologia', 'Psicologia', ['psicologia']],
  ['m1_lit_universal', 'Literatura universal', ['lit. universal']],
  ['m1_frances', 'Francès', ['francès']], ['m1_alemany', 'Alemany', ['alemany']], ['m1_italia', 'Italià', ['italià']],
];
const MATERIES_2BAT = [
  ['m2_mates_tec', 'Matemàtiques II (tec.)', ['mates tec']], ['m2_mates_cient', 'Matemàtiques II (cient.)', ['mates cient']],
  ['m2_mates_soc', 'Mat. aplicades CS II', ['mates (social)']], ['m2_llati', 'Llatí II', ['llatí']], ['m2_grec', 'Grec II', ['grec']],
  ['m2_tecno', 'Tecnologia i enginyeria II', ['t.industrial']], ['m2_dibuix', 'Dibuix tècnic II', ['d. tècnic']],
  ['m2_biologia', 'Biologia', ['biologia']], ['m2_quimica', 'Química', ['química']],
  ['m2_fisica_g1', 'Física G1', ['fisica g1']], ['m2_fisica_g2', 'Física G2', ['fisica g2']],
  ['m2_empresa', 'Empresa i disseny de models de negoci', ['empresa']], ['m2_geografia', 'Geografia', ['geografia']],
  ['m2_hart', 'Història de l\'art', ['h. art']], ['m2_lit_catalana', 'Literatura catalana', ['lit. catalana']],
  ['m2_lit_castellana', 'Literatura castellana', ['lit. castellana']], ['m2_cc_ambientals', 'Ciències ambientals', ['c. ambientals']],
  ['m2_frances', 'Francès II', ['francès']], ['m2_alemany', 'Alemany II', ['alemany']], ['m2_italia', 'Italià II', ['italià']],
];
const CAMPS_BATXILLERAT = [
  ['nom', 'Nom', 'text', '', 'si', 'no', 'consulta', 'gestio'],
  ['cognom1', '1r cognom', 'text', '', 'si', 'no', 'consulta', 'gestio'],
  ['cognom2', '2n cognom', 'text', '', 'no', 'no', 'consulta', 'gestio'],
  ['email', 'Correu institutjoanmiro', 'correu', '@institutjoanmiro.cat', 'no', 'si', 'consulta', 'gestio'],   // PAS 129: el correu de l'alumne/a (l'omple la importació del TR)
  ['nivell', 'Nivell', 'llista', NIVELLS_BAT.join('|'), 'si', 'no', 'consulta', 'gestio'],
  ['grup_anterior', 'Grup-Classe 25-26', 'llista', GRUPS_4T.concat(GRUPS_1BAT, GRUPS_2BAT).join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['grup_actual', 'Grup-Classe 26-27', 'llista', GRUPS_1BAT.concat(GRUPS_2BAT).join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['estat', 'Estat', 'llista', ESTATS_BAT.join('|'), 'si', 'no', 'consulta', 'gestio'],
  ['decisio_final', 'Decisió final', 'llista', DECISIONS.join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['itinerari', 'Itinerari', 'llista', ITINERARIS_BAT.join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['pendents', 'Pendents', 'text', '', 'no', 'no', 'consulta', 'gestio'],
  ['materies_soltes', 'Matèries soltes', 'text', '', 'no', 'no', 'consulta', 'gestio'],
].concat(MATERIES_1BAT.concat(MATERIES_2BAT).map((m) => [m[0], m[1], 'si_no', '', 'no', 'no', 'consulta', 'gestio']), [
  ['pi_psp', 'PI', 'si_no', '', 'no', 'no', 'consulta', 'gestio'],
  ['aut_imatge', 'Aut. imatge', 'llista', 'sí|no', 'no', 'no', 'consulta', 'gestio'],
  ['aut_dies_especials', 'Aut. dies especials', 'llista', 'sí|no', 'no', 'no', 'consulta', 'gestio'],
  ['aut_medicaments', 'Aut. medicaments', 'llista', 'sí|no', 'no', 'no', 'consulta', 'gestio'],
  ['aut_sortida_metge', 'Aut. sortida metge', 'llista', 'sí|no', 'no', 'no', 'consulta', 'gestio'],
  ['aut_sortida_1a_6a', 'Aut. sortida 1a/6a', 'llista', 'sí|no', 'no', 'no', 'consulta', 'gestio'],
  ['observacions', 'Observacions', 'text', '', 'no', 'no', 'consulta', 'gestio'],
]);
// PAS 29: CONTROL D'ENTRADA · una fila per entrada amb retard (es registra des del web: «Nova entrada»)
// PAS 35: amonestacions (pestanya «amonestacions» d'ijm_alumnat_db). Els fets no surten a la graella: es veuen amb la icona.
const CAMPS_AMONESTACIONS = [
  // PAS 76: estat (blanc = res; vermell = sanció en curs; verd = sancionat). El posa la sanció (només l'administració).
  ['estat', 'Estat', 'llista', 'blanc|vermell|verd', 'no', 'no', 'consulta', 'gestio'],
  ['data_fets', 'Data dels fets', 'data', '', 'si', 'no', 'consulta', 'gestio'],
  ['alumne', 'Alumne/a', 'text', '', 'si', 'no', 'consulta', 'gestio'],
  ['nivell', 'Nivell', 'llista', ['1r ESO', '2n ESO', '3r ESO', '4t ESO', '1r BAT', '2n BAT'].join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['grup', 'Grup-Classe', 'text', '', 'no', 'no', 'consulta', 'gestio'],
  ['professor', 'Professor/a', 'text', '', 'si', 'no', 'consulta', 'gestio'],
  ['fets', 'Fets i circumstàncies', 'text', '', 'si', 'no', 'consulta', 'gestio'],
  ['pdf', 'PDF', 'text', '', 'no', 'no', 'consulta', 'gestio'],
  ['curs', 'Curs', 'text', '', 'no', 'no', 'consulta', 'gestio'],
  ['redactat_el', 'Redactada el', 'text', '', 'no', 'no', 'consulta', 'gestio'],
  ['id_alumne', 'Codi alumne', 'text', '', 'no', 'no', 'admin', 'gestio'],
  ['id_professor', 'Codi professor', 'text', '', 'no', 'no', 'admin', 'gestio'],
  ['id_sancio', 'Sanció', 'text', '', 'no', 'no', 'consulta', 'gestio'],   // PAS 76
];
// PAS 38: consell orientador de 4t d'ESO. Alumne, grup, curs, PDF i codi venen de l'alumnat o els posa GESTIO: no s'editen.
const ORIENTACIONS_CONSELL = ['Cursar estudis de Batxillerat (Cientificotecnològic)', 'Cursar estudis de Batxillerat (Humanístic)', 'Cursar estudis de Batxillerat (Social)',
  'Cursar estudis de Batxillerat (Artístic)', 'Cursar estudis de Formació Professional de Grau Mitjà (FPGM)',
  'Cursar estudis de Formació Professional Inicial (FPI) o Programes d\'inserció laboral', 'Romandre en el curs actual (repetir)'];
const RESULTATS_CONSELL = ['Ha assolit de manera excel·lent les competències dels àmbits i les matèries de l\'etapa',
  'Ha assolit de manera notable les competències dels àmbits i les matèries de l\'etapa', 'Ha assolit satisfactòriament les competències dels àmbits i les matèries de l\'etapa',
  'No ha assolit algunes de les competències dels àmbits i les matèries de l\'etapa', 'No ha assolit les competències dels àmbits i les matèries de l\'etapa'];
const VOLUNTAT_CONSELL = ORIENTACIONS_CONSELL.concat(['Incorporar-se al món laboral', 'Encara no ho sap']);
const CAMPS_CONSELL = [
  ['alumne', 'Alumne/a', 'text', '', 'no', 'no', 'consulta', 'clickedu'],
  ['grup', 'Grup-Classe', 'text', '', 'no', 'no', 'consulta', 'clickedu'],
  ['orientacio_inicial', 'Orientació inicial', 'llista', ORIENTACIONS_CONSELL.join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['resultat_final', 'Resultat final', 'llista', RESULTATS_CONSELL.join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['orientacio_final', 'Orientació final', 'llista', ORIENTACIONS_CONSELL.join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['voluntat_familia', 'Voluntat de la família/alumne', 'llista', VOLUNTAT_CONSELL.join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['observacions', 'Observacions', 'text', '', 'no', 'no', 'edicio', 'gestio'],
  ['pdf_inicial', 'PDF inicial', 'text', '', 'no', 'no', 'consulta', 'clickedu'],
  ['pdf_final', 'PDF final', 'text', '', 'no', 'no', 'consulta', 'clickedu'],
  ['curs', 'Curs', 'text', '', 'no', 'no', 'consulta', 'clickedu'],
  ['id_alumne', 'Codi alumne', 'text', '', 'no', 'no', 'admin', 'clickedu'],
];
// PAS 39: currículum. Matèries (nivell, nom, hores A i B, especialitat, grups) i grups (cada matèria × grup → especialitat)
const CAMPS_CURRICULUM = [
  ['nivell', 'Nivell', 'llista', NIVELLS_ESO.concat(NIVELLS_BAT, ['ESO-BAT']).join('|'), 'si', 'no', 'consulta', 'gestio'],   // PAS 59: ESO-BAT = multinivell
  ['materia', 'Matèria', 'text', '', 'si', 'no', 'consulta', 'gestio'],
  ['hores_a', 'Hores A', 'numero', '', 'si', 'no', 'consulta', 'gestio'],
  ['hores_b', 'Hores B', 'numero', '', 'no', 'no', 'consulta', 'gestio'],
  ['especialitat', 'Especialitat', 'llista', ESPECIALITATS.join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['grups', 'Grups', 'numero', '', 'no', 'no', 'consulta', 'gestio'],
  ['observacions', 'Observacions', 'text', '', 'no', 'no', 'consulta', 'gestio'],
  // PAS 43/45 (pestanya «Grups i distribució»): els grups de la matèria a partir dels grups-classe: «A, B» = dos grups
  // (separats), «A+B» = un grup (units), buit = un grup per cada grup-classe del nivell. El camp «Grups» queda inactiu (PAS 45).
  // «Docents a l'aula»: codocència (2 → les hores de professorat es dupliquen)
  ['grups_classe', 'Grups-classe', 'text', '', 'no', 'no', 'consulta', 'gestio'],
  ['docents', 'Docents a l\'aula', 'numero', '', 'no', 'no', 'consulta', 'gestio'],
];
const CAMPS_CURR_GRUPS = [
  ['nivell', 'Nivell', 'text', '', 'no', 'no', 'consulta', 'clickedu'],
  ['materia', 'Matèria', 'text', '', 'no', 'no', 'consulta', 'clickedu'],
  // PAS 46: el nom del grup surt dels grups-classe de la matèria (no s'edita aquí)
  ['grup', 'Grup', 'text', '', 'si', 'no', 'consulta', 'clickedu'],
  // PAS 41: les hores d'un grup es poden repartir entre especialitats (files «parts» del mateix grup): s'editen
  ['hores', 'Hores', 'numero', '', 'si', 'no', 'consulta', 'gestio'],
  ['especialitat', 'Especialitat que la imparteix', 'llista', ESPECIALITATS.join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['professor', 'Professor/a', 'llista', '', 'no', 'no', 'consulta', 'gestio'],
  ['id_materia', 'Codi matèria', 'text', '', 'no', 'no', 'admin', 'clickedu'],
  ['num_grup', 'Núm. grup', 'text', '', 'no', 'no', 'admin', 'clickedu'],
  // PAS 61: franja horària de les matèries de franja de 4t d'ESO (per al document dels equips docents)
  ['franja', 'Franja', 'llista', '1|2|3', 'no', 'no', 'consulta', 'gestio'],
  // PAS 92: suport a l'aula (codocència només d'aquest grup): hores de més d'un segon docent, a la mateixa hora que la
  // part principal del grup (p. ex. les 2 h A d'Anglès de 4t ESO B amb dues docents). No compta per sumar les hores del grup.
  ['suport', 'Suport a l\'aula', 'si_no', '', 'no', 'no', 'consulta', 'gestio'],
];
const PERIODES_AMON = { '1 setmana': 7, '2 setmanes': 14, '3 setmanes': 21, '1 mes': 30, '2 mesos': 61, '3 mesos': 92, 'tot el curs': 0 };
const CAMPS_CONTROL = [
  // PAS 72/76: estat de l'entrada: blanc = res; groc = justificat (no compta mai); vermell = sanció en curs; verd = sancionat.
  // El vermell i el verd els posa la sanció; el groc, l'administració del mòdul.
  ['estat', 'Estat', 'llista', 'blanc|groc|vermell|verd', 'no', 'no', 'consulta', 'gestio'],
  ['alumne', 'Alumne', 'text', '', 'si', 'no', 'consulta', 'gestio'],
  ['nivell', 'Nivell', 'llista', NIVELLS_ESO.concat(NIVELLS_BAT).join('|'), 'no', 'no', 'consulta', 'gestio'],
  ['grup', 'Grup-Classe', 'text', '', 'no', 'no', 'consulta', 'gestio'],
  ['data', 'Data', 'data', '', 'si', 'no', 'consulta', 'gestio'],
  ['hora', 'Hora', 'text', '', 'no', 'no', 'consulta', 'gestio'],
  ['id_alumne', 'Codi alumne', 'text', '', 'no', 'no', 'admin', 'gestio'],
  ['id_sancio', 'Sanció', 'text', '', 'no', 'no', 'consulta', 'gestio'],
];
// Capçaleres del full actual de professorat → clau del camp (per a importaProfessorat)
const IMPORTACIO_PROFESSORAT = {
  'nom': 'nom', '1r cognom': 'cognom1', '2n cognom': 'cognom2', 'nif': 'nif', 'especialitat': 'especialitat',
  'email xtec': 'email_xtec', 'email institutjoanmiro': 'email', 'jornada': 'jornada',
  'anys': 'anys', 'català': 'catala', 'catala': 'catala', 'càrrec': 'carrec', 'carrec': 'carrec',
};
// Capçaleres dels fulls de registre d'alumnat → clau del camp (per a importaAlumnat)
// (Les columnes «Grup-Classe aa-bb» es reconeixen a part: la de l'any més alt és el grup actual i l'altra, l'anterior.)
// Capçaleres dels fulls de registre → clau del camp (es comparen normalitzades: minúscules, sense accents ni signes).
// Les que comencen per «_» es tracten a part (imatge). PAS 29: 3r, 4t i batxillerat.
const IMPORTACIO_ALUMNAT = {
  'optativa 1r': 'optativa_1r', 'optativa 2n': 'optativa_2n', 'optativa 3r': 'optativa_3r', 'pendents': 'pendents', 'pendents 1r bat': 'pendents',
  'mat. soltes': 'materies_soltes', 'itinerari': 'itinerari', 'batxillerat': 'itinerari',
  'franja1': 'franja1', 'franja2': 'franja2', 'franja3': 'franja3', 'orientació mates': 'mates_orientacio', 'mates 4t': 'mates_orientacio', 'mates pares': 'mates_pares',
  'català 4t': 'catala_4t', 'castellà 4t': 'castella_4t',
  'div mates': 'div_mates', 'div català': 'div_catala', 'div castellà': 'div_castella',
  'nouvingut': 'nouvingut', 'data arribada': 'data_arribada', 'pi/psp': 'pi_psp', 'pi': 'pi_psp', 'nese-a': 'nese_a', 'nese-b': 'nese_b', 'nee': 'nee',
  'aut. imatge': 'aut_imatge', 'dies especials': 'aut_dies_especials', 'aut. dies especials': 'aut_dies_especials',
  'medicaments': 'aut_medicaments', 'aut. medicaments': 'aut_medicaments', 'medicament?': 'aut_medicaments',
  'sort metge': 'aut_sortida_metge', 'sortida metge': 'aut_sortida_metge', '1a/6a hora': 'aut_sortida_1a_6a',
  'no aut. imatge': '_no_imatge', 'drets imatge': '_drets_imatge',
};
// Capçaleres que no s'importen (decisions del PAS 29): preferències, dades temporals, ANS, RALC, núm. de matrícula…
const IMPORTACIO_IGNORA = ['num', 'num.', 'núm.', 'cognoms i nom', 'cognoms, nom', 'observacions', 'repetidor', 'ans', 'num. matrícula', 'núm. matrícula',
  'consell orientador', 'repetidor/soltes', 'pendents extraordinària', 'número ralc'];
const normCap_ = (k) => String(k == null ? '' : k).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9/?]+/g, ' ').trim();
// Noms d'optatives als fulls antics → nom de la llista
const OPTATIVA_ALIES = { 'c.científic': 'Taller de matemàtiques', 'c. científic': 'Taller de matemàtiques', 'construïm coneixement científic': 'Taller de matemàtiques',
  'esports raquetes': 'Esports de raqueta', 'raquetes': 'Esports de raqueta', 'iniciació als esports de raqueta': 'Esports de raqueta',
  'tecnificació en esports de raqueta': 'Esports de raqueta', 'anglès (reforç)': 'Anglès', 'opt. anglès': 'Anglès',
  'cons_mates': 'Taller de matemàtiques', 'cons mates': 'Taller de matemàtiques', 'cons. mates': 'Taller de matemàtiques' };
// Observacions dels fulls de registre → estat
const ESTAT_ALIES = { 'nou alumne': 'alumne extern', 'alumne nou': 'alumne extern', 'extern': 'alumne extern', 'alumne extern': 'alumne extern',
  'repetidor 1r': 'repeteix 1r', 'repetidor 2n': 'repeteix 2n', 'repetidor 3r': 'repeteix 3r', 'repetidor 4t': 'repeteix 4t',
  'repeteix 1r bat': 'repeteix 1r BAT', 'repeteix 2n bat': 'repeteix 2n BAT', 'repeteix 2n bat-soltes': 'repeteix 2n BAT', 'baixa': 'baixa' };
// Situació laboral: al full original són quatre columnes excloents (amb una X); a GESTIO és un sol camp
const SITUACIONS = { 'definitiu': 'Definitiu', 'comissió serveis': 'Comissió de serveis', 'comissio serveis': 'Comissió de serveis',
  'comissió de serveis': 'Comissió de serveis', 'provisional': 'Provisional', 'interí': 'Interí', 'interi': 'Interí' };
const CLAUS_SITUACIO_ANTIGUES = ['definitiu', 'comissio_serveis', 'provisional', 'interi'];
// Estat de cada docent (camp obligatori i de sistema: no es pot arxivar ni canviar de tipus)
//   actiu · baixa laboral · substitut : formen part del claustre d'aquest curs
//   baixa                             : ja no hi forma part (no pot entrar a GESTIO; es pot reactivar)
// Estat de l'alumnat: promociona · repeteix 1r · repeteix 2n · alumne extern · baixa (baixa = s'amaga per defecte)
const deBaixa_ = (r) => norm_(r.estat) === 'baixa';
const TIPUS = ['text', 'numero', 'data', 'llista', 'si_no', 'correu', 'nif', 'calculat'];
// PAS 23: aquests camps calculats ja no formen part del mòdul (el nom complet es compon on cal)
const CALCULATS_RETIRATS = ['nom_cognom', 'nom_complet', 'nom_cognoms'];
// Valors antics de jornada → valors de la llista
const JORNADA_ALIES = { 'completa': 'Sencera', 'sencera': 'Sencera', 'complet': 'Sencera', '1': 'Sencera', '1/1': 'Sencera',
  '1/2': '1/2', 'mitja': '1/2', 'mitja jornada': '1/2', '0,5': '1/2', '0.5': '1/2', '2/3': '⅔', '⅔': '⅔' };
const NIVELLS = ['consulta', 'edicio', 'admin'];
const MAX_TEXT = 2000;

// Mòduls amb graella de dades: on es desen i com són els codis interns
const MODULS = {
  // PAS 59: els equips del professorat es gestionen a Administració del sistema (no surten a la graella del Professorat)
  professorat: { full: FULL.prof, id: 'id_professor', prefix: 'PRO-', xifres: 4, equips: false, nom: 'docent', ss: () => SpreadsheetApp.getActive() },
  pas: { full: FULL.pas, id: 'id_pas', prefix: 'PAS-', xifres: 3, equips: true, nom: 'persona', ss: () => SpreadsheetApp.getActive() },
  alumnat: { full: FULL.alu, id: 'id_alumne', prefix: 'ALU-', xifres: 5, equips: false, nom: 'alumne', ss: () => ssAlumnat_() },
  // PAS 29: el batxillerat, a la seva pestanya; els codis ALU- són únics entre les dues (un alumne el conserva)
  batxillerat: { full: FULL.bat, id: 'id_alumne', prefix: 'ALU-', xifres: 5, equips: false, nom: 'alumne', ss: () => ssAlumnat_() },
  // PAS 29: registre d'entrades amb retard (a ijm_alumnat_db: són dades d'alumnes). La data de registre és «registrat».
  control_entrada: { full: FULL.ent, id: 'id_entrada', prefix: 'ENT-', xifres: 6, equips: false, nom: 'entrada', registre: true, ss: () => ssAlumnat_() },
  amonestacions: { full: FULL.amo, id: 'id_amonestacio', prefix: 'AMO-', xifres: 5, equips: false, nom: 'amonestació', registre: true, ss: () => ssAlumnat_() },
  curriculum: { full: FULL.cur, id: 'id_materia', prefix: 'MAT-', xifres: 4, equips: false, nom: 'matèria', ss: () => SpreadsheetApp.getActive() },
  curriculum_grups: { full: FULL.curg, id: 'id_assignacio', prefix: 'ASG-', xifres: 5, equips: false, nom: 'grup', ss: () => SpreadsheetApp.getActive() },
  consell_orientador: { full: FULL.co, id: 'id_consell', prefix: 'CO-', xifres: 5, equips: false, nom: 'alumne', registre: false, ss: () => ssAlumnat_() },
};
// PAS 37: el fitxer s'obre una sola vegada per petició (abans, cada lectura d'alumnat el tornava a obrir)
const SS_OBERTS_ = {};
function ssAlumnat_() {
  const id = (String((CTX_CFG_ || llegeixConfig_()).db_alumnat || '').match(/[-\w]{25,}/) || [''])[0];
  if (!id) throw new Error('db_alumnat_no_configurat');
  return SS_OBERTS_[id] || (SS_OBERTS_[id] = SpreadsheetApp.openById(id));
}
// Nivell d'un alumne: 1 (1r ESO) … 4 (4t ESO); el camp «nivell» i, si és buit, el grup actual
const nivellAlumne_ = (v) => nivellIdx_('alumnat', v);
// Posició del nivell dins de l'etapa del mòdul (1…); 0 si no se sap. Camp «nivell» i, si és buit, el grup actual.
const nivellIdx_ = (modul, v) => { const E = ETAPES[modul]; if (!E) return 0; const g = String(v.nivell || v.grup_actual || ''); return E.nivells.findIndex((n) => g.indexOf(n) === 0) + 1; };
// Nivell d'un grup qualsevol (ESO o batxillerat), p. ex. «4t ESO C» → «4t ESO»; «1r Bat B» → «1r BAT»
const TOTS_NIVELLS = NIVELLS_ESO.concat(NIVELLS_BAT);
const nivellDeGrup_ = (g) => { const x = String(g || '').toUpperCase(); return TOTS_NIVELLS.filter((n) => x.indexOf(n.toUpperCase()) === 0)[0] || ''; };
// Curs de cada mòdul d'alumnat (el batxillerat es pot tancar en un altre moment que l'ESO)
const clauCurs_ = (modul) => (modul === 'batxillerat' ? 'curs_batxillerat' : 'curs');
const clauCopia_ = (modul) => (modul === 'batxillerat' ? 'copia_tancament_batxillerat' : 'copia_tancament');
const cursDe_ = (cfg, modul) => String(cfg[clauCurs_(modul)] || cfg.curs || '').trim();
// El codi ALU- següent, comptant les dues pestanyes d'alumnat
function maxAlumne_() {
  let max = 0;
  [MODULS.alumnat, MODULS.batxillerat].forEach((M) => {
    const sh = M.ss().getSheetByName(M.full);
    if (!sh || sh.getLastRow() < 2) return;
    const cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_);
    const j = cap.indexOf(M.id); if (j < 0) return;
    sh.getRange(2, j + 1, sh.getLastRow() - 1, 1).getDisplayValues().forEach((r) => { const n = Number(String(r[0]).replace(/\D/g, '')) || 0; if (n > max) max = n; });
  });
  return max;
}
const ordinal_ = (nivell) => String(nivell || '').split(' ')[0];   // «2n ESO» → «2n»
// Títols dels grups a partir del curs (2026-2027 → «Grup-Classe 25-26» i «Grup-Classe 26-27»)
function titolsGrups_(curs) {
  const a = Number(String(curs || '').slice(0, 4)) || 2026;
  const yy = (n) => String(n).slice(2);
  return { grup_anterior: 'Grup-Classe ' + yy(a - 1) + '-' + yy(a), grup_actual: 'Grup-Classe ' + yy(a) + '-' + yy(a + 1) };
}
// Regles entre camps (a més de la validació de cada camp). Retornen null o { error, camp }.
// canviats: en una modificació, la regla només es comprova si ha canviat algun dels camps que hi intervenen.
// PAS 29: les mateixes regles per a l'ESO i el batxillerat (ETAPES i aplica_)
function reglaAlumnat_(modul) {
  const E = ETAPES[modul];
  return (v, canviats) => {
    if (canviats && !canviats.some((k) => ['nivell', 'grup_anterior', 'grup_actual', 'estat'].indexOf(k) >= 0 || restringit_(modul, k))) return null;
    const n = nivellIdx_(modul, v), niv = E.nivells[n - 1] || '';
    // El grup actual ha de ser del nivell (p. ex. 2n ESO → 2n ESO A…); buit = per assignar (després del tancament)
    if (v.nivell && String(v.grup_actual || '').trim() && String(v.grup_actual).indexOf(v.nivell) !== 0) return { error: 'grup_nivell', camp: 'grup_actual' };
    // Camps que no s'omplen en aquest nivell (optatives de cursos superiors, 4t, matèries de l'altre curs de batxillerat…)
    const fora = Object.keys(v).filter((k) => String(v[k] == null ? '' : v[k]).trim() && !aplica_(modul, k, n))[0];
    if (fora) return { error: 'no_aplica_nivell', camp: fora };
    // A 1r d'ESO només té grup anterior qui repeteix 1r (els altres vénen de primària)
    if (E.primerSensePromocio && n === 1 && String(v.grup_anterior || '').trim() && v.estat !== E.repeteix(niv)) return { error: 'no_aplica_1r', camp: 'grup_anterior' };
    if (v.estat && niv) {
      if (/^repeteix /.test(v.estat) && v.estat !== E.repeteix(niv)) return { error: 'estat_nivell', camp: 'estat' };
      if (E.primerSensePromocio && n === 1 && v.estat === 'promociona') return { error: 'estat_nivell', camp: 'estat' };
    }
    return null;
  };
}
const REGLES = { alumnat: reglaAlumnat_('alumnat'), batxillerat: reglaAlumnat_('batxillerat'),
  // PAS 45: «Grups-classe» només amb lletres de grups-classe del nivell, separades per comes (grups) o + (units)
  curriculum: (v, canviats) => {
    if (canviats && canviats.indexOf('grups_classe') < 0 && canviats.indexOf('nivell') < 0) return null;
    // PAS 112: cada element separat per comes pot ser el nom d'un subgrup del catàleg (Currículum › Subgrups, PAS 113)
    const items = String(v.grups_classe || '').split(/[,;]+/).map((x) => x.trim()).filter(Boolean), SGL = (subgrupsNivell_()[v.nivell] || []);
    const resta = items.filter((x) => !sgPerNom_(SGL, x)), ambSg = resta.length < items.length;
    const t = resta.join(', ').toUpperCase().split(String(v.nivell || '#').toUpperCase()).join(' ').trim(); if (!t) return null;
    // PAS 59b: «X» = grup sense grup-classe (multinivell). Al nivell ESO-BAT només X (o buit); X no es barreja amb lletres.
    const tok = t.split(/[,;+\s]+/).filter(Boolean);
    // PAS 59c: al nivell ESO-BAT les lletres no compten (sempre és X: un grup per cada X, o un de sol)
    if (v.nivell === NIVELL_MULTI) return null;
    if (tok.some((x) => x === 'X')) return !ambSg && tok.every((x) => x === 'X') && !/\+/.test(t) ? null : { error: 'grup_x', camp: 'grups_classe' };
    const L = (grupsNivell_()[v.nivell] || []).map((g) => g.slice(String(v.nivell).length).trim());
    const bad = tok.filter((x) => L.indexOf(x) < 0);
    return bad.length ? { error: 'grup_classe_desconegut', camp: 'grups_classe' } : null;
  },
  // PAS 30: si la situació laboral és «Substitut», cal dir a qui substitueix (només es comprova quan es canvia algun dels dos camps)
  professorat: (v, canviats) => {
    if (canviats && !canviats.some((k) => k === 'situacio' || k === 'substitueix')) return null;
    if (v.situacio === 'Substitut' && !String(v.substitueix || '').trim() && Object.prototype.hasOwnProperty.call(v, 'substitueix')) return { error: 'obligatori', camp: 'substitueix' };
    return null;
  } };

// ---------------------------------------------------------------------------------------------
function doPost(e) {
  let req = {};
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'peticio_invalida' }); }
  const secret = PropertiesService.getScriptProperties().getProperty('GESTIO_SECRET');
  if (!secret || req.secret !== secret) return json_({ ok: false, error: 'no_autoritzat' });
  try {
    const email = String(req.email || '').trim().toLowerCase();
    if (req.action === 'ping') return json_({ ok: true, missatge: 'Connexió correcta amb ijm_nucli_db' });
    // PAS 56: dades públiques (professorat en actiu i calendari publicat) per al web; només amb el secret, sense correu
    if (req.action === 'publics') return json_(publics_(req.quin));
    if (req.action === 'foto_publica') return json_(fotoPublica_(req));   // PAS 193: una foto d'un àlbum publicat (per a /api/gestio-foto)
    // PAS 95: cua de correus per a la funció programada de Netlify (només amb el secret)
    if (req.action === 'correus_pendents') return json_(correusPendents_(req));
    if (req.action === 'correus_resultat') return json_(correusResultat_(req));
    // PAS 81: subscripcions a les notificacions (pàgina pública Avisos, via la funció de Netlify avisos): sense correu
    if (/^notificacions_(subscriu|baixa|estat)$/.test(req.action)) return json_(notifPublica_(req));
    if (!email) return json_({ ok: false, error: 'peticio_invalida' });
    if (ACCIONS_CTX_.indexOf(req.action) >= 0) invalidaCtx_();
    MEMO_FULLS_ = ACCIONS_LECTURA_.indexOf(req.action) >= 0 || /^(c2|d2)_/.test(String(req.action)) || ESCRIPTURES_MEMO_.indexOf(req.action) >= 0 ? {} : null;   // PAS 101 · PAS 142: també els mòduls 2 (vegeu c2Oblida_)
    // PAS 106/107 · «Entra com a»: un administrador (admin global) fa servir GESTIO amb el rol d'un docent, amb tots els seus
    // permisos. Cada escriptura ha d'arribar confirmada (el client mostra l'avís «Esteu desant en nom de…») i a l'historial
    // queda marcada amb els dos correus (vegeu historial_ i COM_A_).
    COM_A_ = null; SGN_ = null;   // PAS 112: catàleg de subgrups per nivell, es llegeix un cop per petició
    if (req.action === 'com_a_llista') return json_(comALlista_(context_(email)));
    let ctx;
    if (req.com_a) {
      const real = context_(email);
      if (!real.global) return json_({ ok: false, error: 'com_a_sense_permis' });
      const t = docentComA_(String(req.com_a));
      if (!t) return json_({ ok: false, error: 'com_a_invalid' });
      if (!esLecturaComA_(req) && req.com_a_confirmat !== true) return json_({ ok: false, error: 'com_a_cal_confirmar' });
      ctx = context_(t.email);
      // PAS 119: amb «Entra com a» mai no es veuen els mòduls en desenvolupament (categoria «Ocult»)
      ctx.dev = false; const niv0 = ctx.nivell; ctx.nivell = (m) => (ocultMod_(m) || amagat_(m) ? '' : niv0(m));   // PAS 129: ni els amagats · PAS 140: sí els que es mostren
      ctx.comA = { id: t.id, nom: nomCognoms_(t), email_real: email };
      COM_A_ = { real: email, docent: String(t.email).toLowerCase() };
    } else ctx = context_(email);
    // PAS 165: el curs dels mòduls de planificació (selector); un curs arxivat (anterior a l'actual) és només de lectura
    CURS_PLA_ = '';
    if (req.curs_pla) {
      const cp = String(req.curs_pla);
      if (!cursosPla_(ctx.cfg).some((x) => x.curs === cp)) return json_({ ok: false, error: 'curs_desconegut' });
      CURS_PLA_ = cp;
      if (estatCursPla_(cp, ctx.cfg) === 'arxivat' && /^(c2_|d2_|h2_)|^horari_editor_(desa|importa)$/.test(String(req.action)) && !/_dades$/.test(String(req.action))) return json_({ ok: false, error: 'curs_arxivat' });
    }
    switch (req.action) {
      case 'inici':        return json_(inici_(ctx));
      case 'cursos_dades': case 'cursos_prepara': case 'cursos_treu': return json_(cursosAccio_(ctx, req));   // PAS 165: Sistema › Cursos
      case 'dades':        return json_(dades_(ctx, req.modul));
      case 'desa':         return json_(ambCarrecs_(ambHerencia_(desa_(ctx, req), req.modul === 'professorat', ctx), req.modul === 'professorat' || req.modul === 'curriculum_grups'));
      case 'esborra':      return json_(esborra_(ctx, req));
      case 'camps_desa':   return json_(campsDesa_(ctx, req));
      case 'permisos':     return json_(permisos_(ctx, req.modul));
      case 'permisos_desa':return json_(permisosDesa_(ctx, req));
      case 'equips':       return json_(equips_(ctx));
      case 'equips_desa':  return json_(equipsDesa_(ctx, req));
      case 'membres_desa': return json_(membresDesa_(ctx, req));
      case 'equip_esborra': return json_(equipEsborra_(ctx, req));
      case 'amonestacio_form': return json_(amonestacioForm_(ctx));
      case 'amonestacio_nova': return json_(amonestacioNova_(ctx, req));
      case 'amonestacio_pdf': return json_(amonestacioPdf_(ctx, req));
      case 'amonestacions_config': return json_(amonestacionsConfig_(ctx, req));
      case 'amonestacions_informes': return json_(amonestacionsInformes_(ctx, req));   // PAS 95
      case 'consell_pdf': return json_(consellPdf_(ctx, req));
      case 'consell_config': return json_(consellConfig_(ctx, req));
      case 'curriculum_genera': return json_(curriculumGenera_(ctx, req));
      case 'curriculum_subgrups_migra': return json_(curriculumSubgrupsMigra_(ctx, req));   // PAS 112
      case 'curriculum_subgrups_dades': return json_(curriculumSubgrupsDades_(ctx));   // PAS 113
      case 'curriculum_subgrups_desa': return json_(curriculumSubgrupsDesa_(ctx, req));
      case 'curriculum_divideix': return json_(curriculumDivideix_(ctx, req));
      case 'desiderata_dades': return json_(desiderataDades_(ctx, req));
      case 'desiderata_desa': return json_(desiderataDesa_(ctx, req));
      case 'desiderata_analisi': return json_(desiderataAnalisi_(ctx));
      case 'desiderata_config': return json_(desiderataConfig_(ctx, req));
      case 'curriculum_comprova_desiderata': return json_(comprovaDesiderata_(ctx));
      case 'departaments': return json_(departamentsDades_(ctx));
      case 'horaris_dades': return json_(horarisDades_(ctx));
      case 'h2_dades': return json_(h2Dades_(ctx));   // PAS 160: Planificador 2, totes les dades en una sola crida
      case 'horaris_marc_desa': return json_(horarisMarcDesa_(ctx, req));
      case 'horaris_aules_desa': return json_(horarisAulesDesa_(ctx, req));
      case 'horaris_regles_desa': return json_(horarisReglesDesa_(ctx, req));
      case 'horaris_subgrups_desa': return json_(horarisSubgrupsDesa_(ctx, req));
      case 'horaris_sessions_desa': return json_(horarisSessionsDesa_(ctx, req));
      case 'horaris_professorat_desa': return json_(horarisProfessoratDesa_(ctx, req));
      case 'horaris_guardies_desa': return json_(horarisGuardiesDesa_(ctx, req));
      case 'professorat_carrega_curriculum': return json_(carregaCurriculumProfessorat_(ctx, req));
      case 'horaris_exporta': return json_(horarisExporta_(ctx, req));
      case 'departaments_desa': return json_(ambCarrecs_(departamentsDesa_(ctx, req), true));
      case 'curriculum_suport': return json_(curriculumSuport_(ctx, req));   // PAS 92
      case 'curriculum_balanc_desa': return json_(balancDesa_(ctx, req));
      case 'curriculum_aplica_desiderata': return json_(ambCarrecs_(aplicaDesiderata_(ctx, req), true));
      case 'curriculum_classes_desa': return json_(curriculumClassesDesa_(ctx, req));
      case 'curriculum_separa': return json_(curriculumSepara_(ctx, req));
      case 'curriculum_professorat': return json_(curriculumProfessorat_(ctx));
      case 'hores_lectives_desa': return json_(horesLectivesDesa_(ctx, req));
      case 'permisos_matriu_desa': return json_(permisosMatriuDesa_(ctx, req));
      case 'tanca_curs':   return json_(tancaCurs_(ctx, req));
      case 'versio':       return json_(MODULS[req.modul] && pot_(ctx, req.modul, 'consulta') ? { ok: true, versio: versio_(req.modul) } : { ok: false, error: 'sense_permis' });
      case 'nou_professor':  return json_(nouProfessor_(ctx));
      case 'nou_alumne':     return json_(nouAlumne_(ctx));   // PAS 68
      case 'alta_alumne':    return json_(altaAlumne_(ctx, req));
      case 'entrada_alumnes': return json_(entradaAlumnes_(ctx));
      case 'entrada_nova':   return json_(entradaNova_(ctx, req));
      case 'alta_professor': return json_(ambHerencia_(altaProfessor_(ctx, req), true, ctx));
      case 'historial_fila': return json_(historialFila_(ctx, req));
      case 'retards_desa':   return json_(retardsDesa_(ctx, req));
      case 'matricula_formulari': return json_(matriculaFormulari_(ctx, req));          // PAS 72
      case 'matricula_formulari_desa': return json_(matriculaFormulariDesa_(ctx, req));
      case 'sancio_desa':    return json_(sancioDesa_(ctx, req));     // PAS 72
      case 'sancio_esborra': return json_(sancioEsborra_(ctx, req));
      case 'entrada_estat': return json_(entradaEstat_(ctx, req));     // PAS 76: justificat (groc)
      case 'registre_estat': return json_(registreEstat_(ctx, req));
      case 'registre_estats': return json_(registreEstats_(ctx, req));
      case 'correus_llista': return json_(correusLlista_(ctx, req));   // PAS 150
      case 'correus_accio': return json_(correusAccio_(ctx, req));   // PAS 146: diversos alhora (botó Desa)   // PAS 143: obsolet (groc) des de Sancions
      case 'entrades_amonestacio': return json_(entradesAmonestacio_(ctx, req));   // PAS 143: retards de batxillerat → amonestació lleu
      case 'sancions_signatura': return json_(sancionsSignatura_(ctx, req));   // PAS 143
      case 'sancions_dades': return json_(sancionsDades_(ctx));        // PAS 76: mòdul Sancions
      case 'dev_estat': return json_(devEstat_(ctx, req));             // PAS 119: mòduls en desenvolupament (només el desenvolupador)
      case 'moduls_ocults': return json_(modulsOcults_(ctx, req));   // PAS 140
      case 'alumnat_importa_4t': return json_(alumnatImporta4t_(ctx, req));   // PAS 141
      case 'd2_dades': case 'd2_desa': case 'd2_fase': return json_(d2Cap_(ctx, req));   // PAS 140: Desiderata 2 per als caps
      case 'c2_dades': case 'c2_importa': case 'c2_materies_desa': case 'c2_agrupaments_desa': case 'c2_fase': case 'c2_carrecs_desa': case 'c2_ec1_desa': case 'c2_codo_desa': case 'c2_ec3_desa': case 'c2_ec4_desa': case 'c2_grups_desa': case 'h2_desa': case 'c2_oferides_desa': case 'c2_pcc4_desa': case 'c2_balanc_desa': case 'd2_admin': case 'd2_repartiment': case 'd2_forca': case 'd2_aplica': case 'd2_compacta': return json_(c2_(ctx, req));   // PAS 126: els càrrecs, des del mòdul Càrrecs i Ocupació   // PAS 120: Currículum 2
      case 'calendari_dades': return json_(calendariDades_(ctx));
      case 'horari_editor_dades': return json_(horariEditorDades_(ctx));   // PAS 64
      case 'horari_declaracio_dades': return json_(horariDeclaracioDades_(ctx, req));   // PAS 94
      case 'horari_consulta_dades': return json_(horariConsultaDades_(ctx));   // PAS 95
      case 'treball_recerca_dades': return json_(treballRecercaDades_(ctx));   // PAS 95
      case 'rebuts': return json_(rebutsGestio_(ctx, req));   // PAS 97
      case 'treball_recerca_accio': return json_(treballRecercaAccio_(ctx, req));
      case 'horari_editor_importa': return json_(horariEditorImporta_(ctx, req));
      case 'matricula_dades': return json_(matriculaDades_(ctx));   // PAS 70
      case 'matricula_importa': return json_(matriculaImporta_(ctx, req));
      case 'matricula_desa': return json_(matriculaDesa_(ctx, req));   // PAS 71
      case 'matricula_esborra': return json_(matriculaEsborra_(ctx, req));
      case 'matricula_convoca': return json_(matriculaConvoca_(ctx, req));
      case 'horari_editor_desa': return json_(horariEditorDesa_(ctx, req));   // PAS 69
      case 'ocupacio_dades': return json_(ocupacioDades_(ctx));
      case 'ocupacio_organigrama': return json_(organigramaPublica_(ctx));   // PAS 128
      case 'ocupacio_desa': return json_(ambCarrecs_(ambHerencia_(ocupacioDesa_(ctx, req), true, ctx), true));
      case 'carrecs_dades': return json_(carrecsDades_(ctx));            // PAS 89
      case 'carrecs_desa': return json_(carrecsDesa_(ctx, req));
      case 'ocupacio_carrecs_desa': return json_(ocupacioCarrecsDesa_(ctx, req));
      case 'horaris_reunions_desa': return json_(horarisReunionsDesa_(ctx, req));
      case 'calendari_desa': return json_(calendariDesa_(ctx, req));
      case 'calendari_dates_desa': return json_(calendariDatesDesa_(ctx, req));
      case 'calendari_publica': return json_(calendariPublica_(ctx));
      case 'departaments_web_dades': return json_(depwDades_(ctx));        // PAS 75
      case 'departaments_web_desa': return json_(depwDesa_(ctx, req));
      case 'departaments_web_imatge': return json_(depwImatge_(ctx, req));
      case 'departaments_publica': return json_(depwPublica_(ctx));
      case 'departaments_estat': return json_(depwEstat_(ctx, req));        // PAS 76: tanca/obre una pàgina
      case 'departaments_admin': return json_(depwAdmin_(ctx, req));        // PAS 76: data límit i bloqueig
      case 'calendari_importa': return json_(calendariImporta_(ctx, req));
      case 'destacats_desa': return json_(destacatsDesa_(ctx, req));           // PAS 85
      case 'llibres_dades': return json_(llibresDades_(ctx, req));            // PAS 88
      case 'llibres_desa': return json_(llibresDesa_(ctx, req));
      case 'llibres_acabat': return json_(llibresAcabat_(ctx, req));
      case 'llibres_admin': return json_(llibresAdmin_(ctx, req));
      case 'notificacions_dades': return json_(notifDades_(ctx));            // PAS 81
      case 'notificacions_prepara': return json_(notifPrepara_(ctx, req));    // (només la funció de Netlify avisos-envia)
      case 'notificacions_resultat': return json_(notifResultat_(ctx, req));
      case 'notificacions_tros': return json_(notifTros_(ctx, req));          // PAS 83: enviament per trossos
      case 'notificacions_atura': return json_(notifAtura_(ctx, req));
      case 'avisos_dades': return json_(avisosDades_(ctx));                  // PAS 169: AVISOS (administració)
      case 'avisos_desa': case 'avisos_esborra': return json_(avisosAccio_(ctx, req));
      case 'avisos_vist': return json_(avisosVist_(ctx, req));                 // «No tornis a mostrar l'avís» (tothom)
      case 'butlletins_dades': return json_(butllDades_(ctx, req));          // PAS 169: BUTLLETINS
      case 'butlletins_desa': case 'butlletins_publica': case 'butlletins_esborra': case 'butlletins_avis': return json_(butllAccio_(ctx, req));
      // PAS 186 · PAS 186b: «destacatsweb_*» (no «destacats_*»: «destacats_desa» és l'estrella de la portada de GESTIO, PAS 85)
      case 'destacatsweb_dades': case 'noticiesweb_dades': return json_(webDades_(ctx, webQ_(req.action)));
      case 'destacatsweb_desa': case 'destacatsweb_esborra': case 'noticiesweb_desa': case 'noticiesweb_esborra': return json_(webAccio_(ctx, req));
      case 'fotos_dades': return json_(fotosDades_(ctx));   // PAS 193
      case 'fotos_album': return json_(fotosAlbum_(ctx, req));
      case 'fotos_album_desa': case 'fotos_album_esborra': case 'fotos_puja': case 'fotos_foto_esborra': case 'fotos_ordre': case 'fotos_portada': case 'fotos_importa': return json_(fotosAccio_(ctx, req));
      case 'revista_dades': return json_(revistaDades_(ctx));                 // PAS 181: REVISTA
      case 'revista_text_desa': case 'revista_desa': case 'revista_esborra': return json_(revistaAccio_(ctx, req));
      default:             return json_({ ok: false, error: 'accio_desconeguda' });
    }
  } catch (err) {
    const m = String(err && err.message || err);
    if (m === 'db_alumnat_no_configurat' || m === 'llibres_no_configurat') return json_({ ok: false, error: m });
    // PAS 88c: el full joanmiro_db no es pot modificar (sense permís d'edició per al compte que executa GESTIO, o pestanya/interval protegit)
    if (/^llibres_/.test(String(req.action)) && /permis|permission|protegi|protect|access|acces|no tens|do not have/i.test(m.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))) return json_({ ok: false, error: 'llibres_sense_escriptura', detall: m });
    return json_({ ok: false, error: 'error_script', detall: m });
  }
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// ------------------------------------------------------------------ qui és i què pot fer
const llistaGrups_ = (x) => (Array.isArray(x) ? x : String(x || '').split(/[,;|]/)).map((g) => String(g).trim()).filter(Boolean);
const campGrup_ = (modul) => (ETAPES[modul] ? 'grup_actual' : (modul === 'control_entrada' || modul === 'amonestacions' || modul === 'consell_orientador' ? 'grup' : ''));
const dinsAbast_ = (ab, grup) => !ab || ab.indexOf(String(grup || '').trim()) >= 0;
// PAS 38 · Les dades que calen a cada petició per saber qui és i què pot fer (configuració, persones, equips, membres
// i permisos) es guarden 60 s a la memòria cau de l'Apps Script. Qualsevol canvi des del web en aquestes pestanyes la
// buida; un canvi fet a mà directament al full s'aplica, com a molt, al cap d'un minut.
const CLAU_CTX_ = 'gestio_ctx_v1';
let CTX_CFG_ = null;
function baseContext_() {
  let cache = null;
  try { cache = CacheService.getScriptCache(); const t = cache.get(CLAU_CTX_); if (t) return JSON.parse(t); } catch (e) { /* sense memòria cau */ }
  const tria = (x, claus) => { const o = {}; claus.forEach((k) => { if (x[k] != null && x[k] !== '') o[k] = x[k]; }); return o; };
  const cp = ['id', 'email', 'estat', 'nom', 'cognom1', 'cognom2', 'prova'];
  const b = {
    cfg: llegeixConfig_(),
    persones: llegeix_(FULL.prof).map((x) => tria(Object.assign({ id: x.id_professor }, x), cp))
      .concat(llegeix_(FULL.pas).map((x) => tria(Object.assign({ id: x.id_pas }, x), cp))),
    memb: llegeix_(FULL.memb).map((m) => tria(m, ['id_equip', 'id_membre'])),
    eq: llegeix_(FULL.eq).map((q) => tria(q, ['id_equip', 'actiu', 'grups'])),
    perm: llegeix_(FULL.perm).map((r) => tria(r, ['id_equip', 'id_modul', 'nivell']))
  };
  try { const t = JSON.stringify(b); if (cache && t.length < 95000) cache.put(CLAU_CTX_, t, 60); } catch (e) { /* massa gran: es llegeix cada vegada */ }
  return b;
}
function invalidaCtx_() { CTX_CFG_ = null; try { CacheService.getScriptCache().remove(CLAU_CTX_); } catch (e) { /* res */ } }
const TAULES_CTX_ = () => [FULL.prof, FULL.pas, FULL.memb, FULL.eq, FULL.perm, FULL.conf];
const ACCIONS_CTX_ = ['departaments_estat', 'departaments_admin', 'departaments_publica', 'desa', 'esborra', 'equips_desa', 'membres_desa', 'equip_esborra', 'permisos_desa', 'permisos_matriu_desa', 'retards_desa', 'amonestacions_config', 'consell_config', 'alta_professor', 'tanca_curs', 'hores_lectives_desa', 'curriculum_classes_desa', 'departaments_desa', 'horaris_marc_desa', 'horaris_aules_desa', 'horaris_regles_desa', 'horaris_subgrups_desa', 'desiderata_config', 'horaris_guardies_desa', 'calendari_dates_desa', 'calendari_publica', 'ocupacio_carrecs_desa', 'horaris_reunions_desa'];
// PAS 106 · «Entra com a» (administradors globals): el docent (professorat que no és de baixa, amb correu) i les accions
// de lectura (no cal confirmació). PAS 107: la resta es permeten amb la confirmació explícita del client (com_a_confirmat).
let SGN_ = null;   // PAS 112: subgrups per nivell (memòria d'una petició)
let COM_A_ = null;   // per petició: { real, docent } mentre s'actua en nom d'un altre docent
function docentComA_(id) {
  return baseContext_().persones.filter((x) => String(x.id) === id && /^PRO-/.test(String(x.id)) && !deBaixa_(x) && String(x.email || '').indexOf('@') > 0)[0] || null;
}
const LECTURA_COM_A_ = /^(inici|dades|versio|departaments|historial_fila|amonestacio_form|horaris_exporta|matricula_formulari)$|_dades$|_informe$|_analisi$|_cerca$|_llista$|_historial$/;
function esLecturaComA_(req) {
  if (req.action === 'rebuts') return String(req.metode || 'GET').toUpperCase() === 'GET';
  return LECTURA_COM_A_.test(String(req.action || '')) && !/_desa$|_importa$|_publica$|_esborra$|_accio$/.test(String(req.action || ''));
}
function comALlista_(ctx) {
  if (!ctx.global) return { ok: false, error: 'com_a_sense_permis' };
  const esp = {}; llegeix_(FULL.prof).forEach((x) => { esp[x.id_professor] = x.especialitat || ''; });
  const ll = baseContext_().persones.filter((x) => /^PRO-/.test(String(x.id)) && !deBaixa_(x) && String(x.email || '').indexOf('@') > 0 && String(x.email).toLowerCase() !== ctx.email)
    .map((x) => ({ id: String(x.id), nom: [x.cognom1, x.cognom2].filter(Boolean).join(' ') + (x.nom ? ', ' + x.nom : ''), especialitat: esp[x.id] || '', prova: esProva_(x) }))
    .sort((a, b) => normNom_(a.nom).localeCompare(normNom_(b.nom), 'ca'));
  return { ok: true, docents: ll };
}
function context_(email) {
  const B = baseContext_();
  const cfg = B.cfg; CTX_CFG_ = cfg;
  const admins = String(cfg.admins || '').toLowerCase().split(/[,;\s]+/).filter(Boolean);
  // PAS 28: qui entra pot ser del professorat o del PAS (el mateix correu no hauria de ser a tots dos)
  const persones = B.persones;
  const p = persones.filter((x) => String(x.email || '').toLowerCase() === email && !deBaixa_(x))[0] || null;
  const meus = p ? B.memb.filter((m) => m.id_membre === p.id).map((m) => m.id_equip) : [];
  if (p && claustreActiu_(cfg) && /^PRO-/.test(String(p.id)) && !esProva_(p) && meus.indexOf(EQ_CLAUSTRE) < 0) meus.push(EQ_CLAUSTRE);   // PAS 58
  const totsEquips = B.eq;
  const equipsActius = totsEquips.filter((q) => norm_(q.actiu) !== 'no').map((q) => q.id_equip);
  const grupsEq = {}; totsEquips.forEach((q) => { grupsEq[q.id_equip] = llistaGrups_(q.grups); });
  const eqs = meus.filter((id) => equipsActius.indexOf(id) >= 0);
  const perms = B.perm.filter((r) => eqs.indexOf(r.id_equip) >= 0);
  const global = admins.indexOf(email) >= 0 || perms.some((r) => r.id_modul === '*' && norm_(r.nivell) === 'admin');
  const dev = esDesenvolupador_(email);   // PAS 119
  const nivell = (modul) => {
    if (ocultMod_(modul)) return dev ? 'admin' : '';   // PAS 119: ni els admins globals ni «*» · PAS 140: llevat que es mostri
    if (IDS_OCULTS_.indexOf(modul) >= 0 && dev) return 'admin';
    if (modul === 'desiderata2' && !global && p) { let n0 = -1; perms.forEach((r) => { if (r.id_modul === modul || r.id_modul === '*') n0 = Math.max(n0, NIVELLS.indexOf(norm_(r.nivell))); });
      try { if (departaments_().some((d) => d.cap && d.cap === String(p.id))) n0 = Math.max(n0, NIVELLS.indexOf('edicio')); } catch (e) { /* sense departaments */ }
      return n0 >= 0 ? NIVELLS[n0] : ''; }   // PAS 140: els caps de departament/àmbit, edició
    if (amagat_(modul)) return dev ? 'admin' : '';   // PAS 129: mòduls reals amagats (categoria «Ocult»)
    if (modul === 'curriculum_grups') modul = 'curriculum';   // PAS 39: les dues vistes del currículum tenen el mateix permís
    if (global) return 'admin';
    if (modul === 'sistema' || modul === 'equips') return '';   // Administració del sistema (PAS 152: id «sistema», abans «equips»): només admins globals
    let n = -1;
    perms.forEach((r) => { if (r.id_modul === modul || r.id_modul === '*') n = Math.max(n, NIVELLS.indexOf(norm_(r.nivell))); });
    // PAS 63: ja no hi ha accés implícit a les amonestacions; només el que doni la matriu de permisos (p. ex. Claustre → consulta)
    return n >= 0 ? NIVELLS[n] : '';
  };
  // Amonestacions (PAS 36): amb nivell consulta només es veuen les pròpies; des d'edició
  // (coordinació) i administració, totes
  const nomesPropies = (modul) => modul === 'amonestacions' && NIVELLS.indexOf(nivell(modul)) < NIVELLS.indexOf('edicio');
  // PAS 30: si tots els permisos d'un mòdul venen d'equips amb «grups» (p. ex. l'equip docent de 1r ESO A), la persona
  // només veu les files d'aquests grups. Qui té algun permís sense grups (coordinació, direcció) ho veu tot.
  const abast = (modul) => {
    if (global) return null;
    const rel = perms.filter((r) => r.id_modul === modul || r.id_modul === '*');
    if (!rel.length || rel.some((r) => !(grupsEq[r.id_equip] || []).length)) return null;
    const g = {}; rel.forEach((r) => grupsEq[r.id_equip].forEach((x) => { g[x] = 1; }));
    return Object.keys(g);
  };
  return { email: email, persona: p, equips: eqs, global: global, nivell: nivell, abast: abast, nomesPropies: nomesPropies, cfg: cfg, dev: dev };
}
// ---------------------------------------------------------------------------------------------
// PAS 119 · MÒDULS EN DESENVOLUPAMENT (categoria «Ocult»)
// Només els veu i els fa servir el desenvolupador: el correu (o correus, separats per comes) de la propietat de l'script
// GESTIO_DESENVOLUPADOR (Apps Script › Configuració del projecte › Propietats de l'script; no és al codi ni al full config,
// i cap administrador de GESTIO no la pot canviar). Sempre amb l'inici de sessió de Google, com la resta de GESTIO: no hi
// ha cap altra entrada. No són a la pestanya «moduls» ni a la matriu de permisos; amb «Entra com a» no surten.
const MODULS_OCULTS_ = [
  ['curriculum2', 'Currículum 2', 'En desenvolupament. Currículum per fases (EC0–EC4; la S0 és del Planificador 2): matèries, agrupaments, codocències, especialitats, professorat i grups concrets.', 901],
  // PAS 126: l'Ocupació passa a ser «Càrrecs i Ocupació» (càrrecs i ocupació del professorat, que no depenen del currículum) i
  // queda oculta mentre es desenvolupa. Treballa sobre la base real (ocupació) i la dels mòduls 2 (càrrecs, ssModuls2_).
  ['ocupacio', 'Càrrecs i Ocupació', 'En desenvolupament. Càrrecs del professorat (tutors/es de cada nivell inclosos) i ocupació de cada docent: lectives (del Currículum 2), reduccions i guàrdies.', 904],
  ['desiderata2', 'Desiderata 2', 'En desenvolupament. El cap de departament/àmbit assigna professorat a les entitats de la seva especialitat (sense grup concret).', 902],
  ['horaris2', 'Horaris · planificador 2', 'En desenvolupament. Taulell de les S0 (EC4 + espais): targetes, supertargetes, subtargetes, en dies diferents i itineraris, a partir del Currículum 2.', 903]];
const IDS_OCULTS_ = MODULS_OCULTS_.map((m) => m[0]);
const GRUP_MOD2_ = { desiderata2: 'Organització del curs', curriculum2: 'Organització del curs', ocupacio: 'Organització del curs', horaris2: 'Horaris' };   // PAS 140: on surten quan es mostren
// PAS 129 · Mòduls reals AMAGATS (també a la categoria «Ocult»): funcionen igual que abans (mateixes dades i pantalles), però
// ara només els veu el desenvolupador (GESTIO_DESENVOLUPADOR), com els mòduls en desenvolupament. Ni els admins globals ni «*»
// ni «Entra com a». Els permisos de la matriu (Administració del sistema) es conserven per quan es tornin a mostrar: n'hi ha prou de
// treure'ls d'aquesta llista.
const IDS_AMAGATS_ = ['matricula', 'curriculum', 'desiderata', 'llibres', 'horaris', 'horaris_editor', 'horaris_consulta', 'notificacions', 'avisos', 'butlletins'];   // PAS 169c: + Avisos i Butlletins (en proves)
// PAS 140 · Els mòduls ocults (en desenvolupament o amagats) es poden MOSTRAR (config › moduls_visibles, des d'Equips i
// permisos › Mòduls ocults, només el desenvolupador). Mostrat = com qualsevol altre mòdul (permisos de la matriu; els admins
// globals, administració) i, la Desiderata 2, a més, edició per als caps de departament/àmbit.
function modulsVisibles_() { const c = CTX_CFG_ || (function () { try { return llegeixConfig_(); } catch (e) { return {}; } })(); const v = c.moduls_visibles;
  return (v === undefined || v === null ? 'desiderata2' : String(v)).split(/[,;\s]+/).filter(Boolean); }
const visibleMod_ = (modul) => modulsVisibles_().indexOf(modul === 'curriculum_grups' ? 'curriculum' : modul) >= 0;
const ocultMod_ = (modul) => IDS_OCULTS_.indexOf(modul) >= 0 && !visibleMod_(modul);
// PAS 169d · Quins mòduls reals són amagats ho decideix el desenvolupador a Administració del sistema › Mòduls ocults
// (config › moduls_amagats, separats per comes). Mentre no s'hi ha desat res, els de IDS_AMAGATS_. «sistema» no s'amaga mai.
function idsAmagats_() { const c = CTX_CFG_ || (function () { try { return llegeixConfig_(); } catch (e) { return {}; } })(); const v = c.moduls_amagats;
  return (v === undefined || v === null ? IDS_AMAGATS_.join(',') : String(v)).split(/[,;\s]+/).filter((x) => x && x !== 'sistema'); }
const amagat_ = (modul) => idsAmagats_().indexOf(modul === 'curriculum_grups' ? 'curriculum' : modul) >= 0 && !visibleMod_(modul);
function esDesenvolupador_(email) {
  const v = String(PropertiesService.getScriptProperties().getProperty('GESTIO_DESENVOLUPADOR') || '').toLowerCase();
  return !!email && v.split(/[,;\s]+/).filter(Boolean).indexOf(String(email).toLowerCase()) >= 0;
}
// Còpia de la base de dades per als mòduls 2: un full de càlcul a part (gestio_dev_db) amb els fulls del Currículum, la
// Desiderata i el Planificador i les claus de config d'aquests mòduls. El professorat, l'alumnat i la resta NO es copien
// (els mòduls 2 els llegeixen del nucli, sense escriure-hi). Propietats de l'script:
//   GESTIO_DB_DEV     = id de la còpia (la posa copiaDbDesenvolupament)
//   GESTIO_MODULS2_DB = «copia» (per defecte) o «real»: a quina base apunten els mòduls 2. El dia que substitueixin els
//                       mòduls actuals, només cal posar «real».
const FULLS_DEV_ = [FULL.cur, FULL.curg, FULL.des, FULL.dep, FULL.subg, FULL.hses, FULL.hprof];
const CLAUS_CONFIG_DEV_ = /^(curs|horaris_.*|curriculum.*|desiderata.*|carrecs.*)$/;
// PAS 165 · CURSOS ESCOLARS dels mòduls de PLANIFICACIÓ (Currículum 2, Desiderata 2, Planificador 2 i Editor d'horaris):
// cada curs té el seu full de càlcul (config › cursos, JSON [{curs, ss, url, heretada, creat, origen, per}]). El curs que ja
// hi havia abans del PAS 165 és «heretat»: les seves dades són on eren (la base dels mòduls 2, ssModuls2Base_, i l'horari de
// l'editor al nucli). L'ESTAT de cada curs surt de config › curs (el curs actual, que fa avançar el tancament de curs de
// l'ESO): actual · en preparació (posterior) · arxivat (anterior: només lectura). Cada petició dels mòduls de planificació
// porta el curs triat al selector (curs_pla → CURS_PLA_); la resta (p. ex. la signatura de Sancions, l'organigrama, la
// consulta d'horaris) fa servir el curs actual.
const MODULS_PLA_ = ['curriculum2', 'desiderata2', 'horaris2', 'horaris_editor'];
let CURS_PLA_ = '';
const CURS_RE_ = /^\d{4}-\d{4}$/;
const cursSeguent_ = (c) => { const m = /^(\d{4})-(\d{4})$/.exec(String(c || '')); return m ? (Number(m[1]) + 1) + '-' + (Number(m[2]) + 1) : ''; };
function cursosPla_(cfg) {
  cfg = cfg || llegeixConfig_(); let L = [];
  try { L = JSON.parse(String(cfg.cursos || '[]')); } catch (e) { L = []; }
  L = (Array.isArray(L) ? L : []).filter((c) => c && CURS_RE_.test(String(c.curs)));
  const act = String(cfg.curs || '').trim();
  if (!L.length && CURS_RE_.test(act)) L = [{ curs: act, heretada: true, creat: '', origen: '' }];   // abans del PAS 165: el curs actual, on eren les dades
  return L.sort((a, b) => String(a.curs).localeCompare(String(b.curs)));
}
function estatCursPla_(curs, cfg) { const act = String((cfg || llegeixConfig_()).curs || '').trim(); return curs === act ? 'actual' : curs > act ? 'preparacio' : 'arxivat'; }
function entradaCursPla_(curs) { const cfg = llegeixConfig_(), c = curs || CURS_PLA_ || String(cfg.curs || '').trim(); return cursosPla_(cfg).filter((x) => x.curs === c)[0] || null; }
function ssDeCurs_(e) { if (!e || e.heretada || !e.ss) return null; return SS_OBERTS_['curs:' + e.ss] || (SS_OBERTS_['curs:' + e.ss] = SpreadsheetApp.openById(e.ss)); }
// La base dels mòduls 2 del curs (el triat o, si no, l'actual). null si el curs no té full (p. ex. un traspàs que no s'ha pogut fer)
function ssModuls2_() { const e = entradaCursPla_(); if (!e) return null; return e.heretada ? ssModuls2Base_() : ssDeCurs_(e); }
// On és l'horari de l'editor (full horari_resultat i config › horari_meta) del curs: el nucli per al curs heretat
function ssHorari_() { const e = entradaCursPla_(); if (!e) return null; return e.heretada ? SpreadsheetApp.getActive() : ssDeCurs_(e); }
function desaCursosPla_(L) { posaConfig_('cursos', JSON.stringify(L.map((c) => ({ curs: c.curs, ss: c.ss || '', url: c.url || '', heretada: !!c.heretada, creat: c.creat || '', origen: c.origen || '', per: c.per || '' })))); }
// TRASPÀS al curs següent: un full nou (a la mateixa carpeta que el nucli) amb una còpia de les dades del curs anterior.
//   Es conserven: matèries, agrupaments, EC1, codocències, EC3, grups concrets, càrrecs i tutories (proposta per revisar),
//                 marc horari, aules, guàrdies, la graella i la distribució de cada EC4 i el Taulell del Planificador 2
//                 (blocs, parts i relacions: el que ja no existeixi es neteja sol) · claus de config c2_* i h2_*
//   Comencen de zero: qui imparteix què (EC4), la Desiderata 2, les hores oferides, les graelles del professorat (h2_prof)
//                 i l'horari de l'editor. Totes les fases del Currículum 2, obertes.
// Com que es copien els fulls sencers, els identificadors (EC1, EC3, S0…) no canvien i tot el que hi fa referència funciona.
const FULLS_PLA_COPIA_ = () => [C2_MAT_, C2_AGR_, C2_EC1_, C2_EC1_ANT_, C2_EC2_, C2_CODO_, C2_EC3_, C2_GRUP7_, C2_CAR_, C2_TUTG_];
const FULLS_PLA_BUITS_ = () => [C2_EC4_, C2_D2_, C2_OFE_];
function preparaCursPla_(cfg, cursNou, email) {
  const L = cursosPla_(cfg);
  if (!CURS_RE_.test(String(cursNou))) return { ok: false, error: 'curs_invalid' };
  if (L.some((c) => c.curs === cursNou && (c.heretada || c.ss))) return { ok: false, error: 'curs_ja_existeix' };
  const ori = L.filter((c) => c.curs === cursAnterior_(cursNou))[0];
  if (!ori) return { ok: false, error: 'sense_curs_origen' };
  const cp0 = CURS_PLA_; let src = null; CURS_PLA_ = ori.curs;
  try { src = ori.heretada ? ssModuls2Base_() : ssDeCurs_(ori); } finally { CURS_PLA_ = cp0; }
  if (!src) return { ok: false, error: 'c2_sense_base' };
  const nou = SpreadsheetApp.create('gestio_planificacio_' + cursNou), inicial = nou.getSheets()[0];
  try { const pares = DriveApp.getFileById(SpreadsheetApp.getActive().getId()).getParents(); if (pares.hasNext()) DriveApp.getFileById(nou.getId()).moveTo(pares.next()); } catch (e) { /* queda a l'arrel del Drive */ }
  const resum = { copiats: [], buits: [], claus: 0 };
  const copia = (nom, buit) => { const sh = src.getSheetByName(nom); if (!sh) return; const c = sh.copyTo(nou); c.setName(nom);
    if (buit && c.getLastRow() > 1) c.deleteRows(2, c.getLastRow() - 1); (buit ? resum.buits : resum.copiats).push(nom); };
  FULLS_PLA_COPIA_().forEach((n) => copia(n, false)); FULLS_PLA_BUITS_().forEach((n) => copia(n, true));
  const conf = c2Conf_(src), cs = c2Full_(nou, FULL.conf, ['clau', 'valor', 'descripcio']), files = [], nota = 'Traspàs ' + ori.curs + ' → ' + cursNou;
  Object.keys(conf).forEach((k) => { if (!/^(c2_|h2_)/.test(k) || k === 'c2_fases' || k === 'h2_prof') return; files.push([k, String(conf[k]), nota]); });
  let fa = {}; try { fa = JSON.parse(String(conf.c2_fases || '{}')) || {}; } catch (e) { fa = {}; }
  files.push(['c2_fases', JSON.stringify(fa.v ? { v: fa.v } : {}), nota + ' (totes les fases obertes)']);
  cs.getRange(2, 1, files.length, 3).setNumberFormat('@').setValues(files); resum.claus = files.length;
  try { if (inicial && [FULL.conf].concat(FULLS_PLA_COPIA_(), FULLS_PLA_BUITS_()).indexOf(inicial.getName()) < 0) nou.deleteSheet(inicial); } catch (e) { /* es queda */ }
  const L2 = L.filter((c) => c.curs !== cursNou); L2.push({ curs: cursNou, ss: nou.getId(), url: nou.getUrl(), creat: ara_(), origen: ori.curs, per: email });
  desaCursosPla_(L2);
  historial_(email, 'curs_prepara', FULL.conf, cursNou, JSON.stringify(resum));
  return { ok: true, curs: cursNou, url: nou.getUrl(), resum: resum };
}
// Sistema › Cursos (només administració global): llista, «Prepara el curs següent» i «Treu del registre» (un curs en
// preparació, p. ex. per tornar-lo a preparar; el full no s'esborra)
function cursosAccio_(ctx, req) {
  if (!ctx.global) return { ok: false, error: 'sense_permis' };
  const llista = () => { const cfg = llegeixConfig_(); return cursosPla_(cfg).map((c) => ({ curs: c.curs, estat: estatCursPla_(c.curs, cfg), heretada: !!c.heretada, url: c.url || '', creat: c.creat || '', origen: c.origen || '', per: c.per || '', sense_full: !c.heretada && !c.ss })); };
  if (req.action === 'cursos_dades') { const cfg = llegeixConfig_(), L = cursosPla_(cfg), ult = L.length ? L[L.length - 1].curs : String(cfg.curs || '');
    return { ok: true, cursos: llista(), actual: String(cfg.curs || ''), seguent: cursSeguent_(ult), mode_base: String(PropertiesService.getScriptProperties().getProperty('GESTIO_MODULS2_DB') || 'copia').trim().toLowerCase() === 'real' ? 'real' : 'copia' }; }
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const cfg = llegeixConfig_(), L = cursosPla_(cfg), curs = String(req.curs || '');
    if (req.action === 'cursos_prepara') {
      const ult = L.length ? L[L.length - 1].curs : String(cfg.curs || '');
      if (curs !== cursSeguent_(ult) && !L.some((c) => c.curs === curs && !c.heretada && !c.ss)) return { ok: false, error: 'curs_invalid' };
      const r = preparaCursPla_(llegeixConfig_(), curs, ctx.email); if (!r.ok) return r;
      return Object.assign(r, { cursos: llista() });
    }
    if (req.action === 'cursos_treu') {
      const e = L.filter((c) => c.curs === curs)[0];
      if (!e || e.heretada || estatCursPla_(curs, cfg) !== 'preparacio') return { ok: false, error: 'curs_no_es_pot_treure' };
      desaCursosPla_(L.filter((c) => c.curs !== curs)); historial_(ctx.email, 'curs_treu', FULL.conf, curs, e.url || '');
      return { ok: true, cursos: llista() };
    }
    return { ok: false, error: 'peticio_invalida' };
  } finally { lock.releaseLock(); }
}
function ssModuls2Base_() {
  const P = PropertiesService.getScriptProperties();
  if (String(P.getProperty('GESTIO_MODULS2_DB') || 'copia').trim().toLowerCase() === 'real') return SpreadsheetApp.getActive();
  const id = String(P.getProperty('GESTIO_DB_DEV') || '').trim();
  if (!id) return null;
  return SS_OBERTS_['dev:' + id] || (SS_OBERTS_['dev:' + id] = SpreadsheetApp.openById(id));
}
// La fa servir el desenvolupador des de l'editor d'Apps Script (un sol cop). Si la còpia ja existeix, no fa res: per
// tornar-la a omplir amb les dades reals (es perden els canvis de la còpia) feu refrescaDbDesenvolupament().
function copiaDbDesenvolupament() {
  const P = PropertiesService.getScriptProperties();
  if (P.getProperty('GESTIO_DB_DEV')) { Logger.log('La còpia ja existeix (GESTIO_DB_DEV). Per tornar-la a omplir: refrescaDbDesenvolupament().'); return; }
  const orig = SpreadsheetApp.getActive(), dev = SpreadsheetApp.create('gestio_dev_db (còpia de desenvolupament)');
  try { const pares = DriveApp.getFileById(orig.getId()).getParents(); if (pares.hasNext()) DriveApp.getFileById(dev.getId()).moveTo(pares.next()); } catch (e) { /* queda a l'arrel del Drive */ }
  P.setProperty('GESTIO_DB_DEV', dev.getId());
  ompleDbDev_(orig, dev);
  Logger.log('Còpia creada: ' + dev.getUrl());
}
function refrescaDbDesenvolupament() {
  const id = PropertiesService.getScriptProperties().getProperty('GESTIO_DB_DEV');
  if (!id) { Logger.log('Encara no hi ha còpia: copiaDbDesenvolupament().'); return; }
  ompleDbDev_(SpreadsheetApp.getActive(), SpreadsheetApp.openById(id));
  Logger.log('Còpia tornada a omplir amb les dades reals.');
}
function ompleDbDev_(orig, dev) {
  const posa = (nom, vals) => {
    let sh = dev.getSheetByName(nom); if (!sh) sh = dev.insertSheet(nom); sh.clearContents();
    if (vals.length && vals[0].length) sh.getRange(1, 1, vals.length, vals[0].length).setValues(vals);
    sh.setFrozenRows(1); if (vals.length) sh.getRange(1, 1, 1, vals[0].length).setFontWeight('bold');
  };
  FULLS_DEV_.forEach((nom) => { const sh = orig.getSheetByName(nom); posa(nom, sh ? sh.getDataRange().getValues() : [CAP[nom] || ['id']]); });
  const conf = orig.getSheetByName(FULL.conf).getDataRange().getValues();
  posa(FULL.conf, [conf[0]].concat(conf.slice(1).filter((r) => CLAUS_CONFIG_DEV_.test(String(r[0]).trim()))
    .concat([['copiat_el', ara_(), 'PAS 119: data de la còpia (copiaDbDesenvolupament / refrescaDbDesenvolupament)']])));
  const buit = dev.getSheetByName('Full 1') || dev.getSheetByName('Sheet1') || dev.getSheetByName('Hoja 1');
  if (buit && dev.getSheets().length > 1) dev.deleteSheet(buit);
}
// ---------------------------------------------------------------------------------------------
// PAS 120 · CURRÍCULUM 2 · FASE 1 (EC0 i agrupaments). PAS 122: fases 1 Matèries i agrupaments · 2 Càrrecs · 3 Especialitats i
// grups (EC1, EC2) · 4 Codocències (EC3) · 5 Professorat (EC4) · 6 Grups concrets; Planificador 2 = S0 (EC4 + espais; PAS 154). Tot a la base dels mòduls 2 (ssModuls2_: la còpia, per defecte):
//   c2_materies      una fila per EC0 (matèria de nivell, amb la clau de Clickedu). PAS 123: res de codocència (fase 4)
//   c2_agrupaments   grups-classe (tipus grup_classe, nom = lletra) i subgrups (tipus de TIPUS_SUBGRUP, grups_classe = lletres)
//   config › c2_fases  JSON {"1": "oberta"|"tancada", …}
// Tipus de matèria: ESO Comuna/Diversitat/Optativa; BAT Comuna/Modalitat/Optativa (PAS 119). Només el desenvolupador.
const C2_MAT_ = 'c2_materies', C2_AGR_ = 'c2_agrupaments';
// PAS 123: la fase 1 no sap res de codocència (fora codocencia i codo_de) i porta la clau de Clickedu de la matèria
const CAP_C2_MAT_ = ['id', 'nivell', 'materia', 'tipus', 'hores_a', 'hores_b', 'especialitat_propia', 'clau_clickedu', 'origen', 'observacions', 'ordre', 'data', 'desat_per'];
// PAS 123 · Fase 2 Càrrecs: un càrrec per fila (tipus: directiu, coordinacio, cap_departament, tutoria, altres); àmbit = grup-classe
// (tutoria) o departament (cap); id_professor del nucli (només lectura); hores de reducció lectiva
const C2_CAR_ = 'c2_carrecs';
const CAP_C2_CAR_ = ['id', 'tipus', 'nom', 'ambit', 'id_professor', 'reduccio', 'observacions', 'web_ca', 'web_es', 'web_en', 'desiderata', 'ordre', 'data', 'desat_per'];   // PAS 144: «desiderata» = {id docent: especialitat} dels docents que hi ha posat «Valida»   // PAS 128: com surt a l'organigrama (ca, es, en)
// PAS 127: + «Coordinacions de nivell» (coord_nivell, àmbit = nivell o etapa); «altres» passa a «Altres coordinacions» (coordinacio)
const C2_TIPUS_CARREC_ = ['directiu', 'coord_nivell', 'tutoria', 'cap_departament', 'coordinacio'];
const C2_AMBITS_COORD_ = NIVELLS_ESO.concat(NIVELLS_BAT, ['ESO', 'Batxillerat']);
// PAS 125 · Tutories per nivell: una fila per nivell (ambit = nivell) amb els docents a id_professor separats per «|». La
// reducció és per docent. PAS 126: els càrrecs es gestionen al mòdul «Càrrecs i Ocupació» (ja no són una fase del Currículum 2).
// La tutoria de cada grup-classe (quin tutor/a del nivell fa cada grup) és una dada a part que es decidirà a Currículum 2 ›
// Grups concrets: full c2_tutors_grup (id_professor, nivell, grup). Mentre no hi sigui, només es mostra la del nivell.
const C2_TUTG_ = 'c2_tutors_grup';
// PAS 127b · Fases reordenades: 2 Agrupaments → EC1 = EC0 + agrupament (grup-classe o subgrup; part A o B, hores) i
// 3 Especialitats → EC2 = EC1 + especialitat (qui la fa). Amb les tisores, una EC1 es pot dividir en parts (S1…Sn) que sumin
// les seves hores, cadascuna amb la seva especialitat; i les EC1 d'una mateixa matèria es poden separar (separat = sí).
//   c2_ec1_agr   id, id_ec0, id_agr, part (A|B), hores
//   c2_ec2_esp   id_ec1, sub ('' o S1…), hores, especialitat, separat, observacions
// c2_ec1 (PAS 126b: especialitat per EC0) ja no s'escriu: si hi és, dona l'especialitat per defecte de les EC2.
const C2_EC1_ANT_ = 'c2_ec1';
const C2_EC1_ = 'c2_ec1_agr', CAP_C2_EC1_ = ['id', 'id_ec0', 'id_agr', 'part', 'hores', 'data', 'desat_per'];
const C2_EC2_ = 'c2_ec2_esp', CAP_C2_EC2_ = ['id_ec1', 'sub', 'hores', 'especialitat', 'separat', 'observacions', 'data', 'desat_per'];
// PAS 134 · Fases 3 i 4 intercanviades: 3 Codocències → EC2 = EC1 + codocència; 4 Especialitats → EC3 = EC2 + especialitat.
//   c2_ec2_codo  id_ec1, docents (2): les EC1 amb codocència. Cada EC1 dona una EC2 (id = el de l'EC1) i, si té codocència, una
//                segona EC2 relacionada (id = id de l'EC1 + '~2'). Totes dues fan totes les hores (dos docents alhora).
//   c2_ec3_esp   id_ec2, sub ('' o S1…), hores, especialitat, observacions. Amb les tisores, una EC2 es divideix en parts
//                (S1…Sn, que sumen les hores). Si no existeix, es llegeix c2_ec2_esp (PAS 127b: id_ec1 = id de la 1a EC2).
const C2_CODO_ = 'c2_ec2_codo', CAP_C2_CODO_ = ['id_ec1', 'docents', 'hores', 'data', 'desat_per'];   // PAS 205: hores = hores de codocència (buit = totes)
// PAS 135: + separat (sí: l'agrupament s'ha separat amb les tisores i és una targeta per ell sol, encara que tingui la mateixa especialitat)
const C2_EC3_ = 'c2_ec3_esp', CAP_C2_EC3_ = ['id_ec2', 'sub', 'hores', 'especialitat', 'separat', 'observacions', 'data', 'desat_per'];
// PAS 136 · Fase 5 Professorat (EC4 = EC3 + professor/a): id_ec3 = id de l'EC2 + '|' + part ('' o S1…); un docent per EC3
const C2_EC4_ = 'c2_ec4_prof', CAP_C2_EC4_ = ['id_ec3', 'id_professor', 'observacions', 'data', 'desat_per'];
const c2ClauEc3_ = (x) => x.ec2 + '|' + (x.sub || '');
// PAS 142 · Fase 5 Hores lectives: les hores lectives que ofereix cada docent per al repartiment (Desiderata 2). Sovint les
// assignades no són les oferides, però el total de l'especialitat es manté. L'ocupació real surt de «Valida» (fase 6).
// PAS 143: la fase 5 es diu «Hores lectives i càrrecs»: també el càrrec inicial de cada docent (id d'un càrrec de Càrrecs i
// Ocupació; les tutories, per nivell). «Valida» (fase 6) el passa a Càrrecs i Ocupació com a definitiu.
// PAS 145 · Fase 7 Grups concrets: l'agrupament concret de cada EC3 (si és diferent del de l'EC1; p. ex. 1r ESO B en lloc d'A)
const C2_GRUP7_ = 'c2_grups_concrets', CAP_C2_GRUP7_ = ['id_ec3', 'id_agrupament', 'data', 'desat_per'];
const C2_OFE_ = 'c2_hores_oferides', CAP_C2_OFE_ = ['id_professor', 'especialitat', 'hores', 'carrec', 'data', 'desat_per'];
const C2_BAL_ = 'c2_balanc_posicions';   // PAS 137: config › posició de les caixes del Balanç i transferències (fase 4), JSON {especialitat: {x, y}}
// PAS 138 · DESIDERATA 2 (per especialitat): estat que controla la direcció (visible, obert, bloquejat) i el progrés del cap
// (revisat = fase 1; tancada2 = repartiment (PAS 170: ja no s'usa); tancada3 = desiderata tancada; forcada = tancada per la direcció amb la desiderata
// bloquejada) i l'esborrany d'EC4 del cap (assignacions [{ec3, prof}], que «Aplica» passa a la fase 5) i les observacions.
// PAS 142: «Aplica» passa a dir-se «Valida»: a més de passar l'esborrany a les EC4 (fase 6), desa les hores de cada docent
// (validades, JSON {id: {lectives_eso, …}}) que surten a Càrrecs i Ocupació
const C2_D2_ = 'c2_des2', CAP_C2_D2_ = ['especialitat', 'estat', 'assignacions', 'observacions', 'aplicada', 'validades', 'data', 'desat_per'];
const C2_D2_ESTAT_ = ['visible', 'obert', 'bloquejat', 'revisat', 'tancada2', 'tancada3', 'forcada'];
const C2_D2_COMP_ = 'c2_des2_compacta';   // config › EC0 (matèria-nivell) amb les hores B compactades a la Desiderata 2 (JSON)
const C2_PCC4_ = 'c2_pcc_4t';   // PAS 134: config › franges d'optatives de 4t ESO per al PCC (JSON)
const CAP_C2_TUTG_ = ['id_professor', 'nivell', 'grup', 'data', 'desat_per'];
const CAP_C2_AGR_ = ['id', 'nivell', 'tipus', 'nom', 'clau_clickedu', 'grups_classe', 'itineraris', 'ordre', 'data', 'desat_per'];
// PAS 132 · Agrupament «Buit» (tipus buit, un per nivell com a màxim): una matèria que s'ofereix però que no ha triat cap alumne.
// PAS 133: la matèria associada al Buit SÍ que té EC1 (EC0 + Buit, amb les hores de la matèria) i segueix totes les fases (fins a
// la 5, la desiderata). Només no pot tenir, a més, cap altre agrupament.
// Els agrupaments també poden ser del nivell ESO-BAT (multinivell: Atenció individual, Aula d'acollida…), sense grups-classe.
const C2_BUIT_ = 'buit';
const C2_NIVELLS_ = NIVELLS_ESO.concat(NIVELLS_BAT, ['ESO-BAT']);   // ESO-BAT = multinivell (NIVELL_MULTI, definit més avall)
const C2_TIPUS_ = { ESO: ['comuna', 'diversitat', 'optativa'], BAT: ['comuna', 'modalitat', 'optativa'] };
// PAS 138 · Tipologies dels agrupaments (subgrups) per etapa. ESO: hores B, diversitat, optativa, itinerari, altres; Batxillerat:
// modalitat, optativa, altres. ESO-BAT (multinivell), qualsevol. A més, sempre: grup-classe i Buit.
const C2_TIPUS_AGR_ = { ESO: ['hores_b', 'diversitat', 'optativa', 'itinerari', 'altres'], BAT: ['modalitat', 'optativa', 'altres'], MULTI: ['hores_b', 'diversitat', 'optativa', 'itinerari', 'modalitat', 'altres'] };
const c2TipusAgr_ = (niv) => NIVELLS_BAT.indexOf(niv) >= 0 ? C2_TIPUS_AGR_.BAT : NIVELLS_ESO.indexOf(niv) >= 0 ? C2_TIPUS_AGR_.ESO : C2_TIPUS_AGR_.MULTI;
const c2TipusNivell_ = (niv) => NIVELLS_BAT.indexOf(niv) >= 0 ? C2_TIPUS_.BAT : NIVELLS_ESO.indexOf(niv) >= 0 ? C2_TIPUS_.ESO : ['comuna', 'diversitat', 'optativa', 'modalitat'];
// PAS 124b: «Sense especialitat» és una especialitat pròpia vàlida (la Tutoria la pot fer qualsevol docent)
const C2_SENSE_ESP_ = 'Sense especialitat';
// PAS 142: + 5 Hores lectives (oferta de cada docent, cap a la Desiderata 2); 6 Tauler de repartiment (abans 5 Professorat) i 7 Grups concrets (abans 6)
const C2_FASES_ = [1, 2, 3, 4, 5, 6, 7, 8];   // PAS 188: 1 Matèries · 2 Agrupaments · 3 Matèria-Agrupament · 4 Codocències · 5 Especialitats · 6 Hores lectives · 7 Tauler de repartiment · 8 Grups concrets
const C2_F_ = { mat: 1, agr: 2, ec1: 3, codo: 4, esp: 5, ofe: 6, rep: 7, g7: 8 };   // PAS 188: els números de les fases, per nom   // PAS 134: 1 Matèries · 2 Agrupaments · 3 Codocències · 4 Especialitats · 5 Hores lectives · 6 Tauler de repartiment · 7 Grups concrets
function c2Full_(ss, nom, cap) {
  let sh = ss.getSheetByName(nom);
  if (!sh) { sh = ss.insertSheet(nom); sh.getRange(1, 1, 1, cap.length).setValues([cap]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
// PAS 142 · VELOCITAT: a les accions dels mòduls 2 (c2_, d2_), cada full es llegeix una sola vegada per petició (memòria
// MEMO_FULLS_, també en les que escriuen); quan un full s'escriu (c2Escriu_, c2PosaConf_), se n'oblida la lectura.
function c2Oblida_(sh) { if (MEMO_FULLS_ && sh) delete MEMO_FULLS_[clauFull_(sh)]; }
function c2Conf_(ss) { const o = {}; const sh = ss.getSheetByName(FULL.conf); if (sh) llegeixFull_(sh).forEach((r) => { if (r.clau) o[r.clau] = r.valor; }); return o; }
function c2PosaConf_(ss, clau, valor) {
  const sh = c2Full_(ss, FULL.conf, ['clau', 'valor', 'descripcio']), vals = sh.getDataRange().getValues();
  c2Oblida_(sh);
  for (let i = 1; i < vals.length; i++) if (String(vals[i][0]).trim() === clau) { sh.getRange(i + 1, 2).setValues([[valor]]); return; }
  sh.appendRow([clau, valor, 'PAS 120']);
}
function c2Fases_(ss) { let o = {}; try { o = JSON.parse(String(c2Conf_(ss).c2_fases || '{}')) || {}; } catch (e) { o = {}; }
  // PAS 126: fora la fase 2 (Càrrecs) i «Especialitats i grups» (3) es parteix en 2 (Especialitats) i 3 (Grups)
  if (!o.v) o = { 1: o[1], 2: o[3], 3: o[3], 4: o[4], 5: o[5], 6: o[6], v: 126 };
  if (Number(o.v) === 126) o = { 1: o[1], 4: o[4], 5: o[5], 6: o[6], v: 127 };   // PAS 127b: 2 Agrupaments i 3 Especialitats tornen a començar
  if (Number(o.v) === 127) o = { 1: o[1], 2: o[2], 5: o[5], 6: o[6], v: 134 };   // PAS 134: 3 Codocències (nova) i 4 Especialitats (abans 3) tornen a començar (les dades es conserven)
  // PAS 142: la 5 (Professorat) passa a 6 (Tauler de repartiment) i la 6 a 7; la 5 (Hores lectives) és nova i comença oberta,
  // de manera que les posteriors també queden obertes (les dades es conserven)
  if (Number(o.v) === 134) o = { 1: o[1], 2: o[2], 3: o[3], 4: o[4], v: 142 };
  // PAS 188: la 2 (Agrupaments) es parteix en 2 Agrupaments (configuració) i 3 Matèria-Agrupament (EC1); les altres es desplacen
  if (Number(o.v) === 142) o = { 1: o[1], 2: o[2], 3: o[2], 4: o[3], 5: o[4], 6: o[5], 7: o[6], 8: o[7], v: 188 };
  const r = {}; C2_FASES_.forEach((n) => { r[n] = o[n] === 'tancada' ? 'tancada' : 'oberta'; }); return r; }
const c2DesaFases_ = (ss, f) => c2PosaConf_(ss, 'c2_fases', JSON.stringify(Object.assign({ v: 188 }, f)));
function c2Escriu_(ss, nom, cap, files, email) {
  const sh = c2Full_(ss, nom, cap), ara = ara_(); c2Oblida_(sh);
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(cap.length, sh.getLastColumn())).clearContent();
  // PAS 123: la capçalera sempre és la d'ara (si un full venia d'una versió anterior amb altres columnes)
  if (sh.getLastColumn() > cap.length) sh.getRange(1, cap.length + 1, 1, sh.getLastColumn() - cap.length).clearContent();
  sh.getRange(1, 1, 1, cap.length).setValues([cap]).setFontWeight('bold');
  const v = files.map((x, i) => cap.map((k) => k === 'ordre' ? i + 1 : k === 'data' ? ara : k === 'desat_per' ? email : (x[k] == null ? '' : x[k])));
  if (v.length) sh.getRange(2, 1, v.length, cap.length).setValues(v);
}
const c2Num_ = (x) => { const n = numCur_(x); return n > 0 ? Math.round(n * 10) / 10 : 0; };
const c2Num0_ = (x) => { const n = Number(String(x == null ? '' : x).replace(',', '.')); return isNaN(n) || n < 0 ? 0 : Math.round(n * 100) / 100; };
// PAS 203 · Les hores de cada associació matèria-agrupament (EC1) es defineixen SEMPRE a la fase 1 (no es desen ni s'editen):
//   · part A → hores A de la matèria;
//   · part B en un subgrup d'hores B (A_G1, A_G2…) → les hores B repartides entre els subgrups d'hores B del seu grup-classe
//     (2 h B amb G1 i G2 → 1 h cadascun);
//   · part B en un grup-classe o un altre subgrup → les hores B;
//   · el Buit → les hores de la matèria.
function c2HoresEc1_(m, a, part, agrs) {
  if (!m || !a) return 0;
  const r2 = (x) => Math.round(x * 100) / 100;
  if (a.tipus === C2_BUIT_) return m.hores_a || m.hores_b || 1;
  if (part !== 'B') return m.hores_a || m.hores_b || 0;
  if (a.tipus === 'hores_b') {
    const n = agrs.filter((x) => x.tipus === 'hores_b' && x.nivell === a.nivell && (x.grups || []).some((g) => (a.grups || []).indexOf(g) >= 0)).length || 1;
    return r2((m.hores_b || m.hores_a || 0) / n);
  }
  return m.hores_b || m.hores_a || 0;
}
function c2Llegeix_(ss) {
  const m = ss.getSheetByName(C2_MAT_), a = ss.getSheetByName(C2_AGR_);
  // PAS 122: la codocència es crea a la fase 4 (sobre els agrupaments); a la fase 1 només queda «prevista». Les segones parts
  // (codo_de) que s'haguessin fet amb el PAS 120 ja no es llegeixen i desapareixen en desar.
  const mat = (m ? llegeixFull_(m) : []).filter((x) => String(x.id || '').trim() && !String(x.codo_de || '').trim()).map((x) => ({ id: String(x.id), nivell: String(x.nivell || ''), materia: String(x.materia || ''), tipus: String(x.tipus || ''),
    hores_a: c2Num_(x.hores_a), hores_b: c2Num_(x.hores_b), clau: String(x.clau_clickedu || ''),
    // PAS 124b: les tutories importades abans sense especialitat passen a «Sense especialitat» (es desa en desar)
    especialitat_propia: String(x.especialitat_propia || '') || (/^tutoria\b/i.test(String(x.materia || '').trim()) ? C2_SENSE_ESP_ : ''),
    origen: String(x.origen || ''), observacions: String(x.observacions || '') }));
  const agr = (a ? llegeixFull_(a) : []).filter((x) => String(x.id || '').trim()).map((x) => ({ id: String(x.id), nivell: String(x.nivell || ''), tipus: String(x.tipus || ''), nom: String(x.nom || ''),
    clau: String(x.clau_clickedu || ''), grups: separa_(x.grups_classe), itineraris: separa_(x.itineraris) }));
  const c = ss.getSheetByName(C2_CAR_);
  const car0 = (c ? llegeixFull_(c) : []).filter((x) => String(x.id || '').trim()).map((x) => ({ id: String(x.id), tipus: String(x.tipus || ''), nom: String(x.nom || ''), ambit: String(x.ambit || ''),
    profs: separa_(x.id_professor), reduccio: c2Num_(x.reduccio), observacions: String(x.observacions || ''), web_ca: String(x.web_ca || ''), web_es: String(x.web_es || ''), web_en: String(x.web_en || ''), d2: c2CarD2_(x.desiderata) }));
  // PAS 125: les tutories per grup-classe (PAS 123) passen a una per nivell (es desa en desar)
  // PAS 127: «altres» → «coordinacio» (Altres coordinacions); les coordinacions de nivell → «coord_nivell» (amb el nivell)
  car0.forEach((x) => {
    if (x.tipus === 'altres') x.tipus = 'coordinacio';
    if (x.tipus === 'coordinacio' && esCoordNivell_(x.nom)) { x.tipus = 'coord_nivell';
      if (!x.ambit) x.ambit = C2_AMBITS_COORD_.filter((n) => x.nom.indexOf(n) >= 0).sort((a, b) => b.length - a.length)[0] || (/batx/i.test(x.nom) ? 'Batxillerat' : ''); } });
  const car = [], perNiv = {};
  car0.forEach((x) => {
    if (x.tipus !== 'tutoria') return car.push(x);
    const niv = C2_NIVELLS_.indexOf(x.ambit) >= 0 ? x.ambit : x.ambit.replace(/\s+\S+$/, '');
    if (!perNiv[niv]) { perNiv[niv] = Object.assign({}, x, { ambit: niv, nom: 'Tutors/es de ' + niv, profs: [] }); car.push(perNiv[niv]); }
    const T = perNiv[niv]; x.profs.forEach((p) => { if (T.profs.indexOf(p) < 0) T.profs.push(p); }); T.d2 = Object.assign({}, x.d2, T.d2); T.reduccio = Math.max(T.reduccio, x.reduccio); });
  // PAS 126: tutoria de cada grup-classe (Currículum 2 › Grups concrets), si ja s'ha decidit
  const tg = ss.getSheetByName(C2_TUTG_);
  const tutg = (tg ? llegeixFull_(tg) : []).filter((x) => String(x.id_professor || '').trim() && String(x.grup || '').trim())
    .map((x) => ({ id: String(x.id_professor).trim(), nivell: String(x.nivell || '').trim(), grup: String(x.grup).trim().toUpperCase() }));
  // PAS 127b: EC1 (agrupaments) i EC2 (especialitats). Les EC1 d'EC0 o agrupaments que ja no hi són, fora.
  const M = {}, A = {}; mat.forEach((x) => { M[x.id] = x; }); agr.forEach((x) => { A[x.id] = x; });
  const e1 = ss.getSheetByName(C2_EC1_);
  const ec1 = (e1 ? llegeixFull_(e1) : []).filter((x) => M[String(x.id_ec0 || '')] && A[String(x.id_agr || '')])
    .map((x) => ({ id: String(x.id), ec0: String(x.id_ec0), agr: String(x.id_agr), part: String(x.part || 'A') === 'B' ? 'B' : 'A', hores: c2Num_(x.hores) }));
  // PAS 203: les hores de l'EC1 surten sempre de la fase 1 (c2HoresEc1_); les desades no compten
  ec1.forEach((x) => { const h = c2HoresEc1_(M[x.ec0], A[x.agr], x.part, agr); if (h > 0) x.hores = h; });
  const ant = ss.getSheetByName(C2_EC1_ANT_), espAnt = {};
  (ant ? llegeixFull_(ant) : []).forEach((x) => { if (x.id_ec0 && x.especialitat) espAnt[String(x.id_ec0)] = String(x.especialitat); });
  // PAS 134 · Fase 3 Codocències (EC2): una EC2 per EC1 i, amb codocència, una segona de relacionada (~2)
  const E1 = {}; ec1.forEach((x) => { E1[x.id] = x; });
  const cd = ss.getSheetByName(C2_CODO_), codo = [], codo_h = {};
  (cd ? llegeixFull_(cd) : []).forEach((x) => { const id = String(x.id_ec1 || ''); if (E1[id] && codo.indexOf(id) < 0 && (Number(x.docents) || 2) >= 2) { codo.push(id); const h = c2Num_(x.hores); if (h > 0 && h < E1[id].hores) codo_h[id] = h; } });
  // PAS 205 · CODOCÈNCIA PARCIAL: el 2n docent (②) només fa unes quantes hores de la matèria (p. ex. 1 de 3); la ① les té totes
  const ec2 = []; ec1.forEach((x) => { const co = codo.indexOf(x.id) >= 0; ec2.push({ id: x.id, ec1: x.id, k: 1, codo: co, hores: x.hores }); if (co) ec2.push({ id: x.id + '~2', ec1: x.id, k: 2, codo: true, hores: codo_h[x.id] || x.hores, parcial: !!codo_h[x.id] }); });
  // PAS 134 · Fase 4 Especialitats (EC3): de c2_ec3_esp; si encara no n'hi ha, del full del PAS 127b (c2_ec2_esp, per EC1 = la 1a EC2)
  const e3 = ss.getSheetByName(C2_EC3_) || ss.getSheetByName(C2_EC2_), E3 = {};
  (e3 ? llegeixFull_(e3) : []).forEach((x) => { const id = String(x.id_ec2 || x.id_ec1 || ''); (E3[id] = E3[id] || []).push({ sub: String(x.sub || ''), hores: c2Num_(x.hores), especialitat: String(x.especialitat || ''), separat: /^s[ií]$/.test(norm_(x.separat)), observacions: String(x.observacions || '') }); });
  const ec3 = [];
  ec2.forEach((x) => { const L = E3[x.id], m = M[E1[x.ec1].ec0];
    // PAS 191: una EC3 sense dividir (una sola part) pren sempre les hores de l'EC2 (= les de la fase 3, que surten de la fase 1);
    // només les parts fetes amb les tisores conserven les seves hores
    if (L && L.length === 1) ec3.push(Object.assign({ ec2: x.id, nou: false }, L[0], { hores: x.hores }));
    else if (L && L.length) L.forEach((y) => ec3.push(Object.assign({ ec2: x.id, nou: false }, y)));
    else ec3.push({ ec2: x.id, sub: '', hores: x.hores, especialitat: espAnt[m.id] || m.especialitat_propia, separat: false, observacions: '', nou: true }); });
  // PAS 136 · Fase 5 Professorat (EC4): les EC4 d'EC3 que ja no hi són (p. ex. s'ha tornat a dividir), fora
  const K3 = {}; ec3.forEach((x) => { K3[c2ClauEc3_(x)] = 1; });
  const e4 = ss.getSheetByName(C2_EC4_), ec4 = [], vist4 = {};
  (e4 ? llegeixFull_(e4) : []).forEach((x) => { const k = String(x.id_ec3 || ''), p = String(x.id_professor || '').trim(); if (!K3[k] || !p || vist4[k]) return; vist4[k] = 1; ec4.push({ ec3: k, prof: p, observacions: String(x.observacions || '') }); });
  // PAS 142 · Fase 5 Hores lectives (oferta de cada docent)
  const of = ss.getSheetByName(C2_OFE_), oferides = [], vistO = {};
  (of ? llegeixFull_(of) : []).forEach((x) => { const p = String(x.id_professor || '').trim(), h = String(x.hores == null ? '' : x.hores).replace(',', '.').trim();
    if (!p || vistO[p] || h === '' || isNaN(Number(h))) return; vistO[p] = 1; oferides.push({ prof: p, especialitat: String(x.especialitat || ''), hores: c2Num0_(h), carrec: String(x.carrec || '') }); });
  // PAS 145 · Fase 7 Grups concrets
  const AG = {}; agr.forEach((a) => { AG[a.id] = 1; });
  const g7 = ss.getSheetByName(C2_GRUP7_), grups7 = [], vist7 = {};
  (g7 ? llegeixFull_(g7) : []).forEach((x) => { const k = String(x.id_ec3 || ''), a = String(x.id_agrupament || ''); if (!K3[k] || !AG[a] || vist7[k]) return; vist7[k] = 1; grups7.push({ ec3: k, agr: a }); });
  return { materies: mat, agrupaments: agr, carrecs: car, tutors_grup: tutg, ec1: ec1, codo: codo, codo_h: codo_h, ec2: ec2, ec3: ec3, ec4: ec4, oferides: oferides, grups7: grups7 };
}
// Professorat (del nucli, només lectura) per triar qui té cada càrrec
function c2Professorat_() {
  try { return actiusPlanificacio_().map((p) => ({ id: String(p.id_professor), nom: [p.cognom1, p.cognom2].filter(Boolean).join(' ') + ', ' + p.nom, especialitat: String(p.especialitat || ''), jornada: String(p.jornada || 'Sencera') }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'ca')); } catch (e) { return []; }
}
function c2ValidaCar_(car, agr, prof, err, complet) {
  const ids = {}; prof.forEach((p) => { ids[p.id] = p; });
  const gcsNiv = {}; agr.filter((x) => x.tipus === 'grup_classe').forEach((x) => { gcsNiv[x.nivell] = (gcsNiv[x.nivell] || 0) + 1; });
  const tut = {}, noms = {};
  car.forEach((x) => { const nom = x.nom || '(sense nom)', P = x.profs || [];
    if (!x.nom) err.push('Un càrrec no té nom.');
    if (C2_TIPUS_CARREC_.indexOf(x.tipus) < 0) err.push(nom + ': tipus desconegut.');
    P.forEach((id) => { if (prof.length && !ids[id]) err.push(nom + ': un docent no és al professorat actiu (' + id + ').'); });
    if (P.length !== P.filter((v, i, a) => a.indexOf(v) === i).length) err.push(nom + ': un docent hi surt dues vegades.');
    if (x.tipus !== 'tutoria' && P.length > 1) err.push(nom + ': només un docent (les tutories en poden tenir diversos).');
    if (x.tipus === 'coord_nivell' && C2_AMBITS_COORD_.indexOf(x.ambit) < 0) err.push(nom + ': cal el nivell o l\'etapa que coordina.');   // PAS 127
    if (!(x.reduccio >= 0 && x.reduccio <= 20)) err.push(nom + ': la reducció ha de ser entre 0 i 20 h.');
    if (x.tipus === 'tutoria') {
      if (!gcsNiv[x.ambit]) err.push(nom + ': el nivell «' + x.ambit + '» no té grups-classe.');
      else { if (tut[x.ambit]) err.push(x.ambit + ': dues targetes de tutoria.'); tut[x.ambit] = 1;
        if (P.length > gcsNiv[x.ambit]) err.push(x.ambit + ': ' + P.length + ' tutors per a ' + gcsNiv[x.ambit] + ' grups-classe.');
        else if (complet && P.length < gcsNiv[x.ambit]) err.push(x.ambit + ': falten ' + (gcsNiv[x.ambit] - P.length) + ' tutors (' + P.length + ' de ' + gcsNiv[x.ambit] + ').'); } }
    const k = normSg_(x.nom + '|' + x.ambit); if (noms[k]) err.push(nom + ': repetit.'); noms[k] = 1; });
  if (complet) Object.keys(gcsNiv).forEach((n) => { if (!tut[n]) err.push(n + ': falta la tutoria.'); });
  return err;
}
// PAS 127b · Comprovació de la fase 2 (Agrupaments): cada EC1 amb un agrupament del seu nivell i hores; en tancar (complet),
// cap EC0 sense EC1
function c2ValidaEc1_(ec1, D, err, complet) {
  const M = {}, A = {}, n = {}; D.materies.forEach((x) => { M[x.id] = x; }); D.agrupaments.forEach((x) => { A[x.id] = x; });
  const vist = {};
  ec1.forEach((x) => { const m = M[x.ec0], a = A[x.agr]; if (!m) return err.push('EC1 d\'una matèria que no existeix (' + x.ec0 + ').');
    const nom = m.materia + ' · ' + m.nivell; if (!a) return err.push(nom + ': agrupament desconegut (' + x.agr + ').');
    if (m.nivell !== 'ESO-BAT' && a.nivell !== m.nivell) err.push(nom + ': l\'agrupament ' + c2NomAgr_(a) + ' és d\'un altre nivell.');
    if (!(x.hores > 0)) err.push(nom + ' · ' + c2NomAgr_(a) + ': calen hores.');
    const k = x.ec0 + '|' + x.agr + '|' + x.part; if (vist[k]) err.push(nom + ' · ' + c2NomAgr_(a) + ': repetit.'); vist[k] = 1; n[x.ec0] = 1; });
  // PAS 132/133: una matèria amb el Buit (cap alumne) no pot tenir cap altre agrupament
  const buit = {}, altres = {}; ec1.forEach((x) => { const a = A[x.agr]; if (!a || !M[x.ec0]) return; if (a.tipus === C2_BUIT_) buit[x.ec0] = 1; else altres[x.ec0] = 1; });
  Object.keys(buit).forEach((id) => { if (altres[id]) err.push(M[id].materia + ' · ' + M[id].nivell + ': té el «Buit» (cap alumne) i alhora altres agrupaments. Traieu-ne una de les dues coses.'); });
  if (complet) D.materies.forEach((m) => { if (!n[m.id]) err.push(m.materia + ' · ' + m.nivell + ': sense cap agrupament (EC1).'); });
  return err;
}
// PAS 190 · Grups-classe d'un subgrup ESO-BAT (grup mixt entre nivells): «1r ESO A» (nivell + lletra)
function c2PartGcMixt_(g) { const t = String(g || '').trim().replace(/\s+/g, ' '), tl = t.toLowerCase();
  const n = NIVELLS_ESO.concat(NIVELLS_BAT).slice().sort((a, b) => b.length - a.length).filter((v) => tl.indexOf(v.toLowerCase() + ' ') === 0)[0];
  if (!n) return null; const ll = t.slice(n.length).trim().toUpperCase(); return /^[A-Z0-9]{1,4}$/.test(ll) ? { niv: n, ll: ll } : null; }
function c2GcMixt_(g) { const q = c2PartGcMixt_(g); return q ? q.niv + ' ' + q.ll : String(g || '').trim().slice(0, 20); }
const c2NomAgr_ = (a) => a.tipus === 'grup_classe' ? a.nivell + ' ' + a.nom : a.nom;
// PAS 127b · Comprovació de la fase 3 (Especialitats): cada EC2 amb especialitat; en tancar, una especialitat real (també les
// tutories, que no en tenen de pròpia però sí qui la fa) i les parts d'una EC1 sumen les seves hores
// PAS 134 · Fase 4 (EC3 = EC2 + especialitat): cada part d'una EC2 existent, amb especialitat i hores; les parts sumen les hores
// PAS 136 · EC4: el docent ha de ser del professorat actiu; una codocència, dos docents diferents; per tancar la fase 5, totes
// les EC3 amb docent (menys les del Buit: matèria sense alumnat)
function c2ValidaEc4_(ec4, D, prof, err, complet) {
  const ids = {}, E2 = {}, E1 = {}, M = {}, A = {}, per = {}; prof.forEach((p) => { ids[p.id] = 1; }); D.ec2.forEach((x) => { E2[x.id] = x; }); D.ec1.forEach((x) => { E1[x.id] = x; }); D.materies.forEach((x) => { M[x.id] = x; }); D.agrupaments.forEach((x) => { A[x.id] = x; });
  const nom = (k) => { const ec2 = k.split('|')[0], sub = k.split('|')[1], e2 = E2[ec2], e = e2 && E1[e2.ec1]; return e ? M[e.ec0].materia + ' (' + M[e.ec0].nivell + ') · ' + c2NomAgr_(A[e.agr]) + (e2.k === 2 ? ' · codocència 2' : '') + (sub ? ' · ' + sub : '') : k; };
  ec4.forEach((x) => { per[x.ec3] = x.prof; if (prof.length && !ids[x.prof]) err.push(nom(x.ec3) + ': el docent no és al professorat actiu (' + x.prof + ').'); });
  D.ec3.forEach((y) => { const e2 = E2[y.ec2]; if (!e2 || e2.k !== 2) return; const p2 = per[c2ClauEc3_(y)], p1 = per[e2.ec1 + '|' + y.sub];
    if (p1 && p2 && p1 === p2) err.push(nom(c2ClauEc3_(y)) + ': la codocència necessita dos docents diferents.'); });
  if (complet) D.ec3.forEach((y) => { const e2 = E2[y.ec2], e = e2 && E1[e2.ec1]; if (!e || (A[e.agr] || {}).tipus === C2_BUIT_) return; if (!per[c2ClauEc3_(y)]) err.push(nom(c2ClauEc3_(y)) + ': falta el professor/a.'); });
  return err;
}
function c2ValidaEc3_(ec3, D, err, complet) {
  const E = {}, E2 = {}, M = {}, A = {}; D.ec1.forEach((x) => { E[x.id] = x; }); D.ec2.forEach((x) => { E2[x.id] = x; }); D.materies.forEach((x) => { M[x.id] = x; }); D.agrupaments.forEach((x) => { A[x.id] = x; });
  const suma = {};
  ec3.forEach((x) => { const e2 = E2[x.ec2]; if (!e2) return err.push('EC3 d\'una EC2 que no existeix (' + x.ec2 + ').'); const e = E[e2.ec1];
    const nom = M[e.ec0].materia + ' · ' + c2NomAgr_(A[e.agr]) + (e2.k === 2 ? ' · codocència 2' : '') + (x.sub ? ' · ' + x.sub : '');
    if (x.especialitat && x.especialitat !== C2_SENSE_ESP_ && ESPECIALITATS.indexOf(x.especialitat) < 0) err.push(nom + ': especialitat desconeguda (' + x.especialitat + ').');
    if (complet && (!x.especialitat || x.especialitat === C2_SENSE_ESP_)) err.push(nom + ': falta l\'especialitat que la fa.');
    if (!(x.hores > 0)) err.push(nom + ': calen hores.');
    suma[x.ec2] = (suma[x.ec2] || 0) + (x.hores || 0); });
  Object.keys(suma).forEach((id) => { const e = E[E2[id].ec1], h = E2[id].hores; if (Math.abs(suma[id] - h) > 0.01) err.push(M[e.ec0].materia + ' · ' + c2NomAgr_(A[e.agr]) + (E2[id].parcial ? ' · codocència 2' : '') + ': les parts (✂) sumen ' + suma[id] + ' h i ' + (E2[id].parcial ? 'la codocència parcial en té ' : 'la matèria en té ') + h + (E2[id].parcial ? ' (fase 4).' : ' (fases 1 i 3).')); /* PAS 191 · PAS 205: les hores de l'EC2 */ });
  if (complet) D.ec2.forEach((x) => { if (!suma[x.id]) { const e = E[x.ec1]; err.push(M[e.ec0].materia + ' · ' + c2NomAgr_(A[e.agr]) + ': sense especialitat (EC3).'); } });
  return err;
}
// PAS 134 · Franges d'optatives de 4t ESO (PCC): {franges: [{nom, hores, itineraris: {Tecnològic: 'text', …}} | {nom, hores, materies: 'text'}]}
const C2_ITINERARIS_4T_ = ['Tecnològic', 'Científic', 'Social', 'Humanístic', 'Artístic'];
function c2Pcc4Net_(o) {
  const F = (o && Array.isArray(o.franges) ? o.franges : []).slice(0, 3);
  return { franges: [0, 1, 2].map((i) => { const f = F[i] || {}, h = c2Num_(f.hores) || 3, it = i < 2;
    const r = { nom: 'Franja ' + (i + 1), hores: h };
    if (it) { r.itineraris = {}; C2_ITINERARIS_4T_.forEach((k) => { r.itineraris[k] = String((f.itineraris || {})[k] || '').trim().slice(0, 300); }); } else r.materies = String(f.materies || '').trim().slice(0, 500);
    return r; }) };
}
function c2BalNet_(o) { const r = {}; Object.keys(o && typeof o === 'object' ? o : {}).slice(0, 200).forEach((k) => { const v = o[k] || {}, x = Number(v.x), y = Number(v.y); if (isFinite(x) && isFinite(y)) r[String(k).slice(0, 80)] = { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }; }); return r; }
function c2Bal_(ss) { try { return c2BalNet_(JSON.parse(String(c2Conf_(ss)[C2_BAL_] || '{}'))); } catch (e) { return {}; } }
function c2D2Llegeix_(ss, D) {
  const sh = ss.getSheetByName(C2_D2_), K3 = {}, o = {};
  if (D) D.ec3.forEach((x) => { K3[c2ClauEc3_(x)] = x.especialitat || C2_SENSE_ESP_; });
  (sh ? llegeixFull_(sh) : []).forEach((r) => { const e = String(r.especialitat || '').trim(); if (!e) return;
    let est = {}, as = []; try { est = JSON.parse(String(r.estat || '{}')) || {}; } catch (er) { est = {}; } try { as = JSON.parse(String(r.assignacions || '[]')) || []; } catch (er) { as = []; }
    const estat = {}; C2_D2_ESTAT_.forEach((k) => { estat[k] = !!est[k]; });
    const vist = {}; as = (Array.isArray(as) ? as : []).map((x) => ({ ec3: String(x.ec3 || ''), prof: String(x.prof || '').trim() })).filter((x) => x.prof && (!D || K3[x.ec3] === e) && !vist[x.ec3] && (vist[x.ec3] = 1));
    let va = {}; try { va = JSON.parse(String(r.validades || '{}')) || {}; } catch (er) { va = {}; }
    o[e] = { especialitat: e, estat: estat, assignacions: as, observacions: String(r.observacions || ''), aplicada: String(r.aplicada || ''), validades: va && typeof va === 'object' ? va : {}, data: String(r.data || ''), desat_per: String(r.desat_per || '') }; });
  return o;
}
// PAS 142 · On compten les hores d'una EC3 a l'Ocupació (columnes de Càrrecs i Ocupació): la matèria Tutoria, a la tutoria del
// nivell (1r/2n ESO, 3r/4t ESO, Batxillerat); l'Atenció individual, a la seva columna; la resta, a ESO o Batxillerat segons el
// nivell (els multinivell ESO-BAT, com l'Aula d'acollida, compten com a ESO). Les lectives d'ESO i de Bat NO inclouen la tutoria.
function c2ColLectiva_(m) {
  const mat = String((m && m.materia) || '').trim(), niv = String((m && m.nivell) || '');
  if (/^tutoria\b/i.test(mat)) return NIVELLS_BAT.indexOf(niv) >= 0 ? 'tutoria_bat' : (niv === '1r ESO' || niv === '2n ESO') ? 'tutoria_eso12' : 'tutoria_eso34';
  if (/atenci[oó] individual/i.test(mat)) return 'atencio_individual';
  return NIVELLS_BAT.indexOf(niv) >= 0 ? 'lectives_bat' : 'lectives_eso';
}
const COLS_LECTIVES_C2_ = ['lectives_eso', 'lectives_bat', 'atencio_individual', 'tutoria_eso12', 'tutoria_eso34', 'tutoria_bat'];
// Hores de cada docent (EC4) d'una especialitat (EC3), repartides per les columnes de l'Ocupació: {id: {lectives_eso: 12, …}}
function c2HoresDocents_(D, ec4, esp) {
  const E2 = {}, E1 = {}, M = {}, A = {}, Y = {}; D.ec2.forEach((x) => { E2[x.id] = x; }); D.ec1.forEach((x) => { E1[x.id] = x; }); D.materies.forEach((x) => { M[x.id] = x; }); D.agrupaments.forEach((x) => { A[x.id] = x; });
  D.ec3.forEach((y) => { Y[c2ClauEc3_(y)] = y; });
  const o = {};
  ec4.forEach((x) => { const y = Y[x.ec3]; if (!y || !x.prof) return; if (esp && (y.especialitat || C2_SENSE_ESP_) !== esp) return;
    const e2 = E2[y.ec2], e1 = e2 && E1[e2.ec1], m = e1 && M[e1.ec0]; if (!m || (A[e1.agr] || {}).tipus === C2_BUIT_) return;
    const d = o[x.prof] = o[x.prof] || {}, k = c2ColLectiva_(m); d[k] = Math.round(((d[k] || 0) + (y.hores || 0)) * 100) / 100; });
  return o;
}
function c2D2Buit_(e) { const estat = {}; C2_D2_ESTAT_.forEach((k) => { estat[k] = false; }); return { especialitat: e, estat: estat, assignacions: [], observacions: '', aplicada: '', validades: {}, data: '', desat_per: '' }; }
function c2D2Escriu_(ss, M, email) {
  const ll = Object.keys(M).sort((a, b) => a.localeCompare(b, 'ca')).map((e) => ({ especialitat: e, estat: JSON.stringify(M[e].estat), assignacions: JSON.stringify(M[e].assignacions), observacions: M[e].observacions, aplicada: M[e].aplicada || '', validades: JSON.stringify(M[e].validades || {}) }));
  c2Escriu_(ss, C2_D2_, CAP_C2_D2_, ll, email);
}
function c2D2Comp_(ss) { try { const a = JSON.parse(String(c2Conf_(ss)[C2_D2_COMP_] || '[]')); return Array.isArray(a) ? a.map(String) : []; } catch (e) { return []; } }
// Hores que cada docent té a les desiderates 2 de les ALTRES especialitats: {id: [{especialitat, hores}]}
function c2D2Altres_(M, D, esp) {
  const H = {}; D.ec3.forEach((x) => { H[c2ClauEc3_(x)] = x.hores || 0; });
  const o = {}; Object.keys(M).forEach((e) => { if (e === esp) return; M[e].assignacions.forEach((a) => { const h = H[a.ec3] || 0; if (!h) return; const l = o[a.prof] = o[a.prof] || [], y = l.filter((z) => z.especialitat === e)[0]; if (y) y.hores += h; else l.push({ especialitat: e, hores: h }); }); });
  return o;
}
// PAS 142 · «Valida» una desiderata: les EC4 de l'especialitat = l'esborrany del cap; les hores de cada docent queden desades
// (X.validades) per a Càrrecs i Ocupació. Torna {ec4 (totes), err}.
function c2D2Valida_(D, ec4Ara, X, esp, prof) {
  const K = {}; D.ec3.forEach((x) => { if ((x.especialitat || C2_SENSE_ESP_) === esp) K[c2ClauEc3_(x)] = 1; });
  const ec4 = ec4Ara.filter((x) => !K[x.ec3]).concat(X.assignacions.filter((a) => K[a.ec3]).map((a) => ({ ec3: a.ec3, prof: a.prof, observacions: '' })));
  const err = c2ValidaEc4_(ec4, D, prof, []); if (err.length) return { ec4: ec4Ara, err: err };
  X.validades = c2HoresDocents_(D, ec4, esp); X.aplicada = ara_();
  const canvis = c2CarrecsD2_(D, esp, prof);   // PAS 144 (abans PAS 143: només n'afegia)
  return { ec4: ec4, err: [], carrecs: canvis.length, canvis: canvis };
}
// PAS 144 · Origen dels càrrecs posats per «Valida»: columna «desiderata» de c2_carrecs = JSON {id docent: especialitat}
function c2CarD2_(v) { let o = {}; try { o = JSON.parse(String(v || '{}')) || {}; } catch (e) { o = {}; } const r = {}; if (o && typeof o === 'object') Object.keys(o).forEach((k) => { if (o[k]) r[String(k)] = String(o[k]); }); return r; }
function c2CarFila_(x) { const d = {}; Object.keys(x.d2 || {}).forEach((p) => { if (x.profs.indexOf(p) >= 0) d[p] = x.d2[p]; });
  return Object.assign({}, x, { id_professor: x.profs.join('|'), desiderata: Object.keys(d).length ? JSON.stringify(d) : '' }); }
// PAS 144 · Els càrrecs inicials (fase 5) d'una especialitat a Càrrecs i Ocupació: primer es treuen els que aquella desiderata hi
// havia posat (origen d2 = esp), després s'hi posen els d'ara. Els posats a mà no es toquen mai (si el docent ja hi era, continua
// sent manual). Modifica D.carrecs i torna els canvis nets: [{tipus: 'treu'|'afegeix', prof, docent, carrec}].
function c2CarrecsD2_(D, esp, prof) {
  const abans = {}; D.carrecs.forEach((c) => { abans[c.id] = c.profs.slice(); c.d2 = c.d2 || {}; });
  D.carrecs.forEach((c) => { Object.keys(c.d2).forEach((p) => { if (c.d2[p] !== esp) return; delete c.d2[p]; const i = c.profs.indexOf(p); if (i >= 0) c.profs.splice(i, 1); }); });
  const O = {}, N = {}; (D.oferides || []).forEach((o) => { O[o.prof] = o; }); prof.forEach((p) => { N[p.id] = p.nom; });
  prof.forEach((p) => { if (p.especialitat !== esp) return; const o = O[p.id]; if (!o || !o.carrec || o.carrec === 'cap') return;
    const c = D.carrecs.filter((x) => x.id === o.carrec)[0]; if (c && c.profs.indexOf(p.id) < 0) { c.profs.push(p.id); c.d2[p.id] = esp; } });
  const canvis = [];
  D.carrecs.forEach((c) => { abans[c.id].forEach((p) => { if (c.profs.indexOf(p) < 0) canvis.push({ tipus: 'treu', prof: p, docent: N[p] || p, carrec: c.nom }); }); });
  D.carrecs.forEach((c) => { c.profs.forEach((p) => { if (abans[c.id].indexOf(p) < 0) canvis.push({ tipus: 'afegeix', prof: p, docent: N[p] || p, carrec: c.nom }); }); });
  return canvis;
}
// PAS 144 · Tancar la fase 6: amb «previsio», l'estat de cada desiderata (no desa res). Si no, valida les que estan a punt i les
// amb avisos que s'han marcat (req.valida), desa EC4, càrrecs i desiderates, comprova que no falti cap docent i tanca.
// PAS 145 · Fase 7: l'agrupament concret ha de ser del mateix nivell, no el Buit, i un grup-classe si l'original ho és (si no, un
// subgrup del mateix tipus). Torna només els que canvien l'agrupament de l'EC1.
function c2ValidaGrups7_(llista, D, err) {
  const A = {}, E1 = {}, E2 = {}, M = {}, K = {}; D.agrupaments.forEach((x) => { A[x.id] = x; }); D.ec1.forEach((x) => { E1[x.id] = x; }); D.ec2.forEach((x) => { E2[x.id] = x; }); D.materies.forEach((x) => { M[x.id] = x; });
  D.ec3.forEach((y) => { const e2 = E2[y.ec2], e1 = e2 && E1[e2.ec1]; if (e1) K[c2ClauEc3_(y)] = e1; });
  const vist = {}, out = [];
  (Array.isArray(llista) ? llista : []).slice(0, 8000).forEach((x) => { const k = String(x.ec3 || ''), a = A[String(x.agr || '')], e1 = K[k]; if (!e1 || vist[k]) return; vist[k] = 1;
    const o = A[e1.agr], m = M[e1.ec0], nom = m ? m.materia + ' · ' + m.nivell : k;
    if (!a) return err.push(nom + ': agrupament desconegut.'); if (!o || a.id === o.id) return;
    if (a.tipus === C2_BUIT_ || a.nivell !== o.nivell) return err.push(nom + ': ' + c2NomAgr_(a) + ' no és del mateix nivell.');
    if ((o.tipus === 'grup_classe') !== (a.tipus === 'grup_classe') || (o.tipus !== 'grup_classe' && o.tipus !== a.tipus)) return err.push(nom + ': ' + c2NomAgr_(o) + ' no es pot canviar per ' + c2NomAgr_(a) + ' (tipus diferent).');
    out.push({ ec3: k, agr: a.id }); });
  return out;
}
// PAS 145 · Tancar la fase 7: dues EC3 de la mateixa matèria (part, part ECX_S i codocència) no poden acabar al mateix agrupament
function c2ValidaG7Tanca_(D, err) {
  const A = {}, E1 = {}, E2 = {}, M = {}, G = {}; D.agrupaments.forEach((x) => { A[x.id] = x; }); D.ec1.forEach((x) => { E1[x.id] = x; }); D.ec2.forEach((x) => { E2[x.id] = x; }); D.materies.forEach((x) => { M[x.id] = x; });
  (D.grups7 || []).forEach((x) => { G[x.ec3] = x.agr; }); const vist = {};
  D.ec3.forEach((y) => { const e2 = E2[y.ec2], e1 = e2 && E1[e2.ec1]; if (!e1 || !A[e1.agr] || A[e1.agr].tipus === C2_BUIT_) return; const a = G[c2ClauEc3_(y)] || e1.agr, k = [e1.ec0, e1.part, y.sub || '', e2.k, a].join('|');
    if (vist[k]) { const m = M[e1.ec0]; err.push((m ? m.materia + ' · ' + m.nivell : e1.ec0) + ': dues targetes al mateix agrupament (' + c2NomAgr_(A[a] || { nom: a }) + ').'); } vist[k] = 1; });
  return err;
}
function c2Tanca6_(ss, fases, req, email) {
  const D = c2Llegeix_(ss), M = c2D2Llegeix_(ss, D), prof = c2Professorat_();
  if (req.provisional) {   // PAS 145 · per provar la fase 7: sense validar; les EC4 = esborranys (o les EC4 de les especialitats sense esborrany)
    const espK = {}; D.ec3.forEach((y) => { espK[c2ClauEc3_(y)] = y.especialitat || C2_SENSE_ESP_; });
    const amb = {}; Object.keys(M).forEach((e) => { if (M[e].assignacions.length) amb[e] = 1; });
    const ec4 = D.ec4.filter((x) => !amb[espK[x.ec3]]); Object.keys(amb).forEach((e) => M[e].assignacions.forEach((a) => { if (espK[a.ec3] === e && a.prof) ec4.push({ ec3: a.ec3, prof: a.prof, observacions: '' }); }));
    c2Escriu_(ss, C2_EC4_, CAP_C2_EC4_, ec4.map((x) => ({ id_ec3: x.ec3, id_professor: x.prof, observacions: x.observacions || '' })), email);
    fases[C2_F_.rep] = 'tancada'; c2DesaFases_(ss, fases); historial_(email, 'c2_fase_tanca', 'c2', String(C2_F_.rep), 'provisional');
    return { ok: true, fases: fases, provisional: true };
  }
  const est = c2Estat6_(D, M, prof);
  if (req.previsio) return { ok: true, previsio: true, estat: est };
  const tria = (Array.isArray(req.valida) ? req.valida : []).map(String);
  const inc = est.filter((x) => x.tipus === 'incompleta');
  if (inc.length) { const d = []; inc.forEach((x) => x.errors.forEach((t) => d.push(x.especialitat + ': ' + t))); return { ok: false, error: 'c2_comprovacio', detalls: d.slice(0, 60), n: d.length }; }
  const noTriades = est.filter((x) => x.tipus === 'avisos' && tria.indexOf(x.especialitat) < 0);
  if (noTriades.length) return { ok: false, error: 'd2_avisos', detalls: noTriades.map((x) => x.especialitat + ': ' + x.avisos.join(' · ')).slice(0, 60), n: noTriades.length };
  let ec4 = D.ec4.slice(), nCar = 0; const fetes = [], errs = [];
  est.forEach((x) => { if (x.tipus !== 'a_punt' && x.tipus !== 'avisos') return; const X = M[x.especialitat] || (M[x.especialitat] = c2D2Buit_(x.especialitat));
    const r = c2D2Valida_(D, ec4, X, x.especialitat, prof); if (r.err.length) { errs.push.apply(errs, r.err.map((t) => x.especialitat + ': ' + t)); return; }
    ec4 = r.ec4; nCar += r.carrecs || 0; fetes.push(x.especialitat); });
  c2ValidaEc4_(ec4, D, prof, errs, true);
  if (errs.length) return { ok: false, error: 'c2_comprovacio', detalls: errs.slice(0, 60), n: errs.length };
  c2Escriu_(ss, C2_EC4_, CAP_C2_EC4_, ec4.map((x) => ({ id_ec3: x.ec3, id_professor: x.prof, observacions: x.observacions || '' })), email);
  if (nCar) c2DesaCarrecsValida_(ss, D, email);
  if (fetes.length) c2D2Escriu_(ss, M, email);
  fases[C2_F_.rep] = 'tancada'; c2DesaFases_(ss, fases); historial_(email, 'c2_fase_tanca', 'c2', String(C2_F_.rep), fetes.length ? 'validades: ' + fetes.join(', ') : '');
  return { ok: true, fases: fases, validades: fetes };
}
// PAS 144 · Estat de cada desiderata per tancar la fase 6: validada (no cal fer res), a_punt (es valida sola), avisos (cal
// marcar-la), incompleta (bloqueja). Cada una porta els canvis de càrrecs que faria «Valida».
function c2Estat6_(D, M, prof) {
  const E2 = {}, E1 = {}, A = {}; D.ec2.forEach((x) => { E2[x.id] = x; }); D.ec1.forEach((x) => { E1[x.id] = x; }); D.agrupaments.forEach((x) => { A[x.id] = x; });
  const buit = (y) => { const e2 = E2[y.ec2], e = e2 && E1[e2.ec1]; return !e || (A[e.agr] || {}).tipus === C2_BUIT_; };
  const esps = []; D.ec3.forEach((y) => { const e = y.especialitat || C2_SENSE_ESP_; if (esps.indexOf(e) < 0) esps.push(e); });
  esps.sort((a, b) => a.localeCompare(b, 'ca'));
  // hores totals de cada docent amb els esborranys de totes les desiderates (les que no en tenen, amb les EC4)
  const totes = []; esps.forEach((e) => { const X = M[e]; if (X && X.assignacions.length) totes.push.apply(totes, X.assignacions); else { const K = {}; D.ec3.forEach((y) => { if ((y.especialitat || C2_SENSE_ESP_) === e) K[c2ClauEc3_(y)] = 1; }); D.ec4.forEach((x) => { if (K[x.ec3]) totes.push(x); }); } });
  const H = c2HoresDocents_(D, totes, ''), tot = (id) => COLS_LECTIVES_C2_.reduce((s, k) => s + ((H[id] || {})[k] || 0), 0);
  const O = {}; (D.oferides || []).forEach((o) => { O[o.prof] = o; });
  const Dc = JSON.parse(JSON.stringify({ carrecs: D.carrecs, oferides: D.oferides }));   // per a la previsió dels càrrecs (no toca D)
  return esps.map((e) => {
    const X = M[e] || c2D2Buit_(e), K = {}, ys = D.ec3.filter((y) => (y.especialitat || C2_SENSE_ESP_) === e);
    ys.forEach((y) => { K[c2ClauEc3_(y)] = 1; });
    const ara = {}; D.ec4.forEach((x) => { if (K[x.ec3]) ara[x.ec3] = x.prof; });
    const esb = {}; X.assignacions.forEach((a) => { if (K[a.ec3]) esb[a.ec3] = a.prof; });
    const font = X.assignacions.length ? esb : ara;
    const falten = ys.filter((y) => !buit(y) && !font[c2ClauEc3_(y)]).length;
    const igual = !X.assignacions.length || (Object.keys(esb).length === Object.keys(ara).length && Object.keys(esb).every((k) => ara[k] === esb[k]));
    const o = { especialitat: e, falten: falten, avisos: [], errors: [], canvis: [] };
    if (igual && !falten) { o.tipus = 'validada'; return o; }
    o.errors = c2ValidaEc4_(Object.keys(font).map((k) => ({ ec3: k, prof: font[k] })), D, prof, []);
    if (falten) o.errors.unshift(falten === 1 ? 'Falta el docent d\'1 EC3.' : 'Falta el docent de ' + falten + ' EC3.');
    if (o.errors.length) { o.tipus = 'incompleta'; return o; }
    if (!X.estat.tancada3) o.avisos.push('El cap encara no l\'ha tancada.');
    prof.forEach((p) => { if (p.especialitat !== e || !O[p.id]) return; const d = Math.round((O[p.id].hores - tot(p.id)) * 100) / 100;
      if (d > 0) o.avisos.push(p.nom + ': +' + d + ' h (li falten)'); else if (d < 0) o.avisos.push(p.nom + ': −' + (-d) + ' h (en té de més)'); });
    o.canvis = c2CarrecsD2_(Dc, e, prof);
    o.tipus = o.avisos.length ? 'avisos' : 'a_punt';
    return o;
  });
}
// PAS 143: desa els càrrecs (Càrrecs i Ocupació) després de validar, si n'ha canviat cap
function c2DesaCarrecsValida_(ss, D, email) {
  c2Escriu_(ss, C2_CAR_, CAP_C2_CAR_, D.carrecs.map(c2CarFila_), email);
}
// PAS 142 · Fase 5 Hores lectives: per tancar-la, cada docent de les especialitats amb EC3 ha de tenir les hores oferides
function c2ValidaOfe_(of, D, prof, err, complet) {
  const O = {}; of.forEach((x) => { O[x.prof] = x; });
  if (complet) { const esps = {}; D.ec3.forEach((y) => { esps[y.especialitat || C2_SENSE_ESP_] = 1; });
    prof.forEach((p) => { if (esps[p.especialitat] && !O[p.id]) err.push(p.nom + ' (' + p.especialitat + '): falten les hores lectives que ofereix.'); }); }
  return err;
}
function c2Pcc4_(ss) { let o = null; try { o = JSON.parse(String(c2Conf_(ss)[C2_PCC4_] || 'null')); } catch (e) { o = null; } const r = c2Pcc4Net_(o || {}); r.itineraris = C2_ITINERARIS_4T_; return r; }
// PAS 134 · Fase 3 (EC2 = EC1 + codocència): les EC1 amb codocència han d'existir (una sola vegada)
function c2ValidaCodo_(codo, D, err) {
  const E = {}; D.ec1.forEach((x) => { E[x.id] = x; }); const vist = {};
  codo.forEach((id) => { if (!E[id]) err.push('Codocència d\'una EC1 que no existeix (' + id + ').'); if (vist[id]) err.push('Codocència repetida (' + id + ').'); vist[id] = 1; });
  return err;
}
// Comprovació de la fase 1: en desar, només l'estructura; en tancar la fase (complet), també hores, tipus i especialitat
function c2ValidaMat_(mat, err, complet) {
  const claus = {};
  mat.forEach((x) => { const nom = (x.materia || '(sense nom)') + ' · ' + (x.nivell || '?');
    if (C2_NIVELLS_.indexOf(x.nivell) < 0) err.push(nom + ': nivell desconegut.');
    if (!x.materia) err.push('Una matèria de ' + (x.nivell || '?') + ' no té nom.');
    if ((x.tipus || complet) && c2TipusNivell_(x.nivell).indexOf(x.tipus) < 0) err.push(nom + ': el tipus ha de ser ' + c2TipusNivell_(x.nivell).join(', ') + '.');
    if (complet && !(x.hores_a > 0) && !(x.hores_b > 0)) err.push(nom + ': calen hores A o B.');
    if (complet && !x.especialitat_propia) err.push(nom + ': falta l\'especialitat pròpia.');
    if (x.especialitat_propia && x.especialitat_propia !== C2_SENSE_ESP_ && ESPECIALITATS.indexOf(x.especialitat_propia) < 0) err.push(nom + ': especialitat desconeguda (' + x.especialitat_propia + ').');
    if (x.clau) { const k = x.nivell + '|' + x.clau; if (claus[k]) err.push(nom + ': la clau de Clickedu ' + x.clau + ' ja és de ' + claus[k] + '.'); claus[k] = x.materia; } });
  const dup = {}; mat.forEach((x) => { const k = x.nivell + '|' + normSg_(x.materia); if (dup[k]) err.push(x.materia + ' · ' + x.nivell + ': repetida.'); dup[k] = 1; });
  return err;
}
function c2ValidaAgr_(agr, err) {
  const gc = {}, noms = {}, claus = {}, itin = {};
  agr.forEach((x) => { if (x.tipus === 'grup_classe') (gc[x.nivell] = gc[x.nivell] || []).push(x.nom); if (x.tipus === 'itinerari') itin[x.id] = x; });
  NIVELLS_ESO.concat(NIVELLS_BAT).forEach((n) => { if (!(gc[n] || []).length) err.push(n + ': cap grup-classe.'); });
  const buits = {};
  agr.forEach((x) => { const nom = (x.tipus === 'grup_classe' ? x.nivell + ' ' + x.nom : x.nom) || '(sense nom)', multi = x.nivell === 'ESO-BAT';
    if (NIVELLS_ESO.concat(NIVELLS_BAT).indexOf(x.nivell) < 0 && !multi) err.push(nom + ': nivell desconegut.');
    if (multi && x.tipus === 'grup_classe') err.push('ESO-BAT no té grups-classe (només subgrups o el Buit).');
    if (x.tipus === C2_BUIT_) { if (buits[x.nivell]) err.push(x.nivell + ': només hi pot haver un «Buit».'); buits[x.nivell] = 1; return; }   // PAS 132: el Buit no té grups
    if (x.tipus !== 'grup_classe' && c2TipusAgr_(x.nivell).indexOf(x.tipus) < 0) err.push(nom + ' (' + x.nivell + '): el tipus ha de ser ' + c2TipusAgr_(x.nivell).join(', ') + ' (ara: ' + (x.tipus || '—') + ').');   // PAS 138: per etapa
    if (x.tipus === 'grup_classe' && !/^[A-Z0-9]{1,4}$/.test(x.nom)) err.push(x.nivell + ': el grup-classe «' + x.nom + '» ha de ser una lletra o un codi curt (A, B, C…).');
    if (x.tipus !== 'grup_classe') {
      if (!x.nom) err.push('Un subgrup de ' + x.nivell + ' no té nom.');
      const L = gc[x.nivell] || []; if (!x.grups.length && !multi) err.push(nom + ': cal almenys un grup-classe.');   // PAS 132: ESO-BAT, sense grups-classe
      // PAS 190 · GRUP MIXT: un subgrup ESO-BAT pot dir de quins grups-classe (de qualsevol nivell) surt l'alumnat: «1r ESO A», «2n ESO C»
      if (multi) x.grups.forEach((g) => { const q = c2PartGcMixt_(g); if (!q || (gc[q.niv] || []).indexOf(q.ll) < 0) err.push(nom + ': el grup-classe ' + g + ' no existeix.'); });
      else x.grups.forEach((g) => { if (L.indexOf(g) < 0) err.push(nom + ': el grup-classe ' + g + ' no és de ' + x.nivell + '.'); });
      if (x.tipus === 'itinerari' && x.grups.length !== 1) err.push(nom + ': un itinerari és d\'un sol grup-classe.');
      x.itineraris.forEach((i) => { if (!itin[i] || itin[i].nivell !== x.nivell) err.push(nom + ': itinerari desconegut (' + i + ').'); }); }
    const kn = x.nivell + '|' + normSg_(x.tipus === 'grup_classe' ? 'GC ' + x.nom : x.nom); if (noms[kn]) err.push(nom + ': repetit.'); noms[kn] = 1;
    if (x.clau) { if (claus[x.clau]) err.push('Clau de Clickedu ' + x.clau + ' repetida (' + claus[x.clau] + ' i ' + nom + ').'); claus[x.clau] = nom; } });
  const perGc = {}; agr.filter((x) => x.tipus === 'itinerari').forEach((x) => { const k = x.nivell + ' ' + x.grups[0]; perGc[k] = (perGc[k] || 0) + 1; });
  Object.keys(perGc).forEach((k) => { if (perGc[k] < 2) err.push(k + ': calen almenys dos itineraris.'); });
  return err;
}
// PAS 140 · Mòduls ocults: llista (amb què es mostra) i canvi. Només el desenvolupador.
function modulsOcults_(ctx, req) {
  if (!ctx.dev) return { ok: false, error: 'sense_permis' };
  // PAS 169d: tots els mòduls reals (pestanya moduls, menys Administració del sistema) i els mòduls en desenvolupament
  const reals = llegeix_(FULL.mod).filter((m) => m.id_modul && m.id_modul !== 'sistema' && IDS_OCULTS_.indexOf(m.id_modul) < 0)
    .map((m) => ({ id: m.id_modul, nom: m.nom || m.id_modul, tipus: 'real', grup: String(m.grup || '').trim() || 'Altres', ordre: Number(m.ordre) || 50, actiu: norm_(m.actiu) !== 'no' }))
    .sort((a, b) => a.grup.localeCompare(b.grup, 'ca') || a.ordre - b.ordre);
  const dev = MODULS_OCULTS_.map((m) => ({ id: m[0], nom: m[1], tipus: 'desenvolupament' }));
  if (req.visibles !== undefined) {
    const v = (Array.isArray(req.visibles) ? req.visibles : []).map(String);
    const devVis = dev.filter((m) => v.indexOf(m.id) >= 0).map((m) => m.id), amag = reals.filter((m) => v.indexOf(m.id) < 0).map((m) => m.id);
    posaConfig_('moduls_visibles', devVis.join(','));   // ara només els mòduls en desenvolupament que es mostren
    posaConfig_('moduls_amagats', amag.join(','));
    invalidaCtx_(); CTX_CFG_ = null;
    historial_(ctx.email, 'moduls_ocults', 'config', 'moduls_amagats', 'amagats: ' + (amag.join(', ') || '(cap)') + ' · en desenvolupament visibles: ' + (devVis.join(', ') || '(cap)'));
  }
  return { ok: true, moduls: dev.map((m) => Object.assign(m, { visible: visibleMod_(m.id) })).concat(reals.map((m) => Object.assign(m, { visible: !amagat_(m.id) }))) };
}
function MODULS_INICIALS_NOM_(id) { try { const f = llegeix_(FULL.mod).filter((m) => m.id_modul === id)[0]; return f ? f.nom : ''; } catch (e) { return ''; } }
// PAS 140 · DESIDERATA 2 per als caps de departament/àmbit (i la direcció): dades de les especialitats de cadascú i les
// accions del cap (d2_desa, d2_fase). Les eines de la direcció (visible, obert, bloquejat, força, aplica, hores B) són a
// Currículum 2 › fase 5 (c2_).
function d2EspsCtx_(ctx, D) {
  const ambEc3 = {}; D.ec3.forEach((x) => { ambEc3[x.especialitat || C2_SENSE_ESP_] = 1; });
  const totes = Object.keys(ambEc3).sort((a, b) => a.localeCompare(b, 'ca'));
  if (ctx.dev || ctx.nivell('desiderata2') === 'admin') return totes;
  const id = ctx.persona ? String(ctx.persona.id || '') : '', s = {};
  try { departaments_().filter((d) => d.cap && d.cap === id).forEach((d) => d.especialitats.forEach((e) => { s[e] = 1; })); } catch (e) { /* res */ }
  if (!Object.keys(s).length) { const e = especialitatDe_(ctx); if (e) s[e] = 1; }
  return totes.filter((e) => s[e]);
}
function d2Cap_(ctx, req) {
  const niv = ctx.nivell('desiderata2'); if (!niv) return { ok: false, error: 'sense_permis' };
  const ss = ssModuls2_(); if (!ss) return { ok: false, error: 'c2_sense_base' };
  const D = c2Llegeix_(ss), esps = d2EspsCtx_(ctx, D), admin = ctx.dev || niv === 'admin';
  if (req.action !== 'd2_dades') {
    if (esps.indexOf(String(req.especialitat || '')) < 0) return { ok: false, error: 'sense_permis' };
    if (niv === 'consulta') return { ok: false, error: 'sense_permis' };
    const r = c2_(Object.assign({}, ctx, { dev: true }), Object.assign({}, req, { _cap: true }));   // mateixes comprovacions (visible, obert, bloquejat, ordre)
    return r.ok ? d2Cap_(ctx, { action: 'd2_dades' }) : r;
  }
  const M = c2D2Llegeix_(ss, D), d2 = {};
  // de les altres especialitats, només l'esborrany (per a les hores «d'altres especialitats»), sense observacions
  Object.keys(M).forEach((e) => { d2[e] = esps.indexOf(e) >= 0 ? M[e] : { especialitat: e, estat: M[e].estat, assignacions: M[e].assignacions, observacions: '', aplicada: '' }; });
  const P = {}; c2Professorat_().forEach((p) => { P[p.id] = p.nom; });
  // PAS 145: per a les hores «d'altres especialitats», les EC4 de les especialitats sense esborrany (el client no les fa servir
  // per a l'especialitat que s'està repartint)
  const ambE = {}; Object.keys(M).forEach((e) => { if (M[e].assignacions.length) ambE[e] = 1; });
  const espK = {}; D.ec3.forEach((y) => { espK[c2ClauEc3_(y)] = y.especialitat || C2_SENSE_ESP_; });
  const ec4A = D.ec4.filter((x) => { const e = espK[x.ec3]; return e && !ambE[e]; }).map((x) => ({ ec3: x.ec3, prof: x.prof, observacions: '' }));
  return { ok: true, fases: c2Fases_(ss), materies: D.materies, agrupaments: D.agrupaments, carrecs: D.carrecs, tutors_grup: D.tutors_grup, ec1: D.ec1, codo: D.codo, codo_h: D.codo_h, ec2: D.ec2, ec3: D.ec3, ec4: ec4A, oferides: D.oferides,
    d2: d2, d2_compacta: c2D2Comp_(ss), d2_esps: esps, d2_admin: admin, professorat: c2Professorat_(),
    professorat_hores: (function () { try { return professoratHores_().map((p) => ({ id: String(p.id), nom: p.nom, especialitat: p.especialitat, carrec: p.carrec, jornada: p.jornada, hores_lectives: p.hores_lectives })); } catch (e) { return []; } })(),
    departaments_esp: (function () { try { return departaments_().map((d) => ({ nom: d.nom, especialitats: d.especialitats, cap: P[d.cap] || '' })); } catch (e) { return []; } })(),
    nivells: C2_NIVELLS_, tipus: C2_TIPUS_, tipus_agr: C2_TIPUS_AGR_, especialitats: ESPECIALITATS, sense_especialitat: C2_SENSE_ESP_, balanc_posicions: {}, origen: ss.getId() === SpreadsheetApp.getActive().getId() ? 'real' : 'copia' };
}
// PAS 154 · Planificador 2: estat del Taulell per nivell ({nivell: {n, pos, rel, itin, vinc, seq}}), a config › h2_s0
// PAS 196 · Taulell de regles del Planificador 2: cada regla (id del catàleg) en una columna permesa o al repositori (null),
// amb els valors dins del rang (límit, marge 0–100 %, mitjana o buit, pes 1–10). Com horaris/taulell.py del Generador.
const TAU_CAT_ = { forats: { cols: ['obligatoria', 'flexible', 'tova'], lim: [0, 5, 0.5, 2.5] }, permanencia: { cols: ['obligatoria', 'flexible', 'tova'], lim: [20, 35, 0.5, 25.5] },
  classe_cada_dia: { cols: ['obligatoria', 'flexible'] }, mitja_hora_descans: { cols: ['obligatoria', 'flexible'] }, mates_pati: { cols: ['obligatoria', 'flexible'] },
  ultima_hora: { cols: ['obligatoria', 'flexible'], nova: 'obligatoria' }, max_diaria: { cols: ['tova'], lim: [1, 12, 1, 6] }, pati: { cols: ['tova'] }, no_preferent: { cols: ['tova'] }, aula: { cols: ['flexible', 'tova'] } };
function c2TauNet_(t) {
  const n = (x, a, b, pas, d) => { const v = Math.round(Number(x) / pas) * pas; return x === '' || x == null || isNaN(v) ? d : Math.min(b, Math.max(a, v)); };
  const vistes = {}, regles = [];
  ((t && t.regles) || []).forEach((r) => {
    const c = TAU_CAT_[String((r && r.id) || '')]; if (!c || vistes[r.id]) return; vistes[r.id] = 1;
    const x = { id: r.id, col: c.cols.indexOf(r.col) >= 0 ? r.col : null, limit: c.lim ? n(r.limit, c.lim[0], c.lim[1], c.lim[2], c.lim[3]) : null, marge: n(r.marge, 0, 100, 1, 20),
      mitjana: c.lim && r.mitjana !== '' && r.mitjana != null ? n(r.mitjana, c.lim[0], c.lim[1], c.lim[2], '') : '', pes: n(r.pes, 1, 10, 1, 3) };
    if (r.id === 'classe_cada_dia') x.qui = r.qui === 'sencera' ? 'sencera' : 'tots';
    if (r.id === 'mates_pati') x.ultima = !!r.ultima;
    regles.push(x);
  });
  Object.keys(TAU_CAT_).forEach((id) => { if (!vistes[id]) regles.push({ id: id, col: TAU_CAT_[id].nova || null, limit: TAU_CAT_[id].lim ? TAU_CAT_[id].lim[3] : null, marge: 20, mitjana: '', pes: 3 }); });
  return { versio: 1, regles: regles };
}
function c2H2Conf_(ss, k) { try { const v = String(c2Conf_(ss)[k] || ''); return v ? JSON.parse(v) : null; } catch (e) { return null; } }   // PAS 155
function c2H2_(ss) { try { const o = JSON.parse(String(c2Conf_(ss).h2_s0 || '{}')); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
function c2_(ctx, req) {
  if (!ctx.dev) return { ok: false, error: 'sense_permis' };
  const ss = ssModuls2_(); if (!ss) return { ok: false, error: 'c2_sense_base' };
  const fases = c2Fases_(ss), email = ctx.email;
  if (req.action === 'c2_dades') {
    const D = c2Llegeix_(ss), cur = ss.getSheetByName(FULL.cur);
    return { ok: true, fases: fases, materies: D.materies, agrupaments: D.agrupaments, carrecs: D.carrecs, tutors_grup: D.tutors_grup, ec1: D.ec1, codo: D.codo, codo_h: D.codo_h, ec2: D.ec2, ec3: D.ec3, ec4: D.ec4, grups7: D.grups7, oferides: D.oferides, pcc4: c2Pcc4_(ss), balanc_posicions: c2Bal_(ss), h2: c2H2_(ss), h2_marc: c2H2Conf_(ss, 'h2_marc'), h2_aules: c2H2Conf_(ss, 'h2_aules'), h2_prof: c2H2Conf_(ss, 'h2_prof'), h2_guardies: c2H2Conf_(ss, 'h2_guardies'), h2_mat: c2H2Conf_(ss, 'h2_mat'), h2_dist: c2H2Conf_(ss, 'h2_dist'), h2_regles: c2H2Conf_(ss, 'h2_regles'), h2_reunions: c2H2Conf_(ss, 'h2_reunions'), aules: (function () { try { return aulesHoraris_().aules.map((a) => ({ id: String(a.id), nom: String(a.nom || a.id), tipus: a.tipus || '' })); } catch (e) { return []; } })(),   /* PAS 154 */ d2: c2D2Llegeix_(ss, D), d2_compacta: c2D2Comp_(ss), departaments_esp: (function () { try { const P = {}; c2Professorat_().forEach((p) => { P[p.id] = p.nom; }); return departaments_().map((d) => ({ nom: d.nom, especialitats: d.especialitats, cap: P[d.cap] || '' })); } catch (e) { return []; } })(), professorat: c2Professorat_(),
      professorat_hores: (function () { try { return professoratHores_().map((p) => ({ id: String(p.id), nom: p.nom, especialitat: p.especialitat, carrec: p.carrec, jornada: p.jornada, hores_lectives: p.hores_lectives })); } catch (e) { return []; } })(),   /* PAS 136: caixa d'eines de la fase 4 i fase 5 */ tipus_carrec: C2_TIPUS_CARREC_,
      departaments: (function () { try { return departaments_().map((d) => d.nom); } catch (e) { return []; } })(), ambits_coord: C2_AMBITS_COORD_, organigrama: organigramaEstat_(), cataleg_carrecs: carrecsLlista_(c2Conf_(ss)), nivells: C2_NIVELLS_, tipus: C2_TIPUS_, tipus_subgrup: TIPUS_SUBGRUP, tipus_agr: C2_TIPUS_AGR_, especialitats: ESPECIALITATS, sense_especialitat: C2_SENSE_ESP_,
      importable: !D.materies.length && !D.agrupaments.length && !!cur && cur.getLastRow() > 1, origen: ss.getId() === SpreadsheetApp.getActive().getId() ? 'real' : 'copia' };
  }
  if (req.action === 'c2_fase') {
    const n = Number(req.fase); if (C2_FASES_.indexOf(n) < 0) return { ok: false, error: 'peticio_invalida' };
    if (req.obre) {
      // PAS 136: reobrir la fase n reobre automàticament totes les posteriors (abans calia reobrir-les d'una en una, de la darrera cap enrere)
      const reobertes = C2_FASES_.filter((k) => k > n && fases[k] === 'tancada');
      fases[n] = 'oberta'; reobertes.forEach((k) => { fases[k] = 'oberta'; }); c2DesaFases_(ss, fases);
      historial_(email, 'c2_fase_obre', 'c2', String(n), reobertes.length ? 'també ' + reobertes.join(', ') : ''); return { ok: true, fases: fases, afectades: [], reobertes: reobertes }; }
    // PAS 156: tancar la fase n tanca abans, en ordre, les anteriors que són obertes (si totes compleixen les condicions). Així un
    // retoc d'una fase (reobrir-la i tornar a tancar la darrera) es fa d'un sol cop. La 6 (Valida i tanca) no es tanca sola.
    const pendents = C2_FASES_.filter((k) => k <= n && fases[k] !== 'tancada');
    if (!pendents.length) return { ok: true, fases: fases, tancades: [] };
    if (pendents.indexOf(C2_F_.rep) >= 0 && n !== C2_F_.rep) return { ok: false, error: 'c2_comprovacio', detalls: ['Primer cal tancar la fase ' + C2_F_.rep + ' amb «Valida i tanca» (valida les desiderates).'], n: 1 };
    if (n === C2_F_.rep && (pendents.length === 1 || req.previsio)) return c2Tanca6_(ss, fases, req, email);   // PAS 188: ara la fase 7   // PAS 144: «Valida i tanca» (la previsió no tanca res)
    const D = c2Llegeix_(ss), tancades = [];
    const tancaUna = (n) => {
      // PAS 128b: la fase 1 només són les matèries; els agrupaments (grups-classe i subgrups) es comproven en tancar la 2
      // PAS 188: 2 només els agrupaments (configuració); 3 les EC1 (matèria-agrupament)
      const F = C2_F_, err = n === F.mat ? c2ValidaMat_(D.materies, [], true) : n === F.agr ? c2ValidaAgr_(D.agrupaments, []) : n === F.ec1 ? c2ValidaEc1_(D.ec1, D, [], true) : n === F.codo ? c2ValidaCodo_(D.codo, D, []) : n === F.esp ? c2ValidaEc3_(D.ec3, D, [], true) : n === F.ofe ? c2ValidaOfe_(D.oferides, D, c2Professorat_(), [], true) : n === F.rep ? c2ValidaEc4_(D.ec4, D, c2Professorat_(), [], true) : n === F.g7 ? c2ValidaG7Tanca_(D, []) : [];   // PAS 145: 7 Grups concrets   // PAS 142: 5 Hores lectives, 6 Tauler de repartiment   // PAS 136   // PAS 134
      if (n === 1 && !D.materies.length) err.push('Cap matèria.');
      if (err.length) return err;
      if (n === C2_F_.codo) c2Escriu_(ss, C2_CODO_, CAP_C2_CODO_, D.codo.map((id) => ({ id_ec1: id, docents: 2, hores: D.codo_h[id] || '' })), email);   // PAS 134: les codocències queden desades
      if (n === C2_F_.esp) c2Escriu_(ss, C2_EC3_, CAP_C2_EC3_, D.ec3.map((x) => ({ id_ec2: x.ec2, sub: x.sub, hores: x.hores, especialitat: x.especialitat, separat: x.separat ? 'sí' : '', observacions: x.observacions })), email);   // PAS 134: les EC3 queden desades
      if (n === C2_F_.rep) c2Escriu_(ss, C2_EC4_, CAP_C2_EC4_, D.ec4.map((x) => ({ id_ec3: x.ec3, id_professor: x.prof, observacions: x.observacions })), email);   // PAS 136: les EC4 queden desades
      return [];
    };
    for (const k of pendents) {
      if (k === C2_F_.rep) { const r6 = c2Tanca6_(ss, fases, req, email); if (!r6.ok) return Object.assign(r6, { tancades: tancades, fases: fases }); tancades.push(k); continue; }
      const err = tancaUna(k);
      if (err.length) { if (tancades.length) c2DesaFases_(ss, fases); return { ok: false, error: 'c2_comprovacio', detalls: ['No s’ha pogut tancar la fase ' + k + (tancades.length ? ' (ja s’han tancat: ' + tancades.join(', ') + ')' : '') + ':'].concat(err.slice(0, 60)), n: err.length, fases: fases, tancades: tancades }; }
      fases[k] = 'tancada'; tancades.push(k); historial_(email, 'c2_fase_tanca', 'c2', String(k), k === n ? '' : 'en tancar la ' + n);
    }
    c2DesaFases_(ss, fases);
    return { ok: true, fases: fases, tancades: tancades };
  }
  // PAS 123: la fase 1 es desa amb la fase 1 oberta; la 2 (PAS 126b), amb la 1 tancada i la 2 oberta. PAS 126: els càrrecs
  // (mòdul Càrrecs i Ocupació) no són cap fase
  if (req.action !== 'c2_carrecs_desa' && req.action !== 'c2_pcc4_desa' && req.action !== 'c2_balanc_desa' && req.action !== 'h2_desa' && !/^d2_/.test(req.action)) {   // PAS 154: el Planificador 2 té el seu propi estat   // PAS 138: la Desiderata 2 té el seu propi estat   // PAS 137: la posició de les caixes, en qualsevol fase
  const fa = C2_F_[{ c2_agrupaments_desa: 'agr', c2_ec1_desa: 'ec1', c2_codo_desa: 'codo', c2_ec3_desa: 'esp', c2_oferides_desa: 'ofe', c2_ec4_desa: 'rep', c2_grups_desa: 'g7' }[req.action] || 'mat'];   // PAS 188: per nom (8 fases)   // PAS 145: 7 Grups concrets   // PAS 142: 5 Hores lectives, 6 Tauler   // PAS 128b: els agrupaments, a la fase 2 · PAS 134: 3 codocències, 4 especialitats
    if (fases[fa] === 'tancada') return { ok: false, error: 'c2_fase_tancada' };
    if (fa > 1 && fases[fa - 1] !== 'tancada') return { ok: false, error: 'c2_fase_anterior_oberta' }; }
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (req.action === 'c2_importa') {
      const D = c2Llegeix_(ss); if (D.materies.length || D.agrupaments.length) return { ok: false, error: 'c2_ja_importat' };
      const cfg = c2Conf_(ss), cur = ss.getSheetByName(FULL.cur), vells = cur ? llegeixFullSenseMemo_(cur) : [];
      const mat = vells.filter((x) => String(x.id_materia || '').trim() && String(x.materia || '').trim()).map((x, i) => ({ id: 'M' + (i + 1), nivell: String(x.nivell || ''), materia: String(x.materia).trim(),
        tipus: /^optativa\b/i.test(String(x.materia).trim()) ? 'optativa' : 'comuna', hores_a: c2Num_(x.hores_a), hores_b: c2Num_(x.hores_b), especialitat_propia: ESPECIALITATS.indexOf(String(x.especialitat || '')) >= 0 ? String(x.especialitat) : /^tutoria\b/i.test(String(x.materia).trim()) ? C2_SENSE_ESP_ : '',
        clau_clickedu: String(x.clau_clickedu || x.clau || '').trim(), origen: String(x.id_materia), observacions: String(x.observacions || '') }));
      // Agrupaments: grups-classe (config › curriculum_grups_classe, o els de sempre) amb la clau de Clickedu (horaris_subgrups › classes) i el catàleg de subgrups
      const GN = grupsNivell_(cfg); let hs = {}; try { hs = JSON.parse(String(cfg.horaris_subgrups || '{}')) || {}; } catch (e) { hs = {}; }
      const classes = hs.classes || {}, agr = [];
      Object.keys(GN).forEach((niv) => GN[niv].forEach((g) => { const c = classes[g] || {}; agr.push({ id: 'G' + (agr.length + 1), nivell: niv, tipus: 'grup_classe', nom: g.slice(niv.length).trim(), clau_clickedu: String(c.clau || ''), grups_classe: '', itineraris: '' }); }));
      const sgSh = ss.getSheetByName(FULL.subg), sgs = sgSh ? llegeixFullSenseMemo_(sgSh).filter((x) => String(x.id_subgrup || '').trim()) : [];
      sgs.forEach((x) => agr.push({ id: String(x.id_subgrup), nivell: String(x.nivell || ''), tipus: TIPUS_SUBGRUP.indexOf(String(x.tipus)) >= 0 ? String(x.tipus) : 'altres', nom: String(x.nom || ''),
        clau_clickedu: String(x.clau_clickedu || ''), grups_classe: separa_(x.grups_classe).join('|'), itineraris: separa_(x.itineraris).join('|') }));
      c2Escriu_(ss, C2_MAT_, CAP_C2_MAT_, mat, email); c2Escriu_(ss, C2_AGR_, CAP_C2_AGR_, agr, email);
      historial_(email, 'c2_importa', 'c2', '', mat.length + ' matèries, ' + agr.length + ' agrupaments');
      return Object.assign(c2_(ctx, { action: 'c2_dades' }), { importades: { materies: mat.length, agrupaments: agr.length } });
    }
    if (req.action === 'c2_materies_desa') {
      const nou = codiSeg_(req.materies || [], 'M'), mapa = {};
      const ll = (req.materies || []).slice(0, 2000).map((x) => { const id = nou(x); mapa[String(x.id || '')] = id; return { id: id, nivell: String(x.nivell || ''), materia: String(x.materia || '').trim().slice(0, 80),
        tipus: String(x.tipus || ''), hores_a: c2Num_(x.hores_a), hores_b: c2Num_(x.hores_b), especialitat_propia: String(x.especialitat_propia || ''), clau: String(x.clau || '').trim().slice(0, 20),
        origen: String(x.origen || '').slice(0, 20), observacions: String(x.observacions || '').slice(0, 300) }; });
      const err = c2ValidaMat_(ll, []); if (err.length) return { ok: false, error: 'c2_comprovacio', detalls: err.slice(0, 60), n: err.length };
      c2Escriu_(ss, C2_MAT_, CAP_C2_MAT_, ll.map((x) => Object.assign({}, x, { clau_clickedu: x.clau })), email); historial_(email, 'c2_materies_desa', 'c2', '', ll.length + ' matèries');
      return Object.assign(c2_(ctx, { action: 'c2_dades' }), { ids: mapa });   /* PAS 203: les hores de les EC1 ja surten de la fase 1 */
    }
    if (req.action === 'c2_agrupaments_desa') {
      const nouG = codiSeg_((req.agrupaments || []).filter((x) => x.tipus === 'grup_classe'), 'G'), nouS = codiSeg_((req.agrupaments || []).filter((x) => x.tipus !== 'grup_classe'), 'S'), mapa = {};
      const ll = (req.agrupaments || []).slice(0, 1000).map((x) => { const gc = x.tipus === 'grup_classe', id = gc ? nouG(x) : nouS(x); mapa[String(x.id || '')] = id;
        return { id: id, nivell: String(x.nivell || ''), tipus: String(x.tipus || ''), nom: gc ? String(x.nom || '').trim().toUpperCase().slice(0, 4) : x.tipus === C2_BUIT_ ? 'Buit' : String(x.nom || '').trim().slice(0, 40), clau: x.tipus === C2_BUIT_ ? '' : String(x.clau || '').trim().slice(0, 20),
          grups: gc ? [] : (Array.isArray(x.grups) ? x.grups : []).map((g) => String(x.nivell) === NIVELL_MULTI ? c2GcMixt_(g) : String(g).toUpperCase()).filter((g, i, a) => g && a.indexOf(g) === i), /* PAS 190: ESO-BAT, «1r ESO A» */ itineraris: gc ? [] : (Array.isArray(x.itineraris) ? x.itineraris : []).map(String) }; });
      ll.forEach((x) => { x.itineraris = x.itineraris.map((i) => mapa[i] || i); });
      const err = c2ValidaAgr_(ll, []); if (err.length) return { ok: false, error: 'c2_comprovacio', detalls: err.slice(0, 60), n: err.length };
      c2Escriu_(ss, C2_AGR_, CAP_C2_AGR_, ll.map((x) => ({ id: x.id, nivell: x.nivell, tipus: x.tipus, nom: x.nom, clau_clickedu: x.clau, grups_classe: x.grups.join('|'), itineraris: x.itineraris.join('|') })), email);
      historial_(email, 'c2_agrupaments_desa', 'c2', '', ll.length + ' agrupaments');
      return Object.assign(c2_(ctx, { action: 'c2_dades' }), { ids: mapa });
    }
    if (req.action === 'c2_ec1_desa') {   // PAS 127b · Agrupaments (EC1)
      const D = c2Llegeix_(ss), nou = codiSeg_(req.ec1 || [], 'E');
      const Mx = {}, Ax = {}; D.materies.forEach((m) => { Mx[m.id] = m; }); D.agrupaments.forEach((a) => { Ax[a.id] = a; });
      const ll = (Array.isArray(req.ec1) ? req.ec1 : []).slice(0, 5000).map((x) => { const part = x.part === 'B' ? 'B' : 'A';
        return { id: nou(x), ec0: String(x.ec0 || ''), agr: String(x.agr || ''), part: part, hores: c2HoresEc1_(Mx[String(x.ec0 || '')], Ax[String(x.agr || '')], part, D.agrupaments) || c2Num_(x.hores) }; });   /* PAS 203: hores de la fase 1 */
      const err = c2ValidaEc1_(ll, D, []); if (err.length) return { ok: false, error: 'c2_comprovacio', detalls: err.slice(0, 60), n: err.length };
      c2Escriu_(ss, C2_EC1_, CAP_C2_EC1_, ll.map((x) => ({ id: x.id, id_ec0: x.ec0, id_agr: x.agr, part: x.part, hores: x.hores })), email);
      historial_(email, 'c2_ec1_desa', 'c2', '', ll.length + ' EC1');
      return c2_(ctx, { action: 'c2_dades' });
    }
    if (req.action === 'c2_codo_desa') {   // PAS 134 · Fase 3 Codocències (EC2)
      const D = c2Llegeix_(ss), ll = (Array.isArray(req.codo) ? req.codo : []).slice(0, 5000).map(String), E1h = {}; D.ec1.forEach((x) => { E1h[x.id] = x.hores; });
      const CH = {}; Object.keys(req.codo_h || {}).forEach((id) => { const h = Math.round(Number(req.codo_h[id]) || 0); if (ll.indexOf(id) >= 0 && h >= 1 && h < (E1h[id] || 0)) CH[id] = h; });   /* PAS 205: codocència parcial */
      const err = c2ValidaCodo_(ll, D, []); if (err.length) return { ok: false, error: 'c2_comprovacio', detalls: err.slice(0, 60), n: err.length };
      c2Escriu_(ss, C2_CODO_, CAP_C2_CODO_, ll.map((id) => ({ id_ec1: id, docents: 2, hores: CH[id] || '' })), email);
      historial_(email, 'c2_codo_desa', 'c2', '', ll.length + ' codocències');
      return c2_(ctx, { action: 'c2_dades' });
    }
    if (req.action === 'c2_ec3_desa') {   // PAS 134 · Fase 4 Especialitats (EC3)
      const D = c2Llegeix_(ss), ids = {}; D.ec2.forEach((x) => { ids[x.id] = 1; });
      const ll = (Array.isArray(req.ec3) ? req.ec3 : []).slice(0, 8000).filter((x) => ids[String(x.ec2 || '')]).map((x) => ({ ec2: String(x.ec2), sub: /^S\d{1,2}$/.test(String(x.sub || '')) ? String(x.sub) : '',
        hores: c2Num_(x.hores), especialitat: String(x.especialitat || '').trim(), separat: !!x.separat, observacions: String(x.observacions || '').slice(0, 300) }));
      const err = c2ValidaEc3_(ll, D, []); if (err.length) return { ok: false, error: 'c2_comprovacio', detalls: err.slice(0, 60), n: err.length };
      c2Escriu_(ss, C2_EC3_, CAP_C2_EC3_, ll.map((x) => ({ id_ec2: x.ec2, sub: x.sub, hores: x.hores, especialitat: x.especialitat, separat: x.separat ? 'sí' : '', observacions: x.observacions })), email);
      historial_(email, 'c2_ec3_desa', 'c2', '', ll.length + ' EC3');
      return c2_(ctx, { action: 'c2_dades' });
    }
    if (req.action === 'c2_oferides_desa') {   // PAS 142 · Fase 5 Hores lectives (oferta de cada docent)
      const D = c2Llegeix_(ss), prof = c2Professorat_(), P = {}; prof.forEach((p) => { P[p.id] = p; });
      const vist = {}, err = [];
      const carIds = {}; D.carrecs.forEach((c) => { carIds[c.id] = 1; });   // PAS 143: el càrrec inicial ha de ser de Càrrecs i Ocupació
      const ll = (Array.isArray(req.oferides) ? req.oferides : []).slice(0, 1000).map((x) => ({ prof: String(x.prof || '').trim(), h: String(x.hores == null ? '' : x.hores).replace(',', '.').trim(), car: String(x.carrec || '').trim() }))
        .filter((x) => x.prof && x.h !== '' && !vist[x.prof] && (vist[x.prof] = 1));
      ll.forEach((x) => { const n = Number(x.h); if (isNaN(n) || n < 0 || n > 40) err.push((P[x.prof] ? P[x.prof].nom : x.prof) + ': les hores han de ser un número entre 0 i 40.');
        if (x.car && x.car !== 'cap' && !carIds[x.car]) err.push((P[x.prof] ? P[x.prof].nom : x.prof) + ': el càrrec no és a Càrrecs i Ocupació.');
        if (prof.length && !P[x.prof]) err.push('Un docent no és al professorat actiu (' + x.prof + ').'); });
      if (err.length) return { ok: false, error: 'c2_comprovacio', detalls: err.slice(0, 60), n: err.length };
      c2Escriu_(ss, C2_OFE_, CAP_C2_OFE_, ll.map((x) => ({ id_professor: x.prof, especialitat: P[x.prof] ? P[x.prof].especialitat : '', hores: c2Num0_(x.h), carrec: x.car })), email);
      historial_(email, 'c2_oferides_desa', 'c2', '', ll.length + ' docents');
      return c2_(ctx, { action: 'c2_dades' });
    }
    if (req.action === 'c2_ec4_desa') {   // PAS 136 · Fase 5 Professorat (EC4) · PAS 142: ara la fase 6 (Tauler de repartiment)
      const D = c2Llegeix_(ss), K3 = {}, vist = {}; D.ec3.forEach((x) => { K3[c2ClauEc3_(x)] = 1; });
      const ll = (Array.isArray(req.ec4) ? req.ec4 : []).slice(0, 8000).map((x) => ({ ec3: String(x.ec3 || ''), prof: String(x.prof || '').trim(), observacions: String(x.observacions || '').slice(0, 300) }))
        .filter((x) => K3[x.ec3] && x.prof && !vist[x.ec3] && (vist[x.ec3] = 1));
      const err = c2ValidaEc4_(ll, D, c2Professorat_(), []); if (err.length) return { ok: false, error: 'c2_comprovacio', detalls: err.slice(0, 60), n: err.length };
      c2Escriu_(ss, C2_EC4_, CAP_C2_EC4_, ll.map((x) => ({ id_ec3: x.ec3, id_professor: x.prof, observacions: x.observacions })), email);
      historial_(email, 'c2_ec4_desa', 'c2', '', ll.length + ' EC4');
      return c2_(ctx, { action: 'c2_dades' });
    }
    if (req.action === 'h2_desa') {   // PAS 154 · Planificador 2: l'estat del Taulell (S0) d'un nivell, en JSON (config › h2_s0)
      if (req.prof || req.guardies || req.mat || req.dist || req.regles || req.reunions) {   // PAS 166: regles ({toves, blocs_parallels}) i reunions ({reunions: […]})   // PAS 159: dist = distribucions per EC4 ({clau EC3: ['2+1', …]})   // PAS 158: professorat (graelles i guàrdies), demanda de guàrdies i matèries (graella i distribució)
        const k = req.prof ? 'prof' : req.guardies ? 'guardies' : req.mat ? 'mat' : req.dist ? 'dist' : req.regles ? 'regles' : 'reunions', v = req[k];
        if (k === 'reunions' && (!Array.isArray(v.reunions) || v.reunions.length > 40)) return { ok: false, error: 'peticio_invalida' };
        if (!v || typeof v !== 'object' || Array.isArray(v)) return { ok: false, error: 'peticio_invalida' };
        if (k === 'regles' && v.toves && v.toves.taulell) v.toves.taulell = c2TauNet_(v.toves.taulell);   /* PAS 196: el taulell de regles, net */
        const txt = JSON.stringify(v); if (txt.length > 45000) return { ok: false, error: 'c2_comprovacio', detalls: ['Massa dades per desar-les (' + txt.length + ' caràcters).'], n: 1 };
        c2PosaConf_(ss, 'h2_' + k, txt); historial_(email, 'h2_desa', 'h2', k, '');
        const o = { ok: true }; o['h2_' + k] = v; return o;
      }
      if (req.marc || req.aules) {   // PAS 155: el marc horari i les aules del Planificador 2 (una còpia pròpia, importada del Planificador)
        const k = req.marc ? 'marc' : 'aules', v = req.marc || req.aules;
        const okM = k === 'marc' && v && Array.isArray(v.dies) && Array.isArray(v.franges), okA = k === 'aules' && v && Array.isArray(v.aules) && Array.isArray(v.conjunts || []);
        if (!okM && !okA) return { ok: false, error: 'peticio_invalida' };
        const net = k === 'marc' ? { dies: v.dies, franges: v.franges, no_lectives: {}, reunions: [] } : { aules: v.aules, conjunts: v.conjunts || [] };
        const txt = JSON.stringify(net); if (txt.length > 45000) return { ok: false, error: 'c2_comprovacio', detalls: ['Massa dades per desar-les (' + txt.length + ' caràcters).'], n: 1 };
        c2PosaConf_(ss, 'h2_' + k, txt); historial_(email, 'h2_desa', 'h2', k, '');
        const o = { ok: true }; o['h2_' + k] = net; return o;
      }
      const niv = String(req.nivell || ''); if (C2_NIVELLS_.indexOf(niv) < 0) return { ok: false, error: 'peticio_invalida' };
      let e = req.estat; try { if (typeof e === 'string') e = JSON.parse(e); } catch (x) { e = null; }
      if (!e || typeof e !== 'object' || Array.isArray(e)) return { ok: false, error: 'peticio_invalida' };
      const tot = c2H2_(ss); tot[niv] = e; if (Array.isArray(req.inter)) tot._inter = req.inter;   // PAS 159: blocs simultanis entre nivells
      const txt = JSON.stringify(tot);
      if (txt.length > 45000) return { ok: false, error: 'c2_comprovacio', detalls: ['L’estat del Taulell és massa gran per desar-lo (' + txt.length + ' caràcters).'], n: 1 };
      c2PosaConf_(ss, 'h2_s0', txt); historial_(email, 'h2_desa', 'h2', niv, '');
      return { ok: true, h2: tot };
    }
    if (req.action === 'c2_grups_desa') {   // PAS 145 · Fase 8 Grups concrets (PAS 188): [{ec3, agr}] (només els que canvien l'agrupament de l'EC1)
      const D = c2Llegeix_(ss), err = [], ll = c2ValidaGrups7_(req.grups, D, err);
      if (err.length) return { ok: false, error: 'c2_comprovacio', detalls: err.slice(0, 60), n: err.length };
      c2Escriu_(ss, C2_GRUP7_, CAP_C2_GRUP7_, ll.map((x) => ({ id_ec3: x.ec3, id_agrupament: x.agr })), email);
      historial_(email, 'c2_grups_desa', 'c2', '', ll.length + ' canvis de grup');
      return c2_(ctx, { action: 'c2_dades' });
    }
    // ---------------------------------------------------------------------------------------- PAS 138 · DESIDERATA 2
    if (/^d2_/.test(req.action)) {
      const D = c2Llegeix_(ss), M = c2D2Llegeix_(ss, D), prof = c2Professorat_(), ids = {}; prof.forEach((p) => { ids[p.id] = 1; });
      const espsEc3 = {}; D.ec3.forEach((x) => { espsEc3[x.especialitat || C2_SENSE_ESP_] = 1; });
      const esps = Object.keys(espsEc3).sort((a, b) => a.localeCompare(b, 'ca'));
      const esp = String(req.especialitat || ''), de = (e) => M[e] || (M[e] = c2D2Buit_(e));
      const torna = () => req._cap ? { ok: true } : Object.assign(c2_(ctx, { action: 'c2_dades' }), { ok: true });   // PAS 140: el cap rep d2_dades (d2Cap_)
      if (req.action === 'd2_compacta') {   // la direcció: matèries-nivell amb les hores B compactades (els caps les veuen en una targeta)
        const valids = {}; D.materies.forEach((m) => { if (m.hores_b > 0) valids[m.id] = 1; });
        const ll = (Array.isArray(req.compacta) ? req.compacta : []).map(String).filter((id, i, a) => valids[id] && a.indexOf(id) === i);
        c2PosaConf_(ss, C2_D2_COMP_, JSON.stringify(ll)); historial_(email, 'd2_compacta', 'c2', '', ll.length + ' matèries'); return { ok: true, d2_compacta: ll };
      }
      if (req.action === 'd2_admin') {   // la direcció: visible / obert / bloquejat d'una o diverses especialitats
        const camp = String(req.camp || ''); if (['visible', 'obert', 'bloquejat'].indexOf(camp) < 0) return { ok: false, error: 'peticio_invalida' };
        const ll = (Array.isArray(req.especialitats) ? req.especialitats : [esp]).map(String).filter((e) => esps.indexOf(e) >= 0);
        if (!ll.length) return { ok: false, error: 'peticio_invalida' };
        ll.forEach((e) => { de(e).estat[camp] = !!req.valor; });
        c2D2Escriu_(ss, M, email); historial_(email, 'd2_admin', 'c2', ll.join(', '), camp + '=' + (req.valor ? 'sí' : 'no')); return torna();
      }
      if (req.action === 'd2_aplica' && req.totes) {   // PAS 142 · «Valida-les totes»: les desiderates tancades (les altres es deixen)
        if (fases[C2_F_.ofe] !== 'tancada') return { ok: false, error: 'c2_fase_anterior_oberta' };   // PAS 188: 6 Hores lectives i 7 Tauler
        if (fases[C2_F_.rep] === 'tancada') return { ok: false, error: 'c2_fase_tancada' };
        const fetes = [], pendents = [], errs = [], canvis = []; let ec4 = D.ec4.slice(), nCarT = 0;
        esps.forEach((e) => { const Y = M[e]; if (!Y || !Y.estat.tancada3) { pendents.push(e); return; }
          const r = c2D2Valida_(D, ec4, Y, e, prof); if (r.err.length) { errs.push.apply(errs, r.err.map((t) => e + ': ' + t)); return; } ec4 = r.ec4; nCarT += r.carrecs || 0; canvis.push.apply(canvis, r.canvis || []); fetes.push(e); });
        if (errs.length) return { ok: false, error: 'c2_comprovacio', detalls: errs.slice(0, 60), n: errs.length };
        if (!fetes.length) return { ok: false, error: 'd2_cap_tancada' };
        if (req.previsio) return { ok: true, previsio: true, canvis: canvis, validades: fetes, pendents: pendents };   // PAS 144: què passarà als càrrecs (no es desa res)
        c2Escriu_(ss, C2_EC4_, CAP_C2_EC4_, ec4.map((x) => ({ id_ec3: x.ec3, id_professor: x.prof, observacions: x.observacions })), email);
        if (nCarT) c2DesaCarrecsValida_(ss, D, email);   // PAS 143
        c2D2Escriu_(ss, M, email); historial_(email, 'd2_valida_totes', 'c2', fetes.join(', '), pendents.length ? 'pendents: ' + pendents.join(', ') : '');
        return Object.assign(torna(), { validades: fetes, pendents: pendents });
      }
      if (esps.indexOf(esp) < 0) return { ok: false, error: 'peticio_invalida' };
      const X = de(esp), E = X.estat;
      if (req.action === 'd2_forca') {   // la direcció: amb la desiderata bloquejada, la tanca (fases 2 i 3)
        if (!E.bloquejat) return { ok: false, error: 'd2_no_bloquejada' };   // PAS 206: la direcció només tanca les que ha bloquejat (en té el control)
        E.revisat = E.tancada2 = E.tancada3 = E.forcada = true; c2D2Escriu_(ss, M, email); historial_(email, 'd2_forca', 'c2', esp, ''); return torna();
      }
      if (req.action === 'd2_aplica') {   // la direcció · PAS 142 «Valida»: l'esborrany del cap passa a les EC4 de la fase 6 i les hores, a Càrrecs i Ocupació (només amb la desiderata tancada)
        if (!E.tancada3) return { ok: false, error: 'd2_no_tancada' };
        if (fases[C2_F_.ofe] !== 'tancada') return { ok: false, error: 'c2_fase_anterior_oberta' };   // PAS 188: 6 Hores lectives i 7 Tauler
        if (fases[C2_F_.rep] === 'tancada') return { ok: false, error: 'c2_fase_tancada' };
        const r = c2D2Valida_(D, D.ec4, X, esp, prof); if (r.err.length) return { ok: false, error: 'c2_comprovacio', detalls: r.err.slice(0, 60), n: r.err.length };
        if (req.previsio) return { ok: true, previsio: true, canvis: r.canvis || [] };   // PAS 144
        c2Escriu_(ss, C2_EC4_, CAP_C2_EC4_, r.ec4.map((x) => ({ id_ec3: x.ec3, id_professor: x.prof, observacions: x.observacions })), email);
        if (r.carrecs) c2DesaCarrecsValida_(ss, D, email);   // PAS 143
        c2D2Escriu_(ss, M, email); historial_(email, 'd2_aplica', 'c2', esp, X.assignacions.length + ' EC4 (validada)'); return torna();
      }
      // PAS 143 · La direcció, des del Tauler de repartiment (fase 6 › Repartiment professorat, «una finestra a la Desiderata»),
      // canvia l'esborrany de qualsevol especialitat (sense les condicions del cap). Amb la fase 6 oberta.
      if (req.action === 'd2_repartiment' && !req._cap) {
        if (fases[C2_F_.ofe] !== 'tancada') return { ok: false, error: 'c2_fase_anterior_oberta' };   // PAS 188: 6 Hores lectives i 7 Tauler
        if (fases[C2_F_.rep] === 'tancada') return { ok: false, error: 'c2_fase_tancada' };
        const K = {}; D.ec3.forEach((x) => { if ((x.especialitat || C2_SENSE_ESP_) === esp) K[c2ClauEc3_(x)] = 1; });
        const vist = {}, ll = (Array.isArray(req.assignacions) ? req.assignacions : []).slice(0, 5000).map((x) => ({ ec3: String(x.ec3 || ''), prof: String(x.prof || '').trim() }))
          .filter((x) => K[x.ec3] && x.prof && !vist[x.ec3] && (vist[x.ec3] = 1));
        const err = []; ll.forEach((x) => { if (prof.length && !ids[x.prof]) err.push('Un docent no és al professorat actiu (' + x.prof + ').'); });
        if (err.length) return { ok: false, error: 'c2_comprovacio', detalls: err.slice(0, 60), n: err.length };
        X.assignacions = ll; c2D2Escriu_(ss, M, email); historial_(email, 'd2_desa_direccio', 'c2', esp, ll.length + ' assignacions'); return torna();
      }
      // a partir d'aquí, el cap: la desiderata ha de ser visible i oberta, i no bloquejada
      if (!E.visible) return { ok: false, error: 'd2_amagada' };
      if (!E.obert) return { ok: false, error: 'd2_tancada_direccio' };
      if (E.bloquejat) return { ok: false, error: 'd2_bloquejada' };
      if (req.action === 'd2_fase') {
        const a = String(req.pas || '');   // («accio» és el nom de l'acció a Netlify)
        if (a === 'revisat') E.revisat = true;
        else if (a === 'tanca2') E.tancada2 = true;   // (PAS 170: ja no es fa servir; es manté per compatibilitat)
        else if (a === 'obre2') { E.tancada2 = false; E.tancada3 = false; E.forcada = false; X.aplicada = ''; }   // reobrir el repartiment reobre el resum
        else if (a === 'tanca3') E.tancada3 = true;   // PAS 170: sense fases tancades: es pot tancar encara que el repartiment no sigui complet
        else if (a === 'obre3') { E.tancada3 = false; E.forcada = false; X.aplicada = ''; }   // PAS 206: si el cap la torna a obrir, la validació ja no val (cal tornar-la a tancar i validar)
        else return { ok: false, error: 'peticio_invalida' };
        c2D2Escriu_(ss, M, email); historial_(email, 'd2_fase', 'c2', esp, a); return torna();
      }
      if (req.action === 'd2_desa') {
        if (req.assignacions !== undefined) {
          if (E.tancada3) return { ok: false, error: 'd2_ordre' };   // PAS 170: es pot repartir sense haver revisat la fase 1; només la desiderata tancada ho impedeix
          const K = {}; D.ec3.forEach((x) => { if ((x.especialitat || C2_SENSE_ESP_) === esp) K[c2ClauEc3_(x)] = 1; });
          const vist = {}, ll = (Array.isArray(req.assignacions) ? req.assignacions : []).slice(0, 5000).map((x) => ({ ec3: String(x.ec3 || ''), prof: String(x.prof || '').trim() }))
            .filter((x) => K[x.ec3] && x.prof && !vist[x.ec3] && (vist[x.ec3] = 1));
          const err = []; ll.forEach((x) => { if (prof.length && !ids[x.prof]) err.push('Un docent no és al professorat actiu (' + x.prof + ').'); });
          if (err.length) return { ok: false, error: 'c2_comprovacio', detalls: err.slice(0, 60), n: err.length };
          X.assignacions = ll;
        }
        if (req.observacions !== undefined) { if (E.tancada3) return { ok: false, error: 'd2_ordre' }; X.observacions = String(req.observacions || '').slice(0, 3000); }
        c2D2Escriu_(ss, M, email); historial_(email, 'd2_desa', 'c2', esp, X.assignacions.length + ' assignacions'); return torna();
      }
      return { ok: false, error: 'peticio_invalida' };
    }
    if (req.action === 'c2_balanc_desa') {   // PAS 137 · posició de les caixes del Balanç i transferències (fase 4)
      const pos = c2BalNet_(req.posicions); c2PosaConf_(ss, C2_BAL_, JSON.stringify(pos)); historial_(email, 'c2_balanc_desa', 'c2', '', Object.keys(pos).length + ' caixes');
      return { ok: true, posicions: pos };
    }
    if (req.action === 'c2_pcc4_desa') {   // PAS 134 · franges d'optatives de 4t ESO (PCC), en qualsevol fase
      c2PosaConf_(ss, C2_PCC4_, JSON.stringify(c2Pcc4Net_(req.pcc4)));
      historial_(email, 'c2_pcc4_desa', 'c2', '', '');
      return c2_(ctx, { action: 'c2_dades' });
    }
    if (req.action === 'c2_carrecs_desa') {
      const D = c2Llegeix_(ss), prof = c2Professorat_();
      const ent = req.carrecs || [];
      const nou = codiSeg_(ent, 'C');
      const ll = ent.slice(0, 500).map((x) => ({ id: nou(x), tipus: String(x.tipus || ''), nom: String(x.nom || '').trim().slice(0, 80), ambit: String(x.ambit || '').trim().slice(0, 60),
        profs: (Array.isArray(x.profs) ? x.profs : separa_(x.id_professor)).map(String).filter(Boolean), reduccio: Math.round((Number(String(x.reduccio || 0).replace(',', '.')) || 0) * 10) / 10, observacions: String(x.observacions || '').slice(0, 300),
        web_ca: String(x.web_ca || '').trim().slice(0, 80), web_es: String(x.web_es || '').trim().slice(0, 80), web_en: String(x.web_en || '').trim().slice(0, 80) }));
      const err = c2ValidaCar_(ll, D.agrupaments, prof, []); if (err.length) return { ok: false, error: 'c2_comprovacio', detalls: err.slice(0, 60), n: err.length };
      const V = {}; D.carrecs.forEach((c) => { V[c.id] = c.d2 || {}; }); ll.forEach((x) => { x.d2 = V[x.id] || {}; });   // PAS 144: l'origen «Valida» es manté (c2CarFila_ treu el dels docents que ja no hi són)
      c2Escriu_(ss, C2_CAR_, CAP_C2_CAR_, ll.map(c2CarFila_), email); historial_(email, req.action, 'c2', '', ll.length + ' càrrecs');
      return c2_(ctx, { action: 'c2_dades' });
    }
  } finally { lock.releaseLock(); }
  return { ok: false, error: 'accio_desconeguda' };
}
// Estat per a la portada dels mòduls 2: on apunten, si hi ha còpia i quantes files té cada full
function devEstat_(ctx, req) {
  if (!ctx.dev || IDS_OCULTS_.indexOf(String(req.modul)) < 0) return { ok: false, error: 'sense_permis' };
  const P = PropertiesService.getScriptProperties(), origen = String(P.getProperty('GESTIO_MODULS2_DB') || 'copia').trim().toLowerCase() === 'real' ? 'real' : 'copia';
  const ss = ssModuls2_();
  if (!ss) return { ok: true, modul: req.modul, origen: origen, db: null };
  const conf = {}; const sc = ss.getSheetByName(FULL.conf);
  if (sc) llegeixFull_(sc).forEach((r) => { if (r.clau) conf[r.clau] = r.valor; });
  return { ok: true, modul: req.modul, origen: origen,
    db: { nom: ss.getName(), url: ss.getUrl(), copiat_el: origen === 'copia' ? String(conf.copiat_el || '') : '',
      fulls: FULLS_DEV_.concat([C2_MAT_, C2_AGR_, C2_EC1_, C2_CODO_, C2_EC3_, C2_EC4_, C2_OFE_, C2_D2_, C2_CAR_, C2_TUTG_]).map((nom) => { const sh = ss.getSheetByName(nom); return { nom: nom, files: sh ? Math.max(0, sh.getLastRow() - 1) : null }; }) } };
}
// PAS 58 · Equip «Claustre»: tot el professorat que no és de baixa en forma part sol (a partir de config › claustre_des_de)
const EQ_CLAUSTRE = 'EQ-CLAUSTRE';
const MODULS_CLAUSTRE = ['professorat', 'alumnat', 'batxillerat', 'control_entrada', 'calendari'];
const claustreActiu_ = (cfg) => { const d = String(cfg.claustre_des_de || '').trim(); return !d || ara_().slice(0, 10) >= d; };
const pot_ = (ctx, modul, nivell) => NIVELLS.indexOf(ctx.nivell(modul)) >= NIVELLS.indexOf(nivell);
const obert_ = (ctx) => norm_(ctx.cfg.estat || 'obert') === 'obert' || ctx.global;

function inici_(ctx) {
  const moduls = llegeix_(FULL.mod).filter((m) => norm_(m.actiu) !== 'no')
    .map((m) => ({ id: m.id_modul, nom: m.nom, descripcio: m.descripcio, ordre: Number(m.ordre) || 50, nivell: ctx.nivell(m.id_modul), grup: amagat_(m.id_modul) ? 'Ocult' : String(m.grup || '').trim() || 'Altres' }))   // PAS 129: els amagats, a «Ocult»
    .filter((m) => m.nivell && IDS_OCULTS_.indexOf(m.id) < 0)
    // PAS 119: els mòduls en desenvolupament, només el desenvolupador · PAS 140: els que es mostren, a qui hi tingui permís
    .concat(MODULS_OCULTS_.map((m) => ({ id: m[0], nom: m[1], descripcio: m[2], ordre: m[3], nivell: ctx.nivell(m[0]), grup: visibleMod_(m[0]) ? (GRUP_MOD2_[m[0]] || 'Altres') : 'Ocult', ocult: true })).filter((m) => m.nivell))
    .sort((a, b) => a.ordre - b.ordre);
  if (!moduls.length) return { ok: false, error: 'sense_acces' };
  const p = ctx.persona;
  return { ok: true, email: ctx.email, nom: p ? [p.nom, p.cognom1].filter(Boolean).join(' ') : '', id_persona: p ? p.id : '',
    admin_global: ctx.global, dev: !!ctx.dev, moduls: moduls, estat: norm_(ctx.cfg.estat || 'obert'), destacats: destacatsDe_(ctx.email, moduls),
    com_a: ctx.comA ? { id: ctx.comA.id, nom: ctx.comA.nom } : null, pot_entrar_com_a: !!(ctx.global || ctx.comA),   // PAS 106
    avisos: { amonestacions: moduls.some((m) => m.id === 'amonestacions') ? amonNoves_(ctx) : 0 },   // PAS 126c
    avisos_gs: avisosPersona_(ctx),   // PAS 169: avisos interns (finestra flotant), els vigents que encara no ha marcat
    cursos_pla: moduls.some((m) => MODULS_PLA_.indexOf(m.id) >= 0) ? cursosPla_(ctx.cfg).map((c) => ({ curs: c.curs, estat: estatCursPla_(c.curs, ctx.cfg), sense_full: !c.heretada && !c.ss })) : undefined };   // PAS 165
}
// PAS 85 · DESTACATS: mòduls que cada persona tria per veure'ls a dalt de la portada (pestanya «preferencies» del nucli,
// una fila per correu). Només es tornen els mòduls als quals encara té accés.
function destacatsDe_(email, moduls) {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.pref); if (!sh || sh.getLastRow() < 2) return [];
  const r = llegeixFull_(sh).filter((x) => String(x.email || '').toLowerCase() === email)[0];
  const ok = {}; (moduls || []).forEach((m) => { ok[m.id] = 1; });
  return String((r && r.destacats) || '').split('|').filter((id) => ok[id]);
}
// PAS 126c · AVÍS A LA TARGETA D'AMONESTACIONS: per al tutor/a (o la coordinació de nivell), les amonestacions del seu
// grup-classe (o nivell) que han redactat altres des de la darrera vegada que va obrir el mòdul (preferencies › amon_vist).
// Si no l'ha obert mai, les del curs actual. El tutor/a surt dels càrrecs del professorat i del Currículum (tutoriaCoord_);
// quan els mòduls 2 substitueixin els actuals, sortirà de Currículum 2 › Grups concrets.
function prefFila_(email) {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.pref); if (!sh || sh.getLastRow() < 2) return null;
  return llegeixFullSenseMemo_(sh).filter((x) => String(x.email || '').toLowerCase() === email)[0] || null;
}
function amonNoves_(ctx) {
  try {
    if (ctx.comA || !ctx.nivell('amonestacions')) return 0;
    const tc = tutoriaCoord_(ctx); if (!Object.keys(tc.grups).length && !Object.keys(tc.nivells).length) return 0;
    const M = MODULS.amonestacions, sh = M.ss().getSheetByName(M.full); if (!sh || sh.getLastRow() < 2) return 0;
    const pf = prefFila_(ctx.email), vist = String((pf && pf.amon_vist) || ''), curs = cursDeData_(ara_().slice(0, 10));
    return llegeixFull_(sh).filter((r) => deTutoriaAmon_(tc, r) && !propiaAmon_(ctx, 'amonestacions', r) &&
      (vist ? String(r.redactat_el || '') > vist : cursDeData_(String(r.data_fets || r.redactat_el || '').slice(0, 10)) === curs)).length;
  } catch (e) { return 0; }
}
function amonVist_(ctx) {
  if (!ctx.email || ctx.comA) return;
  const lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) return;
  try {
    const sh = assegura_(FULL.pref), v = sh.getDataRange().getValues(), cap = v[0].map(norm_);
    let jv = cap.indexOf('amon_vist'); if (jv < 0) { jv = cap.length; sh.getRange(1, jv + 1).setValues([['amon_vist']]); }
    const je = cap.indexOf('email'), i = v.findIndex((r, k) => k > 0 && String(r[je]).toLowerCase() === ctx.email);
    if (i > 0) sh.getRange(i + 1, jv + 1).setValues([[ara_()]]);
    else { const f = []; f[je] = ctx.email; f[jv] = ara_(); for (let k = 0; k <= jv; k++) if (f[k] === undefined) f[k] = ''; sh.appendRow(f); }
  } catch (e) { /* l'avís no és imprescindible */ } finally { lock.releaseLock(); }
}
function destacatsDesa_(ctx, req) {
  if (!ctx.email) return { ok: false, error: 'sense_acces' };
  const ids = (Array.isArray(req.destacats) ? req.destacats : []).map(String).filter((id) => /^[a-z0-9_]{1,40}$/.test(id)).filter((id, i, a) => a.indexOf(id) === i && ctx.nivell(id)).slice(0, 30);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = assegura_(FULL.pref), v = sh.getDataRange().getValues(), cap = v[0].map(norm_), je = cap.indexOf('email');
    const fila = [ctx.email, ids.join('|'), ara_()], i = v.findIndex((r, k) => k > 0 && String(r[je]).toLowerCase() === ctx.email);
    if (i > 0) sh.getRange(i + 1, 1, 1, 3).setValues([fila]); else sh.appendRow(fila);
  } finally { lock.releaseLock(); }
  return { ok: true, destacats: ids };
}

// ------------------------------------------------------------------ dades d'un mòdul (graella)
function campsDe_(modul, totes) {
  return llegeix_(FULL.camps).filter((c) => c.modul === modul && (totes || norm_(c.actiu) !== 'no'))
    .map((c) => ({ clau: c.clau, nom: c.nom || c.clau, tipus: TIPUS.indexOf(c.tipus) >= 0 ? c.tipus : 'text', valors: c.valors || '',
      obligatori: norm_(c.obligatori) === 'si', unic: norm_(c.unic) === 'si', visible_des_de: NIVELLS.indexOf(c.visible_des_de) >= 0 ? c.visible_des_de : 'consulta',
      origen: c.origen === 'clickedu' ? 'clickedu' : 'gestio', ordre: Number(c.ordre) || 0, actiu: norm_(c.actiu) !== 'no',
      bloquejat: modul === 'professorat' && c.clau === 'carrec' }))   // PAS 89 · PAS 126: el càrrec només es canvia a Càrrecs i Ocupació › Càrrecs
    .sort((a, b) => a.ordre - b.ordre);
}
const visibles_ = (ctx, modul, camps) => camps.filter((c) => NIVELLS.indexOf(ctx.nivell(modul)) >= NIVELLS.indexOf(c.visible_des_de));

function dades_(ctx, modul) {
  const M = MODULS[modul];
  if (!M) return { ok: false, error: 'modul_desconegut' };
  if (!pot_(ctx, modul, 'consulta')) return { ok: false, error: 'sense_permis' };
  // PAS 38: la llista del consell orientador del curs actual es completa amb l'alumnat de 4t d'ESO
  if (modul === 'consell_orientador') sincronitzaConsell_(ctx.cfg);
  if (modul === 'amonestacions') amonVist_(ctx);   // PAS 126c: el comptador de la targeta torna a zero
  const tots = campsDe_(modul, true);
  let camps = visibles_(ctx, modul, tots.filter((c) => c.actiu));
  // PAS 39: el desplegable del professor/a (currículum › grups) és el professorat actual
  if (modul === 'curriculum_grups') {
    const noms = actiusPlanificacio_().map((p) => [p.cognom1, p.cognom2].filter(Boolean).join(' ') + ', ' + p.nom).sort((a, b) => normNom_(a).localeCompare(normNom_(b), 'ca'));
    camps = camps.map((c) => (c.clau === 'professor' ? Object.assign({}, c, { valors: noms.join('|') }) : c));
  }
  // PAS 41: per a les assignacions, les matèries (especialitat pròpia i hores) i el professorat amb les hores lectives
  // PAS 42: el professorat amb les hores lectives es carrega en obrir el mòdul (Matèries i Assignacions)
  const extraCurr = modul === 'curriculum_grups' || modul === 'curriculum' ? {
    materies: modul === 'curriculum_grups' ? llegeix_(FULL.cur).map((m) => ({ id: m.id_materia, nivell: m.nivell, materia: m.materia, especialitat: m.especialitat || '', hores_a: m.hores_a || '', hores_b: m.hores_b || '', grups_classe: m.grups_classe || '', docents: m.docents || '' })) : undefined,
    grups_nivell: grupsNivell_(ctx.cfg),
    subgrups_nivell: subgrupsClient_(),   // PAS 112: subgrups del catàleg (per a «Grups-classe/Subgrup»)
    balanc_posicions: modul === 'curriculum_grups' ? posicionsBalanc_(ctx.cfg) : undefined,   // PAS 92
    professorat_hores: professoratHores_(), hores_pot_desar: pot_(ctx, 'curriculum', 'edicio') || pot_(ctx, 'professorat', 'edicio')
  } : {};
  const veuEstat = camps.some((c) => c.clau === 'estat');
  const ambEquips = M.equips && pot_(ctx, modul, 'edicio');
  const membres = ambEquips ? llegeix_(FULL.memb) : [];
  const ab = ctx.abast ? ctx.abast(modul) : null, cg = campGrup_(modul);
  const files = llegeixFull_(fullModul_(M, tots))
    // Qui no pot veure l'estat (p. ex. consulta del professorat) només veu les files que no són de baixa
    .filter((r) => veuEstat || !deBaixa_(r))
    // PAS 30: equips docents → només els seus grups (a les amonestacions, també les pròpies)
    .filter((r) => !ab || !cg || dinsAbast_(ab, r[cg]) || propiaAmon_(ctx, modul, r))
    // PAS 35/67: amonestacions amb nivell consulta → les que ha redactat i, si és tutor/a o coordinador/a, les del seu
    // grup-classe o del seu nivell
    .filter(((tc) => (r) => !(ctx.nomesPropies && ctx.nomesPropies(modul)) || propiaAmon_(ctx, modul, r) || deTutoriaAmon_(tc, r))(modul === 'amonestacions' ? tutoriaCoord_(ctx) : null))
    .map((r) => {
      const o = { id: r[M.id], data: r.data || '', desat_per: r.desat_per || '' };
      camps.forEach((c) => { o[c.clau] = c.tipus === 'calculat' ? calcula_(c, r) : (r[c.clau] == null ? '' : r[c.clau]); });
      if (ambEquips) o.equips = membres.filter((m) => m.id_membre === r[M.id]).map((m) => m.id_equip);
      return o;
    });
  // PAS 126: el càrrec que es veu al Professorat és el del mòdul Càrrecs i Ocupació (+ la tutoria de grup, si ja és decidida)
  if (modul === 'professorat' && camps.some((c) => c.clau === 'carrec')) { const C2 = carrecsC2PerDocent_(); if (C2) files.forEach((o) => { o.carrec = C2[o.id] ? C2[o.id].carrecs.join(' · ') : ''; }); }
  const equips = ambEquips ? llegeix_(FULL.eq).filter((q) => norm_(q.actiu) !== 'no').map((q) => ({ id: q.id_equip, nom: q.nom, tipus: q.tipus })) : [];
  const nivell = ctx.nivell(modul);
  return { ok: true, modul: modul, nivell: nivell, obert: obert_(ctx), admin_global: ctx.global, amb_equips: ambEquips, nom_fila: M.nom,
    curs: ETAPES[modul] ? cursDe_(ctx.cfg, modul) : (ctx.cfg.curs || ''), nivells: ETAPES[modul] ? ETAPES[modul].nivells : undefined,
    abast: ab && cg ? ab : undefined,
    versio: versio_(modul),
    completesa: COMPLETESA[modul] ? COMPLETESA[modul].filter((k) => camps.some((c) => c.clau === k)) : undefined,
    // PAS 37: l'alumnat de «Nova entrada» arriba amb les dades (obrir la finestra no fa cap altra crida)
    alumnes_entrada: modul === 'control_entrada' && pot_(ctx, modul, 'edicio') ? entradaAlumnes_(ctx).alumnes : undefined,
    retards: modul === 'control_entrada' ? Object.assign(retardsCfg_(ctx.cfg), { pot_canviar: pot_(ctx, modul, 'admin') }) : undefined,
    sancions: modul === 'control_entrada' || modul === 'amonestacions' ? sancionsDe_(ctx, modul) : undefined,   // PAS 72/76
    pot_sancionar: modul === 'control_entrada' || modul === 'amonestacions' ? pot_(ctx, modul, 'admin') && obert_(ctx) : undefined,
    tipus_sancio: modul === 'control_entrada' || modul === 'amonestacions' ? TIPUS_SANCIO_ : undefined,
    avis_amon: modul === 'amonestacions' ? Object.assign(avisAmonCfg_(ctx.cfg), { pot_canviar: pot_(ctx, modul, 'admin') }) : undefined,
    nomes_propies: ctx.nomesPropies ? ctx.nomesPropies(modul) : false,
    tutoria: modul === 'amonestacions' && ctx.nomesPropies && ctx.nomesPropies(modul) ? ((tc) => [Object.keys(tc.grups).length ? 'del grup-classe' : '', Object.keys(tc.nivells).length ? 'del nivell (' + Object.keys(tc.nivells).join(', ') + ')' : ''].filter(Boolean).join(' i '))(tutoriaCoord_(ctx)) : '',
    pot_crear: modul === 'amonestacions' ? potRedactar_(ctx) : undefined,
    consell: modul === 'consell_orientador' ? { orientacions: ORIENTACIONS_CONSELL, resultats: RESULTATS_CONSELL, poblacio: ctx.cfg.consell_poblacio || 'Cornellà', carpeta: pot_(ctx, modul, 'admin') ? String(ctx.cfg.carpeta_consell || '') : undefined } : undefined,
    // PAS 36: el formulari de «Nova amonestació» arriba amb les dades: obrir-lo no fa cap altra crida
    form: modul === 'amonestacions' && potRedactar_(ctx) ? amonestacioForm_(ctx) : undefined,
    pot_historial: !M.registre && pot_(ctx, modul, 'edicio'),
    camps: camps, camps_tots: nivell === 'admin' ? tots : undefined, files: files, equips: equips, materies: extraCurr.materies, professorat_hores: extraCurr.professorat_hores, hores_pot_desar: extraCurr.hores_pot_desar, grups_nivell: extraCurr.grups_nivell, subgrups_nivell: extraCurr.subgrups_nivell, balanc_posicions: extraCurr.balanc_posicions, max_lectives: extraCurr.professorat_hores ? MAX_LECTIVES : undefined };
}

// ------------------------------------------------------------------ desar canvis (alta, modificació, baixa)
function calcula_(c, v) {
  // PAS 42: «a + b + c» = suma numèrica (buit si tots són buits)
  if (/\+/.test(String(c.valors || ''))) {
    const ks = String(c.valors).split('+').map((k) => k.trim()).filter(Boolean);
    const nums = ks.map((k) => String(v[k] == null ? '' : v[k]).replace(',', '.').trim()).filter((x) => x !== '' && !isNaN(Number(x)));
    if (!nums.length) return '';
    const t = Math.round(nums.reduce((a, x) => a + Number(x), 0) * 100) / 100;
    return String(t).replace('.', ',');
  }
  // valors = «nom cognom1 cognom2» o «cognom1 cognom2, nom»: claus separades per espais; la coma es manté
  return String(c.valors || '').replace(/[a-z_0-9]+/g, (k) => String(v[k] == null ? '' : v[k]).trim())
    .replace(/\s+,/g, ',').replace(/\s{2,}/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '').trim();
}
// DNI (8 xifres + lletra) o NIE (X/Y/Z + 7 xifres + lletra), amb la lletra de control
function nifValid_(x) {
  const m = /^([XYZ]?)(\d{7,8})([A-Z])$/.exec(x);
  if (!m || (m[1] && m[2].length !== 7) || (!m[1] && m[2].length !== 8)) return false;
  const n = Number(({ X: '0', Y: '1', Z: '2' }[m[1]] || '') + m[2]);
  return 'TRWAGMYFPDXBNJZSQVHLCKE'.charAt(n % 23) === m[3];
}
// Data aaaa-mm-dd que existeix (no 2026-02-30)
function dataValida_(x) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(x);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}
// canviats: si es passa, el format només es comprova als camps que han canviat (les dades antigues que no
// compleixen el format no impedeixen desar una altra columna de la mateixa fila); l'obligatori, sempre.
function valida_(camps, v, canviats) {
  for (const c of camps) {
    const x = String(v[c.clau] == null ? '' : v[c.clau]).trim();
    if (c.tipus === 'calculat') continue;
    if (c.obligatori && !x) return { error: 'obligatori', camp: c.nom };
    if (!x) continue;
    if (canviats && canviats.indexOf(c.clau) < 0) continue;
    if (c.tipus === 'nif' && !nifValid_(x)) return { error: 'nif_invalid', camp: c.nom };
    if (x.length > MAX_TEXT) return { error: 'massa_llarg', camp: c.nom };
    if (c.tipus === 'numero' && isNaN(Number(x.replace(',', '.')))) return { error: 'numero_invalid', camp: c.nom };
    if (c.tipus === 'data' && !dataValida_(x)) return { error: 'data_invalida', camp: c.nom };
    if (c.tipus === 'si_no' && ['si', 'sí', 'no'].indexOf(x.toLowerCase()) < 0) return { error: 'si_no_invalid', camp: c.nom };
    if (c.tipus === 'correu') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)) return { error: 'correu_invalid', camp: c.nom };
      if (c.valors && c.valors.charAt(0) === '@' && !x.toLowerCase().endsWith(c.valors.toLowerCase())) return { error: 'correu_domini', camp: c.nom, domini: c.valors };
    }
    if (c.tipus === 'llista' && c.valors) {
      const ops = c.valors.split('|').map((s) => s.trim());
      if (ops.indexOf(x) < 0) return { error: 'valor_no_permes', camp: c.nom };
    }
  }
  return null;
}

function desa_(ctx, req) {
  const modul = String(req.modul || ''), M = MODULS[modul];
  if (!M) return { ok: false, error: 'modul_desconegut' };
  if (!pot_(ctx, modul, M.registre ? 'admin' : 'edicio')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const canvis = Array.isArray(req.canvis) ? req.canvis : [], altes = Array.isArray(req.altes) ? req.altes : [];
  if (canvis.length + altes.length > 500) return { ok: false, error: 'massa_canvis' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const totsCamps = campsDe_(modul, true);
    const sh = fullModul_(M, totsCamps);
    const editables = visibles_(ctx, modul, totsCamps.filter((c) => c.actiu && c.origen !== 'clickedu' && c.tipus !== 'calculat' && (!c.bloquejat || ctx.carrecIntern)));
    // Les regles retornen la clau del camp; a l'error hi va el nom (com a la validació de cada camp)
    const reglaClau = REGLES[modul] || (() => null);
    const regla = (v, ch) => { const e = reglaClau(v, ch); if (!e) return null; const c = totsCamps.filter((x) => x.clau === e.camp)[0]; return Object.assign({}, e, { camp: c ? c.nom : e.camp }); };
    // PAS 38: per modificar unes poques files (el cas habitual: una sola cel·la) no es llegeix tot el full, només aquestes
    // files (es localitzen pel codi). Tot el full només quan hi ha altes o es toca un camp que no es pot repetir.
    const unicsCamps = totsCamps.filter((c) => c.unic);
    const tocaUnic = canvis.some((c) => unicsCamps.some((u) => c.valors && Object.prototype.hasOwnProperty.call(c.valors, u.clau)));
    const rapid = !altes.length && canvis.length > 0 && canvis.length <= 25 && !tocaUnic;
    let cap, files;
    if (rapid) {
      cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_);
      files = canvis.map((c) => filaPerId_(sh, cap, M.id, String(c.id))).filter(Boolean);
    } else {
      const vals = sh.getDataRange().getDisplayValues();
      cap = vals[0].map(norm_);
      files = vals.slice(1).map((r, i) => ({ fila: i + 2, r: r }));
    }
    const col = (k) => cap.indexOf(k);
    const perId = {};
    files.forEach((f) => { const id = String(f.r[col(M.id)]).trim(); if (id) perId[id] = f; });
    const ara = ara_();
    const conflictes = [], errors = [];
    const resultat = [];
    // 1) Modificacions (inclosa la baixa: valors.estat = 'baixa' / reactivació: un altre estat)
    const plans = [];
    canvis.forEach((c) => {
      const f = perId[String(c.id)];
      if (!f) { errors.push({ id: c.id, error: 'no_existeix' }); return; }
      const dataFila = String(f.r[col('data')] || '');
      if (!req.forca && !M.registre && String(c.data_anterior || '') !== dataFila) conflictes.push({ id: c.id, desat_per: f.r[col('desat_per')], data: dataFila });
      const actual = {}; cap.forEach((k, j) => { if (k) actual[k] = f.r[j]; });
      const nou = Object.assign({}, actual);
      const v = c.valors || {};
      editables.forEach((cm) => { if (Object.prototype.hasOwnProperty.call(v, cm.clau)) nou[cm.clau] = net_(v[cm.clau], cm); });
      const err = valida_(editables, nou, Object.keys(v)) || regla(nou, Object.keys(v));
      if (err) errors.push(Object.assign({ id: c.id }, err));
      plans.push({ f: f, abans: actual, nou: nou, equips: M.equips && Array.isArray(v.equips) ? v.equips : null });
    });
    // 2) Altes
    const altesPlans = [];
    let seguent = 1 + Object.keys(perId).reduce((m, id) => { const n = Number(String(id).replace(/\D/g, '')); return n > m ? n : m; }, 0);
    if (M.prefix === 'ALU-' && altes.length) seguent = Math.max(seguent, 1 + maxAlumne_());
    altes.forEach((a, k) => {
      const v = a.valors || {}, nou = {};
      editables.forEach((cm) => { nou[cm.clau] = net_(v[cm.clau], cm); });
      if ((modul === 'professorat' || modul === 'pas') && totsCamps.some((cm) => cm.clau === 'estat') && !nou.estat) nou.estat = 'actiu';
      // PAS 30: data d'arribada al centre = el dia que es dona d'alta (si no s'ha escrit)
      if ((modul === 'professorat' || modul === 'pas') && totsCamps.some((cm) => cm.clau === 'data_arribada_centre' && cm.actiu) && !nou.data_arribada_centre) nou.data_arribada_centre = ara.slice(0, 10);
      // Alumnat (també l'alta massiva per fitxer): sense nivell, el del grup; sense estat, «alumne extern»
      if (ETAPES[modul]) {
        if (!nou.nivell && nou.grup_actual) nou.nivell = ETAPES[modul].nivells.filter((x) => String(nou.grup_actual).indexOf(x) === 0)[0] || '';
        if (!nou.estat && editables.some((cm) => cm.clau === 'estat')) nou.estat = 'alumne extern';
      }
      const err = valida_(editables, nou) || regla(nou);
      nou[M.id] = codi_(M, seguent++);
      if (err) errors.push(Object.assign({ id: a.tmp || ('alta-' + (k + 1)) }, err));
      altesPlans.push({ tmp: a.tmp, nou: nou, equips: M.equips && Array.isArray(v.equips) ? v.equips : null });
    });
    // 3) Valors únics (entre totes les files, tenint en compte els canvis)
    const unics = totsCamps.filter((c) => c.unic);
    const tmpDe = {}; altesPlans.forEach((p, k) => { tmpDe[p.nou[M.id]] = p.tmp || ('alta-' + (k + 1)); });
    if (unics.length && !rapid) {
      const finals = {};
      files.forEach((f) => { const id = String(f.r[col(M.id)]); const o = {}; cap.forEach((k, j) => { o[k] = f.r[j]; }); finals[id] = o; });
      plans.forEach((p) => { finals[String(p.abans[M.id])] = p.nou; });
      altesPlans.forEach((p) => { finals[p.nou[M.id]] = p.nou; });
      unics.forEach((u) => {
        const vist = {};
        Object.keys(finals).forEach((id) => {
          const x = String(finals[id][u.clau] || '').trim().toLowerCase();
          if (!x) return;
          if (vist[x]) errors.push({ id: tmpDe[id] || id, error: 'repetit', camp: u.nom });
          vist[x] = id;
        });
      });
    }
    const ab = ctx.abast ? ctx.abast(modul) : null, cg = campGrup_(modul);
    if (ab && cg && (plans.some((p) => !dinsAbast_(ab, p.abans[cg]) || !dinsAbast_(ab, p.nou[cg])) || altesPlans.some((p) => !dinsAbast_(ab, p.nou[cg])))) return { ok: false, error: 'fora_abast' };
    if (errors.length) return { ok: false, error: 'validacio', errors: errors };
    if (conflictes.length) return { ok: false, error: 'conflicte', conflictes: conflictes };
    // 4) Equips: només els admins globals canvien qui és a cada equip
    const vol = plans.some((p) => p.equips) || altesPlans.some((p) => p.equips);
    if (vol && !ctx.global) return { ok: false, error: 'equips_no_permes' };
    // 5) Escriure
    const usuari = ctx.email;
    plans.forEach((p) => {
      if (!M.registre) p.nou.data = ara;   // al control d'entrada «data» és la data de l'entrada, no la de desat
      p.nou.desat_per = usuari;
      const fila = cap.map((k) => (k && p.nou[k] !== undefined ? p.nou[k] : ''));
      // PAS 38: s'escriuen només les cel·les que canvien (el valor, la data i qui desa); si en canvien moltes, la fila
      const cols = cap.map((k, j) => j).filter((j) => cap[j] && p.nou[cap[j]] !== undefined && String(p.nou[cap[j]]) !== String(p.f.r[j] == null ? '' : p.f.r[j]));
      if (cols.length <= 6) cols.forEach((j) => sh.getRange(p.f.fila, j + 1).setValues([[p.nou[cap[j]]]]));
      else sh.getRange(p.f.fila, 1, 1, cap.length).setValues([fila]);
      const eraBaixa = deBaixa_(p.abans), esBaixa = deBaixa_(p.nou);
      historial_(usuari, esBaixa && !eraBaixa ? 'baixa' : (!esBaixa && eraBaixa ? 'reactivacio' : 'modificacio'), M.full, p.abans[M.id], difer_(p.abans, p.nou));
      resultat.push(p.nou);
    });
    altesPlans.forEach((p) => {
      if (!M.registre) p.nou.data = ara;
      p.nou.desat_per = usuari;
      sh.appendRow(cap.map((k) => (k && p.nou[k] !== undefined ? p.nou[k] : '')));
      historial_(usuari, 'alta', M.full, p.nou[M.id], '');
      resultat.push(Object.assign({ tmp: p.tmp }, p.nou));
    });
    if (vol) {
      const canviEquips = plans.filter((p) => p.equips).map((p) => ({ id: String(p.abans[M.id]), equips: p.equips }))
        .concat(altesPlans.filter((p) => p.equips).map((p) => ({ id: p.nou[M.id], equips: p.equips })));
      desaMembres_(canviEquips, usuari);
    }
    // PAS 31: qui passa a estat «baixa» surt de tots els equips (i, per tant, perd tots els permisos)
    if (M.equips) {
      const baixes = plans.filter((p) => deBaixa_(p.nou) && !deBaixa_(p.abans)).map((p) => String(p.abans[M.id]))
        .concat(altesPlans.filter((p) => deBaixa_(p.nou)).map((p) => p.nou[M.id]));
      const amb = baixes.filter((id) => llegeix_(FULL.memb).some((m) => m.id_membre === id));
      if (amb.length) desaMembres_(amb.map((id) => ({ id: id, equips: [] })), usuari);
    }
    marcaVersio_(modul, usuari);
    const ambEquips = M.equips && pot_(ctx, modul, 'edicio');
    const membres = ambEquips ? llegeix_(FULL.memb) : [];
    return { ok: true, data: ara, versio: versio_(modul), files: resultat.map((r) => ({ tmp: r.tmp, id: r[M.id], data: r.data,
      equips: ambEquips ? membres.filter((m) => m.id_membre === r[M.id]).map((m) => m.id_equip) : undefined,
      valors: visibles_(ctx, modul, totsCamps).reduce((o, c) => { o[c.clau] = c.tipus === 'calculat' ? calcula_(c, r) : (r[c.clau] == null ? '' : r[c.clau]); return o; }, {}) })) };
  } finally { lock.releaseLock(); }
}
const codi_ = (M, n) => M.prefix + ('00000000' + n).slice(-M.xifres);
const apostrof_ = (s) => String(s == null ? '' : s).replace(/[’´`]/g, '\'');
function net_(x, c) {
  let s = apostrof_(x).trim();
  const l = s.toLowerCase();
  if (c.tipus === 'si_no') s = ['si', 'sí', 'x', 'true', '1', 'verdadero', 'cert'].indexOf(l) >= 0 ? 'sí' : (['no', 'false', '0', 'falso', 'fals', 'n'].indexOf(l) >= 0 || !s ? '' : s);
  if (c.tipus === 'correu') s = s.toLowerCase();
  if (c.tipus === 'numero') s = s.replace(',', '.');
  if (c.tipus === 'nif') s = s.toUpperCase().replace(/[\s.\-]/g, '');
  if (c.tipus === 'data' && ['false', 'true', 'fals', 'cert', '-'].indexOf(l) >= 0) s = '';
  if (c.tipus === 'data') { const m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(s); if (m) s = m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2); }
  if (c.clau === 'jornada' && JORNADA_ALIES[l]) s = JORNADA_ALIES[l];
  if (c.clau.indexOf('optativa') === 0 && OPTATIVA_ALIES[l]) s = OPTATIVA_ALIES[l];
  if (c.tipus === 'llista' && s && c.valors) {
    const ops = c.valors.split('|').map((o) => o.trim());
    if (ops.indexOf('sí') >= 0 && ['si', 'x', 'true'].indexOf(l) >= 0) s = 'sí';
    const op = ops.filter((o) => o.toLowerCase() === s.toLowerCase())[0];   // majúscules/minúscules com a la llista
    if (op) s = op;
  }
  return s;
}
function difer_(a, b) {
  const d = {};
  Object.keys(b).forEach((k) => { if (k !== 'data' && k !== 'desat_per' && String(a[k] == null ? '' : a[k]) !== String(b[k] == null ? '' : b[k])) d[k] = [a[k], b[k]]; });
  return JSON.stringify(d).slice(0, 45000);
}
// PAS 33: les fitxes de prova («Test, Profe», «Test, Tutor», «Test, Coord») es marquen com a prova una sola vegada (no s'esborren:
// ho fa Romà). Les fitxes de prova no surten al Llistat, a l'avís de dades incompletes ni a «Substitueix a».
function marcaFitxesProva_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('PAS33_PROVA')) return;
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.prof);
  if (!sh || sh.getLastRow() < 2) return;
  const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_), jp = cap.indexOf('prova'), jn = cap.indexOf('nom'), jc = cap.indexOf('cognom1');
  if (jp < 0) return;
  const fetes = [];
  for (let i = 1; i < vals.length; i++) {
    if (norm_(vals[i][jc]) === 'test' && ['profe', 'tutor', 'coord'].indexOf(norm_(vals[i][jn])) >= 0 && !String(vals[i][jp]).trim()) { sh.getRange(i + 1, jp + 1).setValues([['sí']]); fetes.push(vals[i][jc] + ', ' + vals[i][jn]); }
  }
  props.setProperty('PAS33_PROVA', '1');
  if (fetes.length) { historial_('configura', 'actualitzacio', FULL.prof, '', 'fitxes de prova: ' + fetes.join('; ')); Logger.log('Fitxes marcades com a prova: ' + fetes.join('; ')); }
}

// PAS 33 · Historial d'una fila: qui ha canviat què i quan (pestanya historial), del més recent al més antic
function historialFila_(ctx, req) {
  const modul = String(req.modul || ''), M = MODULS[modul], id = String(req.id || '');
  if (!M || M.registre) return { ok: false, error: 'modul_desconegut' };
  if (!pot_(ctx, modul, 'edicio')) return { ok: false, error: 'sense_permis' };
  const noms = {}; campsDe_(modul, true).forEach((c) => { noms[c.clau] = c.nom; });
  // Només els camps que la persona pot veure
  const veu = {}; visibles_(ctx, modul, campsDe_(modul, true)).forEach((c) => { veu[c.clau] = 1; });
  const files = llegeix_(FULL.hist).filter((h) => String(h.id) === id && (h.taula === M.full || (M.equips && h.taula === FULL.memb)))
    .map((h) => {
      let canvis = null;
      if (/^(modificacio|baixa|reactivacio)$/.test(h.accio)) {
        try { const d = JSON.parse(h.detall || '{}'); canvis = Object.keys(d).filter((k) => veu[k]).map((k) => ({ camp: noms[k] || k, abans: d[k][0] == null ? '' : String(d[k][0]), ara: d[k][1] == null ? '' : String(d[k][1]) })); } catch (e) { canvis = []; }
      }
      return { data: h.data, usuari: h.usuari, accio: h.accio, canvis: canvis, detall: canvis ? '' : (h.accio === 'equips' ? 'Equips: ' + (function () { try { return JSON.parse(h.detall).join(', ') || '(cap)'; } catch (e) { return h.detall; } })() : String(h.detall || '').slice(0, 300)) };
    })
    .filter((h) => !h.canvis || h.canvis.length || h.accio !== 'modificacio')
    .reverse().slice(0, 200);
  return { ok: true, id: id, files: files };
}

// ------------------------------------------------------------------ PAS 35 · AMONESTACIONS
// Qui pot redactar (PAS 63): qui té accés al mòdul (consulta: professorat, només les pròpies; edició: tothom). Qui té edició pot triar el professor/a; la resta, ell mateix.
// PAS 67 · Tutoria i coordinació de qui consulta: grups-classe dels quals és tutor/a (càrrec «Tutor/a 1r ESO A» o la Tutoria
// del Currículum) i nivells que coordina (càrrec «Coordinació de nivell 1r ESO»)
const normGrupAmon_ = (t) => String(t || '').toUpperCase().replace(/\s+/g, '');
function tutoriaCoord_(ctx) {
  const o = { grups: {}, nivells: {} }, p = ctx.persona;
  if (!p || !/^PRO-/.test(String(p.id))) return o;
  const f = llegeix_(FULL.prof).filter((x) => String(x.id_professor) === String(p.id))[0] || {};
  partsCarrec_(f.carrec).forEach((c) => {
    const t = /^tutor\/?a?\s+(.+)$/i.exec(c); if (t) o.grups[normGrupAmon_(t[1])] = 1;
    if (esCoordNivell_(c)) (NIVELLS_ESO.concat(NIVELLS_BAT)).forEach((n) => { if (c.indexOf(n) >= 0) o.nivells[n] = 1; });
  });
  const nom = [f.cognom1, f.cognom2].filter(Boolean).join(' ') + ', ' + f.nom;
  (tutoriesCurriculum_()[nom] || []).forEach((x) => { o.grups[normGrupAmon_(x.grup)] = 1; });
  return o;
}
const deTutoriaAmon_ = (tc, r) => !!tc && (tc.nivells[r.nivell] === 1 || tc.grups[normGrupAmon_(r.grup)] === 1 || tc.grups[normGrupAmon_(r.nivell + ' ' + r.grup)] === 1);
const propiaAmon_ = (ctx, modul, r) => modul === 'amonestacions' && ((ctx.persona && String(r.id_professor) === String(ctx.persona.id)) || String(r.desat_per).toLowerCase() === ctx.email);
// PAS 63: redacta qui té accés al mòdul: amb edició, qualsevol; amb consulta, el professorat (només les pròpies)
function potRedactar_(ctx) {
  if (pot_(ctx, 'amonestacions', 'edicio')) return true;
  return pot_(ctx, 'amonestacions', 'consulta') && !!(ctx.persona && /^PRO-/.test(String(ctx.persona.id)));
}
const cursDeData_ = (iso) => { const m = /^(\d{4})-(\d{2})/.exec(String(iso || '')); if (!m) return ''; const y = Number(m[1]); return Number(m[2]) >= 9 ? y + '-' + (y + 1) : (y - 1) + '-' + y; };
function avisAmonCfg_(cfg) {
  const n = (v, d) => Math.max(1, Math.min(20, Number(v) || d));
  const p = PERIODES_AMON[String(cfg.amonestacions_periode || '').trim()] !== undefined ? String(cfg.amonestacions_periode).trim() : 'tot el curs';
  return { eso: n(cfg.amonestacions_avis_eso, 5), bat: n(cfg.amonestacions_avis_bat, 2), periode: p, periodes: Object.keys(PERIODES_AMON), curs: cfg.curs || '',
    carpeta: String(cfg.carpeta_amonestacions || '') };
}
// Formulari: alumnat (ESO i batxillerat, sense baixes), professorat actiu (sense fitxes de prova) i qui redacta
function amonestacioForm_(ctx) {
  if (!potRedactar_(ctx)) return { ok: false, error: 'sense_permis' };
  const ab = ctx.abast ? ctx.abast('amonestacions') : null;
  const alumnes = alumnesTots_().map((a) => ({ id: a.id, nom: a.nom, nivell: a.nivell, grup: a.grup }));
  // PAS 37: qui redacta sempre hi surt, encara que sigui una fitxa de prova (abans, «Test, Profe» es quedava sense professor/a)
  const jo = ctx.persona && /^PRO-/.test(String(ctx.persona.id)) ? String(ctx.persona.id) : '';
  const prof = llegeix_(FULL.prof).filter((p) => !deBaixa_(p) && p.nom && (!esProva_(p) || String(p.id_professor) === jo))
    .map((p) => ({ id: p.id_professor, nom: [p.cognom1, p.cognom2].filter(Boolean).join(' ') + ', ' + p.nom }))
    .sort((a, b) => normNom_(a.nom).localeCompare(normNom_(b.nom), 'ca'));
  // PAS 37: el professor/a és qui ha entrat a GESTIO; només l'administració del mòdul en pot triar un altre
  const triar = pot_(ctx, 'amonestacions', 'admin');
  return { ok: true, alumnes: alumnes, professorat: triar ? prof : prof.filter((p) => ctx.persona && p.id === ctx.persona.id),
    jo: jo, triar_professor: triar, curs: ctx.cfg.curs || '', avui: ara_().slice(0, 10), abast: ab || undefined };
}
// Validació del text dels fets: entre 20 i 3.000 caràcters, sense caràcters de control, amb lletres
function netejaFets_(t) {
  const x = String(t == null ? '' : t).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (x.length < 20) return { error: 'fets_curts' };
  if (x.length > 3000) return { error: 'fets_llargs' };
  if (!/[A-Za-zÀ-ÿ]{3,}/.test(x)) return { error: 'fets_invalids' };
  return { valor: x };
}
// PAS 181: diversos alumnes a la vegada (id_alumnes): una amonestació lleu a cadascun, amb el mateix contingut (data, fets i
// professor/a), cadascuna amb el seu codi i el seu PDF. Amb un sol alumne (id_alumne), com sempre.
const MAX_AMON_ALUMNES_ = 30;
function amonestacioNova_(ctx, req) {
  if (!potRedactar_(ctx)) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const multi = Array.isArray(req.id_alumnes);
  const idsAlu = (multi ? req.id_alumnes : [req.id_alumne]).map((x) => String(x == null ? '' : x)).filter((x, i, a) => x && a.indexOf(x) === i);
  if (idsAlu.length > MAX_AMON_ALUMNES_) return { ok: false, error: 'massa_alumnes' };
  const T = alumnesTots_(), als = idsAlu.map((id) => T.filter((x) => x.id === id)[0]);
  if (!als.length || als.some((a) => !a)) return { ok: false, error: 'alumne_invalid' };
  // Qualsevol docent pot amonestar qualsevol alumne (també fora dels grups que veu a la graella)
  const triar = pot_(ctx, 'amonestacions', 'admin');
  const idProf = triar ? String(req.id_professor || '') : (ctx.persona ? String(ctx.persona.id) : '');
  const p = llegeix_(FULL.prof).filter((x) => x.id_professor === idProf && !deBaixa_(x))[0];
  if (!p) return { ok: false, error: 'professor_invalid' };
  const avui = ara_().slice(0, 10), data = String(req.data_fets || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || isNaN(new Date(data + 'T12:00:00').getTime())) return { ok: false, error: 'data_invalida' };
  if (data > avui) return { ok: false, error: 'data_futura' };
  if (cursDeData_(data) !== String(ctx.cfg.curs || cursDeData_(avui))) return { ok: false, error: 'data_fora_curs' };
  const f = netejaFets_(req.fets);
  if (f.error) return { ok: false, error: f.error };
  const M = MODULS.amonestacions, lock = LockService.getScriptLock();
  lock.waitLock(20000);
  const fets = [];   // { o, repetida }
  try {
    const sh = fullModul_(M, campsDe_('amonestacions', true));
    const cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_);
    const ids = sh.getLastRow() > 1 ? sh.getRange(2, cap.indexOf(M.id) + 1, sh.getLastRow() - 1, 1).getDisplayValues().map((r) => Number(String(r[0]).replace(/\D/g, '')) || 0) : [];
    let seg = 1 + ids.reduce((m, n) => Math.max(m, n), 0);
    const ara = ara_();
    // Doble clic: la mateixa amonestació (alumne, professor, data i fets) en els darrers 2 minuts no es duplica
    const files = llegeixFull_(sh);
    als.forEach((a) => {
      const previ = files.filter((r) => r.id_alumne === a.id && r.id_professor === p.id_professor && r.data_fets === data && r.fets === f.valor && String(r.redactat_el) >= ara.slice(0, 14))[0];
      if (previ) { fets.push({ o: Object.assign({}, previ), repetida: true }); return; }
      const o = { data_fets: data, alumne: a.nom, nivell: a.nivell, grup: a.grup, professor: [p.cognom1, p.cognom2].filter(Boolean).join(' ') + ', ' + p.nom, fets: f.valor,
        pdf: '', curs: ctx.cfg.curs || cursDeData_(data), redactat_el: ara, id_alumne: a.id, id_professor: p.id_professor, desat_per: ctx.email };
      o[M.id] = codi_(M, seg++);
      sh.appendRow(cap.map((k) => (o[k] !== undefined ? o[k] : '')));
      historial_(ctx.email, 'amonestacio', M.full, o[M.id], a.id + ' · ' + data + (als.length > 1 ? ' · múltiple (' + als.length + ')' : ''));
      fets.push({ o: o, repetida: false });
    });
    if (fets.some((x) => !x.repetida)) marcaVersio_('amonestacions', ctx.email);
  } finally { lock.releaseLock(); }
  const fila = (x) => Object.assign({ id: x.o[M.id] }, x.o, x.repetida ? { repetida: true } : {});
  // PAS 36: el web demana el PDF a part (pdf_despres), en segon pla, perquè desar sigui immediat
  if (req.pdf_despres) {
    if (multi) return { ok: true, files: fets.map(fila), repetides: fets.filter((x) => x.repetida).length, pdf_pendent: true };
    return fets[0].repetida ? { ok: true, repetida: true, fila: fila(fets[0]) } : { ok: true, fila: fila(fets[0]), pdf_pendent: true };
  }
  // El PDF es fa després de desar: si no es pot fer (carpeta sense accés…), l'amonestació queda desada igualment
  let errPdf = '';
  fets.filter((x) => !x.repetida).forEach((x) => {
    try { x.o.pdf = creaPdfAmonestacio_(x.o, ctx.cfg); posaCampAmon_(x.o[M.id], 'pdf', x.o.pdf); } catch (e) { errPdf = String(e && e.message || e); Logger.log('PDF amonestació ' + x.o[M.id] + ': ' + errPdf); }
  });
  if (multi) return { ok: true, files: fets.map(fila), repetides: fets.filter((x) => x.repetida).length, error_pdf: errPdf || undefined };
  return fets[0].repetida ? { ok: true, repetida: true, fila: fila(fets[0]) } : { ok: true, fila: fila(fets[0]), error_pdf: errPdf || undefined };
}
function posaCampAmon_(id, clau, valor) {
  const M = MODULS.amonestacions, sh = fullModul_(M, campsDe_('amonestacions', true));
  const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_), ci = cap.indexOf(M.id), cj = cap.indexOf(clau);
  for (let i = 1; i < vals.length; i++) if (String(vals[i][ci]) === id) { sh.getRange(i + 1, cj + 1).setValues([[valor]]); return true; }
  return false;
}
// Torna a fer el PDF d'una amonestació que no en té (o el refà, des d'edició)
function amonestacioPdf_(ctx, req) {
  const M = MODULS.amonestacions, id = String(req.id || '');
  const r = llegeixFull_(fullModul_(M, campsDe_('amonestacions', true))).filter((x) => String(x[M.id]) === id)[0];
  if (!r) return { ok: false, error: 'no_existeix' };
  const propia = ctx.persona && String(r.id_professor) === String(ctx.persona.id);
  if (!pot_(ctx, 'amonestacions', 'edicio') && !(propia && potRedactar_(ctx))) return { ok: false, error: 'sense_permis' };
  if (r.pdf && !req.refes) return { ok: true, pdf: r.pdf };
  try { const url = creaPdfAmonestacio_(r, ctx.cfg); posaCampAmon_(id, 'pdf', url); marcaVersio_('amonestacions', ctx.email); return { ok: true, pdf: url }; }
  catch (e) { return { ok: false, error: 'pdf_error', detall: String(e && e.message || e).slice(0, 200) }; }
}
// PAS 36 · Execució manual (o activador cada hora amb activaPdfsPendents): fa el PDF de les amonestacions que no en tenen
// (p. ex. si es va tancar la pàgina abans que s'acabés de fer en segon pla). Com a màxim 25 per execució.
function fesPdfsPendents() {
  const cfg = llegeixConfig_(), M = MODULS.amonestacions;
  const pendents = llegeixFull_(fullModul_(M, campsDe_('amonestacions', true))).filter((r) => !r.pdf && r.id_alumne && r.desat_per !== 'importació').slice(0, 25);
  let fets = 0;
  pendents.forEach((r) => { try { posaCampAmon_(String(r[M.id]), 'pdf', creaPdfAmonestacio_(r, cfg)); fets++; } catch (e) { Logger.log('PDF ' + r[M.id] + ': ' + (e && e.message || e)); } });
  if (fets) marcaVersio_('amonestacions', 'pdf automàtic');
  Logger.log('PDF pendents: ' + pendents.length + ' · fets: ' + fets);
}
function activaPdfsPendents() {
  ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === 'fesPdfsPendents').forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('fesPdfsPendents').timeBased().everyHours(1).create();
  Logger.log('Activador creat: fesPdfsPendents cada hora.');
}
// Configuració (admin del mòdul): carpeta dels PDF i avís
function amonestacionsConfig_(ctx, req) {
  if (!pot_(ctx, 'amonestacions', 'admin')) return { ok: false, error: 'sense_permis' };
  // PAS 76: el criteri de l'avís també es canvia des de la barra del mòdul (sense la carpeta: es manté la que hi ha)
  const eso = Number(req.eso), bat = Number(req.bat), per = String(req.periode || ''), carpeta = req.carpeta === undefined ? String(ctx.cfg.carpeta_amonestacions || '').trim() : String(req.carpeta || '').trim();
  if (!(eso >= 1 && eso <= 20 && bat >= 1 && bat <= 20) || PERIODES_AMON[per] === undefined) return { ok: false, error: 'peticio_invalida' };
  if (req.carpeta === undefined) {
    [['amonestacions_avis_eso', String(Math.round(eso))], ['amonestacions_avis_bat', String(Math.round(bat))], ['amonestacions_periode', per]].forEach((kv) => posaConfig_(kv[0], kv[1]));
    historial_(ctx.email, 'config', FULL.conf, 'amonestacions', JSON.stringify({ eso: eso, bat: bat, periode: per }));
    return { ok: true, avis_amon: Object.assign(avisAmonCfg_(llegeixConfig_()), { pot_canviar: true }) };
  }
  const idC = (carpeta.match(/[-\w]{25,}/) || [''])[0];
  if (!idC) return { ok: false, error: 'carpeta_invalida' };
  try { DriveApp.getFolderById(idC).getName(); } catch (e) { return { ok: false, error: 'carpeta_sense_acces' }; }
  [['amonestacions_avis_eso', String(Math.round(eso))], ['amonestacions_avis_bat', String(Math.round(bat))], ['amonestacions_periode', per], ['carpeta_amonestacions', carpeta]].forEach((kv) => posaConfig_(kv[0], kv[1]));
  historial_(ctx.email, 'config', FULL.conf, 'amonestacions', JSON.stringify({ eso: eso, bat: bat, periode: per, carpeta: carpeta }));
  return { ok: true, avis_amon: Object.assign(avisAmonCfg_(llegeixConfig_()), { pot_canviar: true }) };
}
// ---------------------------------------------------------------------------------------------
// PAS 95 · CUA DE CORREUS. GESTIO no envia correus (no MailApp): posa cada missatge a la pestanya «correus» i la funció
// programada de Netlify (gestio-correus, cada 15 minuts) els demana, els envia per SMTP des de no-reply@ i en torna el
// resultat. El cos es fa en el moment de demanar-los (les dades de l'alumnat no es desen a la cua).
const DIES_SETMANA_ = ['diumenge', 'dilluns', 'dimarts', 'dimecres', 'dijous', 'divendres', 'dissabte'];
function encuaCorreu_(tipus, destinatari, params) {
  const sh = assegura_(FULL.correus), id = 'COR-' + Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyyMMddHHmmss') + '-' + Math.random().toString(36).slice(2, 7);
  sh.appendRow([id, ara_(), tipus, String(destinatari || '').toLowerCase(), JSON.stringify(params || {}), 'pendent', 0, '', '']);
  return id;
}
const ESPERA_ENVIANT_ = 10 * 60 * 1000;   // PAS 150: 10 minuts (abans 30)
// PAS 150 · La cua ha de respondre en pocs segons (Netlify talla la crida): les lectures dels fulls es fan un sol cop per crida
// (MEMO_FULLS_ i TR_CACHE_), els estats s'escriuen tots alhora i cada intent compta en el moment de començar (si Netlify talla la
// crida, el correu no queda «enviant» per sempre: al 3r intent passa a «error»). Estats: pendent · enviant · enviat · error ·
// omès · aturat (no s'envia mai; es pot tornar a posar pendent des de GESTIO › Administració del sistema › Correus).
const MAX_INTENTS_CORREU_ = 3;
function correusPendents_(req) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  MEMO_FULLS_ = {}; TR_CACHE_ = {};
  try {
    let nous = 0; try { nous = programaInformesAmon_(); } catch (e) { Logger.log('Informes setmanals: ' + e); }
    const sh = assegura_(FULL.correus), v = sh.getDataRange().getValues(), cap = v[0].map(norm_), c = (k) => cap.indexOf(k);
    const max = Math.max(1, Math.min(25, Number(req.max) || 15)), ara = new Date(), araT = ara_(), o = [], t0 = Date.now();
    let canvi = false;
    for (let i = 1; i < v.length && o.length < max; i++) {
      if (Date.now() - t0 > 6000) break;   // temps límit: la resta, a la propera crida
      const estat = String(v[i][c('estat')]), intents = Number(v[i][c('intents')]) || 0;
      const vell = estat === 'enviant' && (ara - new Date(String(v[i][c('enviat')]).replace(' ', 'T'))) > ESPERA_ENVIANT_;
      if (!(estat === 'pendent' || vell)) continue;
      if (intents >= MAX_INTENTS_CORREU_) { v[i][c('estat')] = 'error'; v[i][c('error')] = 'No s\'ha pogut enviar després de ' + intents + ' intents (temps esgotat)'; canvi = true; continue; }
      let m = null; try { m = missatgeCorreu_(String(v[i][c('tipus')]), JSON.parse(String(v[i][c('params')] || '{}'))); } catch (e) { m = { error: String(e && e.message || e) }; }
      canvi = true;
      if (!m || m.error) { v[i][c('estat')] = 'error'; v[i][c('error')] = m ? m.error : 'sense missatge'; continue; }
      if (m.omet) { v[i][c('estat')] = 'omès'; continue; }
      v[i][c('estat')] = 'enviant'; v[i][c('enviat')] = araT; v[i][c('intents')] = intents + 1;
      o.push({ id: String(v[i][c('id')]), a: String(v[i][c('destinatari')]), assumpte: m.assumpte, html: m.html, text: m.text });
    }
    if (canvi && v.length > 1) ['estat', 'intents', 'enviat', 'error'].forEach((k) => { const j = c(k); if (j >= 0) sh.getRange(2, j + 1, v.length - 1, 1).setValues(v.slice(1).map((r) => [r[j]])); });
    return { ok: true, correus: o, nous: nous };
  } finally { MEMO_FULLS_ = null; TR_CACHE_ = null; lock.releaseLock(); }
}
function correusResultat_(req) {
  const res = Array.isArray(req.resultats) ? req.resultats : [], per = {}; res.forEach((x) => { per[String(x.id)] = x; });
  const sh = assegura_(FULL.correus), v = sh.getDataRange().getValues(), cap = v[0].map(norm_), c = (k) => cap.indexOf(k);
  let n = 0;
  for (let i = 1; i < v.length; i++) {
    const x = per[String(v[i][c('id')])]; if (!x) continue;
    const intents = Math.max(1, Number(v[i][c('intents')]) || 0);   // PAS 150: l'intent ja s'ha comptat en començar
    v[i][c('estat')] = x.ok ? 'enviat' : intents >= MAX_INTENTS_CORREU_ ? 'error' : 'pendent'; v[i][c('intents')] = intents; v[i][c('enviat')] = ara_();
    v[i][c('error')] = x.ok ? '' : String(x.error || 'error').slice(0, 300); n++;
  }
  if (n) ['estat', 'intents', 'enviat', 'error'].forEach((k) => { const j = c(k); if (j >= 0) sh.getRange(2, j + 1, v.length - 1, 1).setValues(v.slice(1).map((r) => [r[j]])); });
  return { ok: true, actualitzats: n };
}
// PAS 150 · GESTIO › Administració del sistema › Correus (administració global): la cua, amb filtres, i «Atura» / «Torna a enviar»
function correusLlista_(ctx, req) {
  if (!ctx.global) return { ok: false, error: 'sense_permis' };
  const sh = assegura_(FULL.correus), v = sh.getDataRange().getValues(), cap = v[0].map(norm_), c = (k) => cap.indexOf(k);
  const ll = v.slice(1).map((r) => ({ id: String(r[c('id')]), creat: String(r[c('creat')] || ''), tipus: String(r[c('tipus')] || ''), destinatari: String(r[c('destinatari')] || ''),
    estat: String(r[c('estat')] || ''), intents: Number(r[c('intents')]) || 0, enviat: String(r[c('enviat')] || ''), error: String(r[c('error')] || '') })).reverse().slice(0, 2000);
  return { ok: true, correus: ll, total: v.length - 1 };
}
function correusAccio_(ctx, req) {
  if (!ctx.global) return { ok: false, error: 'sense_permis' };
  const op = String(req.operacio || ''), ids = (Array.isArray(req.ids) ? req.ids : []).map(String); if (['atura', 'reenvia'].indexOf(op) < 0 || !ids.length) return { ok: false, error: 'peticio_invalida' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = assegura_(FULL.correus), v = sh.getDataRange().getValues(), cap = v[0].map(norm_), c = (k) => cap.indexOf(k); let n = 0;
    for (let i = 1; i < v.length; i++) { if (ids.indexOf(String(v[i][c('id')])) < 0) continue; const e = String(v[i][c('estat')]);
      if (op === 'atura' && (e === 'pendent' || e === 'enviant' || e === 'error')) { v[i][c('estat')] = 'aturat'; n++; }
      if (op === 'reenvia' && e !== 'enviant') { v[i][c('estat')] = 'pendent'; v[i][c('intents')] = 0; v[i][c('error')] = ''; n++; } }
    if (n) ['estat', 'intents', 'error'].forEach((k) => { const j = c(k); sh.getRange(2, j + 1, v.length - 1, 1).setValues(v.slice(1).map((r) => [r[j]])); });
    historial_(ctx.email, 'correus_' + op, FULL.correus, '', n + ' correus');
    return Object.assign(correusLlista_(ctx, {}), { fets: n });
  } finally { lock.releaseLock(); }
}
function missatgeCorreu_(tipus, P) {
  if (tipus === 'amon_setmanal') return missatgeInformeAmon_(P);
  if (tipus === 'tr_assignacio') return missatgeTr_(P);
  if (tipus === 'tr_alumne' || tipus === 'tr_professor' || tipus === 'tr_cap') return missatgeTrFinal_(tipus, P);   // PAS 128c
  return { error: 'tipus desconegut' };
}
const htmlCorreu_ = (titol, cos) => '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#1a1a2e;max-width:760px">' +
  '<p style="margin:0 0 4px;color:#1C0CBC;font-weight:bold;font-size:12px;letter-spacing:.04em">INSTITUT JOAN MIRÓ · GESTIO</p><h2 style="margin:0 0 12px;color:#1C0CBC;font-size:19px">' + escH_(titol) + '</h2>' + cos +
  '<p style="margin-top:22px;font-size:12px;color:#666">Missatge automàtic de GESTIO enviat des d\'una adreça que no admet respostes. Si teniu cap dubte, adreceu-vos a la direcció del centre.</p></div>';
const taulaCorreu_ = (caps, files) => '<table style="border-collapse:collapse;width:100%;margin:6px 0 14px;font-size:13px"><thead><tr>' + caps.map((x) => '<th style="text-align:left;background:#1C0CBC;color:#fff;padding:5px 8px">' + escH_(x) + '</th>').join('') + '</tr></thead><tbody>' +
  files.map((f, i) => '<tr style="background:' + (i % 2 ? '#f4f5fb' : '#fff') + '">' + f.map((x) => '<td style="padding:4px 8px;border-bottom:1px solid #e1e5ee">' + escH_(x) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';

// ---------------------------------------------------------------------------------------------
// PAS 95 · AMONESTACIONS · INFORMES SETMANALS. Tres tipus: tutor/a (el seu grup-classe), coordinació de nivell (el seu nivell,
// per grup-classe) i direcció (cap d'estudis i coordinació pedagògica: tot el centre, per grup-classe). Cada informe: alumne/a,
// data en què es va redactar l'amonestació i qui la va redactar, de les amonestacions redactades els darrers 7 dies.
const INFORMES_AMON_DEFECTE = { tutor: false, coord: false, direccio: false, dia: 'divendres', hora: 14 };
// PAS 143: cada tipus de destinatari té el seu dia i la seva hora (horari: {tutor: {dia, hora}, coord: …, direccio: …}). Les
// configuracions d'abans (un sol dia i una sola hora) valen per als tres.
const ROLS_INF_AMON_ = ['tutor', 'coord', 'direccio'];
const diaInf_ = (d, def) => (DIES_SETMANA_.indexOf(d) >= 0 ? d : def), horaInf_ = (h, def) => { const n = Math.round(Number(h)); return isNaN(n) ? def : Math.max(0, Math.min(23, n)); };
function informesAmonCfg_(cfg) {
  let o = {}; try { o = JSON.parse(String((cfg || llegeixConfig_()).amonestacions_informes || '{}')) || {}; } catch (e) { o = {}; }
  const r = Object.assign({}, INFORMES_AMON_DEFECTE, o);
  r.tutor = !!r.tutor; r.coord = !!r.coord; r.direccio = !!r.direccio;
  r.dia = diaInf_(r.dia, 'divendres'); r.hora = horaInf_(r.hora, 14);
  const H = o.horari && typeof o.horari === 'object' ? o.horari : {};
  r.horari = {}; ROLS_INF_AMON_.forEach((k) => { const x = H[k] || {}; r.horari[k] = { dia: diaInf_(x.dia, r.dia), hora: horaInf_(x.hora, r.hora) }; });
  return r;
}
// Darrera setmana (dilluns) posada a la cua per a cada tipus. Abans era una sola data per als tres.
function darrersInfAmon_(cfg) {
  const v = String(cfg.amonestacions_informes_darrer || ''); let o = {};
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) ROLS_INF_AMON_.forEach((k) => { o[k] = v; }); else { try { o = JSON.parse(v || '{}') || {}; } catch (e) { o = {}; } }
  return o;
}
const esDireccioInforme_ = (c) => /^cap d.?estudis$/i.test(c) || /^coordinador\/?a? pedag[oò]gic/i.test(c) || /^coordinaci[oó] pedag[oò]gica$/i.test(c);
// Destinataris segons els càrrecs del Professorat (Tutor/a <grup>, Coordinació de nivell <nivell>, Cap d'estudis, Coordinador/a pedagògic/a)
function destinatarisInformesAmon_() {
  const o = [];
  actiusPlanificacio_().forEach((p) => {
    const email = String(p.email || '').trim().toLowerCase(); if (!email) return;
    const nom = [p.nom, p.cognom1].filter(Boolean).join(' '), grups = [], nivells = []; let dir = false;
    partsCarrec_(p.carrec).forEach((c) => {
      const t = /^tutor\/?a?\s+(.+)$/i.exec(c); if (t) grups.push(t[1].trim());
      if (esCoordNivell_(c)) NIVELLS_ESO.concat(NIVELLS_BAT).forEach((n) => { if (c.indexOf(n) >= 0 && nivells.indexOf(n) < 0) nivells.push(n); });
      if (esDireccioInforme_(c)) dir = true;
    });
    if (grups.length) o.push({ rol: 'tutor', email: email, nom: nom, grups: grups });
    if (nivells.length) o.push({ rol: 'coord', email: email, nom: nom, nivells: nivells });
    if (dir) o.push({ rol: 'direccio', email: email, nom: nom });
  });
  return o;
}
// Dilluns de la setmana d'una data AAAA-MM-DD (hora de Madrid) i dia de la setmana
const partsMadrid_ = (d) => { const t = Utilities.formatDate(d || new Date(), 'Europe/Madrid', 'yyyy-MM-dd HH'); const y = Number(t.slice(0, 4)), m = Number(t.slice(5, 7)), dd = Number(t.slice(8, 10));
  const u = new Date(Date.UTC(y, m - 1, dd)); return { data: t.slice(0, 10), hora: Number(t.slice(11, 13)), dow: u.getUTCDay(), utc: u }; };
const isoUTC_ = (u) => u.toISOString().slice(0, 10);
function encuaInformesAmon_(cfg, P, rols) {
  const C = informesAmonCfg_(cfg), fins = P.data, des = isoUTC_(new Date(P.utc.getTime() - 7 * 864e5));   // PAS 146: des del mateix dia de la setmana anterior (inclòs) fins avui
  let n = 0;
  destinatarisInformesAmon_().forEach((d) => {
    if (!C[d.rol] || (rols && rols.indexOf(d.rol) < 0)) return;   // PAS 143: només els tipus que toquen
    encuaCorreu_('amon_setmanal', d.email, { rol: d.rol, grups: d.grups || [], nivells: d.nivells || [], des: des, fins: fins, nom: d.nom }); n++;
  });
  return n;
}
function programaInformesAmon_() {
  const cfg = llegeixConfig_(), C = informesAmonCfg_(cfg);
  if (!C.tutor && !C.coord && !C.direccio) return 0;
  const P = partsMadrid_(), dilluns = isoUTC_(new Date(P.utc.getTime() - ((P.dow + 6) % 7) * 864e5)), D = darrersInfAmon_(cfg);
  // PAS 143: cada tipus, el seu dia i la seva hora
  const rols = ROLS_INF_AMON_.filter((k) => C[k] && DIES_SETMANA_[P.dow] === C.horari[k].dia && P.hora >= C.horari[k].hora && D[k] !== dilluns);
  if (!rols.length) return 0;
  rols.forEach((k) => { D[k] = dilluns; }); posaConfig_('amonestacions_informes_darrer', JSON.stringify(D));
  return encuaInformesAmon_(cfg, P, rols);
}
const grupClasseAmon_ = (r) => { const g = String(r.grup || '').trim(), n = String(r.nivell || '').trim(); return !g ? n : n && g.indexOf(n) !== 0 ? n + ' ' + g : g; };
function missatgeInformeAmon_(P) {
  const sh = fullModul_(MODULS.amonestacions, campsDe_('amonestacions', true)), files = llegeixFull_(sh);
  const dins = files.filter((r) => { const d = String(r.redactat_el || '').slice(0, 10); return d >= P.des && d <= P.fins; });
  const tg = {}; (P.grups || []).forEach((g) => { tg[normGrupAmon_(g)] = 1; });
  const sel = dins.filter((r) => P.rol === 'direccio' || (P.rol === 'coord' && (P.nivells || []).indexOf(String(r.nivell || '')) >= 0) || (P.rol === 'tutor' && (tg[normGrupAmon_(grupClasseAmon_(r))] || tg[normGrupAmon_(r.grup)])));
  const per = {}; sel.forEach((r) => { const g = grupClasseAmon_(r) || '(sense grup)'; (per[g] = per[g] || []).push(r); });
  const grups = Object.keys(per).sort((a, b) => a.localeCompare(b, 'ca', { numeric: true }));
  const abast = P.rol === 'tutor' ? (P.grups || []).join(', ') : P.rol === 'coord' ? (P.nivells || []).join(', ') : 'tot el centre';
  const titol = 'Informe setmanal d\'amonestacions · ' + abast, periode = dataCat_(P.des) + ' – ' + dataCat_(P.fins);
  let html = '<p>Amonestacions redactades del <b>' + escH_(periode) + '</b> (' + escH_(abast) + '): <b>' + sel.length + '</b>.</p>', text = titol + '\n' + periode + ': ' + sel.length + ' amonestacions.\n';
  if (!sel.length) { html += '<p>Aquesta setmana no n\'hi ha cap.</p>'; text += 'Aquesta setmana no n\'hi ha cap.\n'; }
  grups.forEach((g) => {
    const ll = per[g].sort((a, b) => String(a.alumne).localeCompare(String(b.alumne), 'ca') || String(a.redactat_el).localeCompare(String(b.redactat_el)));
    html += (P.rol !== 'tutor' || grups.length > 1 ? '<h3 style="margin:14px 0 2px;font-size:15px">' + escH_(g) + ' <span style="color:#666;font-weight:normal">(' + ll.length + ')</span></h3>' : '') +
      taulaCorreu_(['Alumne/a', 'Data de redacció', 'Professor/a que la redacta'], ll.map((r) => [r.alumne, dataCat_(r.redactat_el), r.professor]));
    text += '\n' + g + '\n' + ll.map((r) => '- ' + r.alumne + ' · ' + dataCat_(r.redactat_el) + ' · ' + r.professor).join('\n') + '\n';
  });
  return { assumpte: titol + ' (' + periode + ')', html: htmlCorreu_(titol, html), text: text };
}
function amonestacionsInformes_(ctx, req) {
  if (!pot_(ctx, 'amonestacions', 'admin')) return { ok: false, error: 'sense_permis' };
  const op = String(req.operacio || 'dades'), cfg = ctx.cfg || llegeixConfig_();
  if (op === 'desa') {
    const x = req.config || {}, H = x.horari || {}, C = { tutor: !!x.tutor, coord: !!x.coord, direccio: !!x.direccio, dia: diaInf_(x.dia, 'divendres'), hora: horaInf_(x.hora, 14), horari: {} };
    ROLS_INF_AMON_.forEach((k) => { const y = H[k] || {}; C.horari[k] = { dia: diaInf_(y.dia, C.dia), hora: horaInf_(y.hora, C.hora) }; });   // PAS 143
    posaConfig_('amonestacions_informes', JSON.stringify(C));
    historial_(ctx.email, 'amonestacions_informes', FULL.conf, 'amonestacions_informes', JSON.stringify(C));
  } else if (op === 'ara') {
    const C = informesAmonCfg_(cfg); if (!C.tutor && !C.coord && !C.direccio) return { ok: false, error: 'informes_sense_destinataris' };
    const n = encuaInformesAmon_(cfg, partsMadrid_());
    historial_(ctx.email, 'amonestacions_informes', FULL.correus, '', 'ara: ' + n + ' correus');
    return Object.assign(amonestacionsInformes_(ctx, { operacio: 'dades' }), { encuats: n });
  }
  const cfg2 = llegeixConfig_(), C = informesAmonCfg_(cfg2), D = destinatarisInformesAmon_();
  const cua = llegeixFull_(assegura_(FULL.correus)).filter((r) => r.tipus === 'amon_setmanal').slice(-60).reverse().map((r) => ({ creat: r.creat, destinatari: r.destinatari, estat: r.estat, error: r.error, enviat: r.enviat }));
  return { ok: true, config: C, darrer: '', darrers: darrersInfAmon_(cfg2), dies: DIES_SETMANA_.slice(1).concat(['diumenge']),
    destinataris: D.map((d) => ({ rol: d.rol, nom: d.nom, abast: d.rol === 'tutor' ? d.grups.join(', ') : d.rol === 'coord' ? d.nivells.join(', ') : 'tot el centre' })), cua: cua };
}
// ---------------------------------------------------------------------------------------------
// PAS 95 · TREBALL DE RECERCA (mòdul «treball_recerca», categoria Alumnat). Cinc fases: 1) assignació de l'alumnat de 1r de
// batxillerat a una especialitat i a un docent, 2) seguiment, 3) memòria, 4) defensa oral i 5) resultats. Ara: fase 1.
// Gestors (edició del mòdul: coordinació de batxillerat i direcció): quotes per especialitat (vist-i-plau), importació de
// preferències (formulari) i notes del 1r trimestre, assignació automàtica (per ordre de nota, segons les preferències i
// les places) i manual, data límit per als departaments, bloqueig, tancament i vist-i-plau de cada departament/àmbit.
// Caps de departament/àmbit: associen l'alumnat de les especialitats del seu departament al seu professorat (Desa / Tanca /
// Reobre). Professorat (consulta): veu les associacions amb vist-i-plau i rep un correu amb el seu alumnat.
// L'alumnat i les dades del TR van a ijm_alumnat_db (pestanya «tr_alumnes»); l'estat del procés (sense dades de l'alumnat),
// a config › tr_estat.
// PAS 128c: + tema, professor contactat i correu de l'alumne/a (del full de preferències)
const CAP_TR = ['id_alumne', 'alumne', 'grup', 'nota', 'pref1', 'pref2', 'pref3', 'pref4', 'pref5', 'especialitat', 'tipus', 'motiu', 'id_professor', 'data', 'desat_per', 'tema', 'contactat', 'email'];
const TR_ALIES = { psicopedagogia: 'Orientació', psicologia: 'Orientació', 'psicologia i pedagogia': 'Orientació', pedagogia: 'Orientació', orientacio: 'Orientació',
  'biologia geologia': 'Biologia', 'biologia i geologia': 'Biologia', biologia: 'Biologia', 'fisica quimica': 'Física i Química', 'fisica i quimica': 'Física i Química',
  socials: 'Història', historia: 'Història', 'geografia i historia': 'Història', llati: 'Clàssiques', grec: 'Clàssiques', classiques: 'Clàssiques' };
// Text d'una preferència del formulari → especialitat de GESTIO (o '' si no es reconeix)
function espTr_(v) {
  let k = normCap_(v).replace(/\bargo\b.*$/, '').replace(/\s*\d+\s*$/, '').trim();
  if (!k) return '';
  return ESPECIALITATS.filter((x) => normCap_(x) === k)[0] || TR_ALIES[k] || ESPECIALITAT_ALIES[k] || '';
}
const fullTr_ = () => {
  const ss = ssAlumnat_(); let sh = ss.getSheetByName('tr_alumnes');
  if (!sh) { sh = ss.insertSheet('tr_alumnes'); sh.getRange(1, 1, sh.getMaxRows(), CAP_TR.length).setNumberFormat('@'); sh.getRange(1, 1, 1, CAP_TR.length).setValues([CAP_TR]).setFontWeight('bold'); sh.setFrozenRows(1); }
  else if (sh.getLastColumn() < CAP_TR.length) sh.getRange(1, 1, 1, CAP_TR.length).setValues([CAP_TR]).setFontWeight('bold');   // PAS 128c: columnes noves al final
  return sh;
};
function trEstat_(cfg) {
  let E = {}; try { E = JSON.parse(String((cfg || llegeixConfig_()).tr_estat || '{}')) || {}; } catch (e) { E = {}; }
  E = Object.assign({ curs: '', quotes: {}, calcul: null, quotes_vistiplau: null, assignacio: null, publicada: false, data_limit: '', deps: {}, fonts: {}, extra: [], exclosos: [] }, E);
  // PAS 103: excepcions (només els identificadors de l'alumnat): alumnat de 2n BAT afegit a mà i alumnat de 1r BAT retirat
  if (!Array.isArray(E.extra)) E.extra = []; if (!Array.isArray(E.exclosos)) E.exclosos = [];
  return E;
}
const desaTrEstat_ = (E) => posaConfig_('tr_estat', JSON.stringify(E));
// Alumnat de 1r de batxillerat (sense baixes) amb les dades del TR desades
// PAS 103 · Excepcions (config › tr_estat): «extra» = alumnat de 2n BAT afegit a mà (forma part del procés com si fos de 1r) i
// «exclosos» = alumnat de 1r BAT retirat del procés (es manté a la llista amb exclos = true perquè no es perdin les seves dades,
// però no compta enlloc: quotes, importació, assignació, departaments, consulta ni correus). Vegeu actiusTr_.
function alumnesTr_(E) {
  E = E || trEstat_(); const extra = {}, excl = {}; E.extra.forEach((id) => { extra[String(id)] = 1; }); E.exclosos.forEach((id) => { excl[String(id)] = 1; });
  const bat = llegeixFull_(ssAlumnat_().getSheetByName(FULL.bat)).filter((r) => (r.nivell === '1r BAT' || r.nivell === '2n BAT' && extra[String(r.id_alumne)]) && norm_(r.estat) !== 'baixa' && r.id_alumne);
  const desats = {}; llegeixFull_(fullTr_()).forEach((r) => { if (r.id_alumne) desats[r.id_alumne] = r; });
  return bat.map((a) => {
    const d = desats[a.id_alumne] || {};
    return { id: String(a.id_alumne), alumne: [a.cognom1, a.cognom2].filter(Boolean).join(' ') + ', ' + a.nom, nom: a.nom, cognom1: a.cognom1, cognom2: a.cognom2, grup: a.grup_actual || '',
      nota: d.nota === '' || d.nota == null ? null : Number(String(d.nota).replace(',', '.')), prefs: [d.pref1, d.pref2, d.pref3, d.pref4, d.pref5].map((x) => String(x || '')).filter(Boolean),
      especialitat: String(d.especialitat || ''), tipus: String(d.tipus || ''), motiu: String(d.motiu || ''), id_professor: String(d.id_professor || ''),
      tema: String(d.tema || ''), contactat: String(d.contactat || ''), email: String(a.email || d.email || '').trim().toLowerCase(),   // PAS 128c · PAS 129: el correu, el de l'Alumnat Batxillerat (si no n'hi ha, el de la importació)
      nivell: a.nivell, extra: !!extra[String(a.id_alumne)], exclos: a.nivell === '1r BAT' && !!excl[String(a.id_alumne)] };   // PAS 103
  }).sort((x, y) => String(x.grup).localeCompare(String(y.grup), 'ca') || normNom_(x.alumne).localeCompare(normNom_(y.alumne), 'ca'));
}
const actiusTr_ = (ll) => ll.filter((a) => !a.exclos);   // PAS 103: l'alumnat que fa el TR (sense els retirats)
// Candidats a afegir a mà (PAS 103): alumnat de 2n BAT, sense baixes, que encara no hi és
function candidatsTr_(E) {
  const ja = {}; E.extra.forEach((id) => { ja[String(id)] = 1; });
  return llegeixFull_(ssAlumnat_().getSheetByName(FULL.bat)).filter((r) => r.nivell === '2n BAT' && norm_(r.estat) !== 'baixa' && r.id_alumne && !ja[String(r.id_alumne)])
    .map((a) => ({ id: String(a.id_alumne), alumne: [a.cognom1, a.cognom2].filter(Boolean).join(' ') + ', ' + a.nom, grup: a.grup_actual || '' }))
    .sort((x, y) => String(x.grup).localeCompare(String(y.grup), 'ca') || normNom_(x.alumne).localeCompare(normNom_(y.alumne), 'ca'));
}
function escriuTr_(ll, email) {
  const sh = fullTr_(), ara = ara_();
  const files = ll.map((a) => [a.id, a.alumne, a.grup, a.nota == null || isNaN(a.nota) ? '' : String(a.nota)].concat([0, 1, 2, 3, 4].map((i) => a.prefs[i] || ''), [a.especialitat, a.tipus, a.motiu, a.id_professor, ara, email, a.tema || '', a.contactat || '', a.email || '']));
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, CAP_TR.length).clearContent();
  if (files.length) sh.getRange(2, 1, files.length, CAP_TR.length).setNumberFormat('@').setValues(files.map((f) => f.map((x) => String(x == null ? '' : x))));
}
// PAS 129 · Camp «email» de l'Alumnat Batxillerat: si encara no hi és (cal «configura» per a la resta de camps nous), s'hi afegeix
// sol (definició del camp i columna del full). Després s'omple el correu de l'alumnat que encara no en té (mai no es
// sobreescriu el que hi ha: el pot haver revisat o corregit l'administració). Torna {posats, ja, buits}.
function asseguraEmailBat_() {
  if (llegeix_(FULL.camps).some((c) => c.modul === 'batxillerat') && !llegeix_(FULL.camps).some((c) => c.modul === 'batxillerat' && c.clau === 'email')) sincronitzaCamps_('batxillerat', CAMPS_BATXILLERAT);
  return fullModul_(MODULS.batxillerat, campsDe_('batxillerat', true));
}
function omplCorreusBat_(correus, email) {
  const ids = Object.keys(correus || {}); if (!ids.length) return { posats: 0, ja: 0 };
  const sh = asseguraEmailBat_(), v = sh.getDataRange().getValues(), cap = v[0].map(norm_), iId = cap.indexOf('id_alumne'), iM = cap.indexOf('email');
  if (iId < 0 || iM < 0 || v.length < 2) return { posats: 0, ja: 0 };
  const col = v.slice(1).map((r) => [String(r[iM] == null ? '' : r[iM])]); let posats = 0, ja = 0;
  v.slice(1).forEach((r, i) => { const m = correus[String(r[iId])]; if (!m) return; if (col[i][0].trim()) { ja++; return; } col[i][0] = m; posats++; });
  if (posats) { sh.getRange(2, iM + 1, col.length, 1).setNumberFormat('@').setValues(col); historial_(email, 'batxillerat', FULL.bat, 'email', 'importació del TR: ' + posats + ' correus'); }
  return { posats: posats, ja: ja };
}
// Professorat actiu per especialitat (Psicologia = Orientació)
function professoratTr_() {
  const per = {}; actiusPlanificacio_().forEach((p) => { const e = String(p.especialitat || ''); if (ESPECIALITATS.indexOf(e) < 0) return;
    (per[e] = per[e] || []).push({ id: p.id_professor, nom: [p.cognom1, p.cognom2].filter(Boolean).join(' ') + ', ' + p.nom, especialitat: e, email: String(p.email || '').toLowerCase(),
      factor: FACTOR_JORNADA[String(p.jornada || '').trim()] || (/^(1\/2|½|mitja)/i.test(String(p.jornada || '')) ? 0.5 : /^(2\/3|⅔)/.test(String(p.jornada || '')) ? 2 / 3 : 1) }); });   // PAS 96: jornada
  Object.keys(per).forEach((e) => per[e].sort((a, b) => normNom_(a.nom).localeCompare(normNom_(b.nom), 'ca')));
  return per;
}
// Quotes: alumnat / professorat actiu × professorat de l'especialitat; les fraccions s'arrodoneixen cap amunt primer a les
// especialitats amb més professorat (a igualtat, la fracció més gran) fins que la suma és l'alumnat total
// PAS 96: el professorat compta segons la jornada (sencera 1, ⅔ de jornada 0,67, mitja jornada 0,5)
const eqTr_ = (ll) => ll.reduce((t, p) => t + (p.factor == null ? 1 : p.factor), 0);
function calculaQuotesTr_(N, prof) {
  const esps = Object.keys(prof), P = esps.reduce((t, e) => t + eqTr_(prof[e]), 0), o = {};
  if (!P) return { quotes: o, ratio: 0, professorat: 0 };
  const r = N / P, ex = {}; let suma = 0;
  esps.forEach((e) => { ex[e] = r * eqTr_(prof[e]); o[e] = Math.floor(ex[e]); suma += o[e]; });
  esps.slice().sort((a, b) => eqTr_(prof[b]) - eqTr_(prof[a]) || (ex[b] - o[b]) - (ex[a] - o[a]) || a.localeCompare(b, 'ca')).slice(0, Math.max(0, N - suma)).forEach((e) => { o[e]++; });
  return { quotes: o, ratio: Math.round(r * 1000) / 1000, professorat: Math.round(P * 100) / 100, exactes: Object.keys(ex).reduce((m, e) => { m[e] = Math.round(ex[e] * 100) / 100; return m; }, {}) };
}
// Assignació automàtica: per ordre de nota (sense nota, al final), la primera preferència amb places; les manuals es mantenen
function assignaTr_(ll, quotes) {
  const usats = {}; ll.forEach((a) => { if (a.tipus === 'manual' && a.especialitat) usats[a.especialitat] = (usats[a.especialitat] || 0) + 1; });
  const ordre = ll.filter((a) => a.tipus !== 'manual').sort((x, y) => (y.nota == null ? -1 : y.nota) - (x.nota == null ? -1 : x.nota) || normNom_(x.alumne).localeCompare(normNom_(y.alumne), 'ca'));
  ordre.forEach((a) => {
    const abans = a.especialitat; a.especialitat = ''; a.tipus = ''; a.motiu = '';
    const lliure = a.prefs.filter((e) => (quotes[e] || 0) > (usats[e] || 0))[0];
    if (lliure) { a.especialitat = lliure; a.tipus = 'auto'; usats[lliure] = (usats[lliure] || 0) + 1; } else a.motiu = a.prefs.length ? 'preferències plenes' : 'sense preferències';
    if (a.especialitat !== abans) a.id_professor = '';
  });
  return ll;
}
// Llegeix un full de càlcul (URL o ID; amb «gid» a l'URL, aquella pestanya) → {cap: [normalitzats], files}
function llegeixFontTr_(url) {
  const id = (String(url || '').match(/[-\w]{25,}/) || [''])[0]; if (!id) return null;
  let ss; try { ss = SpreadsheetApp.openById(id); } catch (e) { return null; }
  const gid = (/[#&?]gid=(\d+)/.exec(String(url)) || [])[1], fulls = ss.getSheets();
  const sh = (gid && fulls.filter((f) => String(f.getSheetId()) === gid)[0]) || fulls[0];
  const v = sh.getDataRange().getDisplayValues(); if (v.length < 2) return { cap: [], files: [] };
  return { cap: v[0].map(normCap_), files: v.slice(1) };
}
const clauNomTr_ = (t) => normCap_(t).split(' ').filter(Boolean).sort().join(' ');
// Índex de l'alumnat per conjunt de paraules del nom (nom + cognoms, en qualsevol ordre; també sense el 2n cognom)
function indexTr_(ll) { const ix = {}; ll.forEach((a) => { [[a.nom, a.cognom1, a.cognom2], [a.nom, a.cognom1]].forEach((p) => { const k = clauNomTr_(p.filter(Boolean).join(' ')); if (k && !ix[k]) ix[k] = a; }); }); return ix; }
// PAS 129 · Dos tipus d'importació: «incremental» (per defecte) només posa les dades que encara no hi són (no toca res del que
// ja hi ha: preferències, tema, professor contactat, correu o nota) i «completa» ho reescriu tot: primer es buiden aquestes
// dades de tot l'alumnat del procés i després s'omplen amb les del full. L'especialitat assignada i el professor/a no es toquen mai.
function importaTr_(ll, tipus, F, mode) {
  const completa = mode === 'completa';
  const c = F.cap, troba = (re) => c.findIndex((x) => re.test(x));
  const iNom = c.indexOf('nom'), i1 = troba(/^(1r|primer) cognom|^cognom 1$|^cognom1$/), i2 = troba(/^(2n|segon) cognom|^cognom 2$|^cognom2$/), iTot = troba(/^(alumne|alumna|alumne a|nom i cognoms|cognoms i nom|nom complet|cognoms nom|nom alumne)/);
  const ordinal = (x) => { const m = /\b(1|2|3|4|5)(r|n|t|e)?\b.*(ambit|especialitat|preferencia)|(ambit|especialitat|preferencia)\s*(1|2|3|4|5)\b/.exec(x); return m ? Number(m[1] || m[5]) : 0; };
  const iPref = [1, 2, 3, 4, 5].map((n) => c.findIndex((x) => ordinal(x) === n)), iNota = troba(/mitjana|^nota/);
  // PAS 128c: tema («Tens algun tema pensat?…»), professor contactat («Pel TR, t'has posat en contacte amb algun professor/a?») i
  // correu de l'alumne/a (el que recull el formulari; només del domini del centre)
  // PAS 130: el professor contactat és el NOM («En cas afirmatiu, escriu el nom del professor/a»), no el sí/no de «Pel TR, t'has posat
  // en contacte…». Només si el formulari no té la columna del nom es fa servir la del sí/no (com abans).
  const iNomCont = troba(/en cas afirmatiu.*nom del professor/), iSiNo = troba(/posat en contacte amb algun professor/);
  const iTema = troba(/tens algun tema pensat/), iCont = iNomCont >= 0 ? iNomCont : iSiNo, iMail = troba(/^adreca (de )?correu|^adreca electronica|^correu electronic|^email/);
  if ((iNom < 0 || i1 < 0) && iTot < 0) return { error: 'tr_full_sense_columnes' };
  if (tipus === 'preferencies' ? iPref[0] < 0 : iNota < 0) return { error: 'tr_full_sense_columnes' };
  const ix = indexTr_(ll), noTrobats = [], dubtes = {}, correus = {}; let n = 0, nous = 0;
  if (completa) ll.forEach((a) => { if (tipus === 'preferencies') { a.prefs = []; a.tema = ''; a.contactat = ''; } else a.nota = null; });
  // PAS 130: un «sí»/«no» desat al professor contactat (importacions anteriors) compta com a buit: el substitueix el nom
  const buit = (k, x) => x == null || x === '' || (Array.isArray(x) && !x.length) || (k === 'contactat' && iNomCont >= 0 && /^(s[ií]|no)\.?$/i.test(String(x).trim()));
  const posa = (a, k, v) => { if (v == null || v === '' || (Array.isArray(v) && !v.length)) return; const ara = a[k];
    if (!completa && !buit(k, ara)) return;   // incremental: el que ja hi és no es toca
    if (JSON.stringify(ara) !== JSON.stringify(v)) nous++; a[k] = v; };
  F.files.forEach((f) => {
    const nomTot = iTot >= 0 && !(iNom >= 0 && f[iNom]) ? f[iTot] : [f[iNom], f[i1], i2 >= 0 ? f[i2] : ''].filter(Boolean).join(' ');
    if (!String(nomTot).trim()) return;
    const a = ix[clauNomTr_(nomTot)] || ix[clauNomTr_([f[iNom], f[i1]].filter(Boolean).join(' '))];
    if (!a) { noTrobats.push(String(nomTot).trim()); return; }
    if (tipus === 'preferencies') {
      const p = []; iPref.forEach((i) => { if (i < 0) return; const t = f[i], e = espTr_(t); if (!String(t || '').trim()) return; if (!e) { dubtes[String(t).trim()] = 1; return; } if (p.indexOf(e) < 0) p.push(e); });
      posa(a, 'prefs', p.slice(0, 5));
      if (iTema >= 0) posa(a, 'tema', String(f[iTema] || '').trim().slice(0, 2000));
      if (iCont >= 0) { const c = String(f[iCont] || '').trim().slice(0, 300);
        if (c) posa(a, 'contactat', c); else if (iNomCont >= 0 && buit('contactat', a.contactat) && a.contactat) { a.contactat = ''; nous++; } }   // PAS 130: el «sí»/«no» antic sense nom, fora
      // PAS 129: el correu va a l'Alumnat Batxillerat (camp email; vegeu omplCorreusBat_), només si és del domini del centre
      if (iMail >= 0) { const m = String(f[iMail] || '').trim().toLowerCase(); if (/^[^\s@]+@([a-z0-9-]+\.)*institutjoanmiro\.cat$/.test(m)) correus[a.id] = m; }
    } else { const t = String(f[iNota] || '').trim(), v = Number(t.replace(',', '.')); if (t !== '' && !isNaN(v)) posa(a, 'nota', v); }
    n++;
  });
  return { trobats: n, nous: nous, mode: completa ? 'completa' : 'incremental', correus: correus, no_trobats: noTrobats.slice(0, 200), dubtes: Object.keys(dubtes).slice(0, 50) };
}
const avuiTr_ = () => partsMadrid_().data;
function depsAmbEsp_() { const o = {}; departaments_().forEach((d) => { d.especialitats.forEach((e) => { o[e] = d; }); }); return o; }
function treballRecercaDades_(ctx) {
  if (!pot_(ctx, 'treball_recerca', 'consulta')) return { ok: false, error: 'sense_permis' };
  const cfg = ctx.cfg || llegeixConfig_(), E = trEstat_(cfg);
  const gestor = pot_(ctx, 'treball_recerca', 'edicio'), jo = ctx.persona ? String(ctx.persona.id) : '';
  const deps = departaments_(), PR = professoratTr_(), tots = alumnesTr_(E), ll = actiusTr_(tots), avui = avuiTr_();
  const meus = deps.filter((d) => d.cap && d.cap === jo).map((d) => d.id);
  const noms = {}, mails = {}; Object.keys(PR).forEach((e) => PR[e].forEach((p) => { noms[p.id] = p.nom; mails[p.id] = p.email; }));
  const espDep = {}; deps.forEach((d) => d.especialitats.forEach((e) => { espDep[e] = d.id; }));
  const estatDep = (id) => Object.assign({ estat: E.publicada ? 'obert' : 'pendent', bloquejat: false, vistiplau: null, tancat: null }, E.deps[id] || {});
  const ass = {}; ll.forEach((a) => { if (a.especialitat) ass[a.especialitat] = (ass[a.especialitat] || 0) + 1; });
  const esps = Object.keys(PR).concat(Object.keys(E.quotes || {})).filter((e, i, a) => a.indexOf(e) === i).sort((a, b) => a.localeCompare(b, 'ca'));
  const quotes = esps.map((e) => ({ especialitat: e, professorat: (PR[e] || []).length, equivalent: Math.round(eqTr_(PR[e] || []) * 100) / 100, calcul: E.calcul && E.calcul.exactes ? E.calcul.exactes[e] || 0 : null, quota: Number((E.quotes || {})[e] || 0), assignats: ass[e] || 0, departament: espDep[e] || '' }));
  const visible = (a) => {
    if (gestor) return true;
    const d = espDep[a.especialitat]; if (!a.especialitat || !d) return false;
    if (meus.indexOf(d) >= 0 && E.publicada) return true;
    return !!estatDep(d).vistiplau;
  };
  const alumnes = ll.filter(visible).map((a) => {
    const o = { id: a.id, alumne: a.alumne, grup: a.grup, especialitat: a.especialitat, id_professor: a.id_professor, professor: noms[a.id_professor] || '', departament: espDep[a.especialitat] || '', extra: a.extra };
    if (gestor || meus.indexOf(espDep[a.especialitat]) >= 0) Object.assign(o, { tema: a.tema, contactat: a.contactat });   // PAS 128c: per associar-los
    if (gestor) o.te_email = !!a.email;
    // PAS 149: els correus (alumne/a i tutor/a), només de les associacions amb vist-i-plau (les dels informes d'Assignacions)
    if (a.id_professor && (gestor || estatDep(espDep[a.especialitat]).vistiplau)) Object.assign(o, { email_alumne: a.email || '', email_professor: mails[a.id_professor] || '' });
    if (gestor) Object.assign(o, { nota: a.nota, prefs: a.prefs, tipus: a.tipus, motiu: a.motiu });
    return o;
  });
  // PAS 103: excepcions, només per a la coordinació (gestors)
  const exclosos = gestor ? tots.filter((a) => a.exclos).map((a) => ({ id: a.id, alumne: a.alumne, grup: a.grup })) : [];
  const candidats = gestor ? candidatsTr_(E) : [];
  const depsO = deps.map((d) => ({ id: d.id, nom: d.nom, especialitats: d.especialitats, cap: d.cap, cap_nom: noms[d.cap] || '', estat: estatDep(d.id),
    professorat: gestor || meus.indexOf(d.id) >= 0 ? d.especialitats.reduce((t, e) => t.concat((PR[e] || []).map((p) => ({ id: p.id, nom: p.nom, especialitat: p.especialitat }))), []) : [],
    alumnes: ll.filter((a) => espDep[a.especialitat] === d.id).length, associats: ll.filter((a) => espDep[a.especialitat] === d.id && a.id_professor).length,
    quota: d.especialitats.reduce((t, e) => t + Number((E.quotes || {})[e] || 0), 0) }));   // PAS 128c
  return { ok: true, nivell: ctx.nivell('treball_recerca'), obert: obert_(ctx), gestor: gestor, jo: jo, meus: meus, avui: avui,
    estat: { curs: E.curs, quotes_vistiplau: E.quotes_vistiplau, assignacio: E.assignacio, publicada: E.publicada, data_limit: E.data_limit, calcul: E.calcul ? { ratio: E.calcul.ratio, alumnes: E.calcul.alumnes, professorat: E.calcul.professorat } : null, fonts: gestor ? E.fonts : {}, correus_finals: gestor ? (E.correus_finals || {}) : {} },
    total_alumnes: ll.length, extra: ll.filter((a) => a.extra).length, quotes: quotes, alumnes: alumnes, departaments: depsO, especialitats: ESPECIALITATS, exclosos: exclosos, candidats_2bat: candidats };
}
function treballRecercaAccio_(ctx, req) {
  if (!pot_(ctx, 'treball_recerca', 'consulta')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const op = String(req.operacio || ''), gestor = pot_(ctx, 'treball_recerca', 'edicio'), jo = ctx.persona ? String(ctx.persona.id) : '';
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const cfg = llegeixConfig_(), E = trEstat_(cfg), avui = avuiTr_();
    const nomesGestor = ['quotes_calcula', 'quotes_desa', 'quotes_vistiplau', 'quotes_treu_vistiplau', 'importa', 'assigna_auto', 'assigna_desa', 'publica', 'dep_bloqueja', 'dep_desbloqueja', 'dep_vistiplau', 'dep_treu_vistiplau',
      'afegeix_2bat', 'treu_2bat', 'retira', 'reincorpora', 'correus_finals'];   // PAS 103 · PAS 128c
    if (nomesGestor.indexOf(op) >= 0 && !gestor) return { ok: false, error: 'sense_permis' };
    const desa = (det) => { desaTrEstat_(E); historial_(ctx.email, 'treball_recerca', 'tr_alumnes', op, det || ''); return treballRecercaDades_(Object.assign({}, ctx, { cfg: llegeixConfig_() })); };
    if (op === 'quotes_calcula' || op === 'quotes_desa') {
      if (E.quotes_vistiplau) return { ok: false, error: 'tr_estat_invalid' };
      const ll = actiusTr_(alumnesTr_(E)); if (!ll.length) return { ok: false, error: 'tr_sense_alumnat' };
      const PR = professoratTr_(), C = calculaQuotesTr_(ll.length, PR);
      E.calcul = { ratio: C.ratio, alumnes: ll.length, professorat: C.professorat, exactes: C.exactes, data: ara_() };
      if (op === 'quotes_calcula') E.quotes = C.quotes;
      else { const q = {}; Object.keys(req.quotes || {}).forEach((e) => { if (ESPECIALITATS.indexOf(e) >= 0) q[e] = Math.max(0, Math.min(200, Math.round(Number(req.quotes[e]) || 0))); }); E.quotes = q; }
      E.curs = String(cfg.curs || '');
      return desa(JSON.stringify(E.quotes));
    }
    if (op === 'quotes_vistiplau') { if (!Object.keys(E.quotes || {}).length) return { ok: false, error: 'tr_estat_invalid' }; E.quotes_vistiplau = { qui: ctx.email, quan: ara_() }; return desa(); }
    if (op === 'quotes_treu_vistiplau') { if (E.publicada) return { ok: false, error: 'tr_estat_invalid' }; E.quotes_vistiplau = null; return desa(); }
    if (op === 'importa') {
      // PAS 129: també quan l'associació ja és oberta als departaments (l'especialitat i el professor/a no es toquen mai)
      const tipus = req.tipus === 'notes' ? 'notes' : 'preferencies', F = llegeixFontTr_(req.url), mode = req.mode === 'completa' ? 'completa' : 'incremental';
      if (!F) return { ok: false, error: 'tr_full_inaccessible' };
      const tots = alumnesTr_(E), ll = actiusTr_(tots); if (!ll.length) return { ok: false, error: 'tr_sense_alumnat' };
      const r = importaTr_(ll, tipus, F, mode); if (r.error) return { ok: false, error: r.error };
      escriuTr_(tots, ctx.email); E.fonts[tipus] = String(req.url || '').slice(0, 300);
      const correus = r.correus; delete r.correus;
      r.correus_bat = tipus === 'preferencies' ? omplCorreusBat_(correus, ctx.email) : null;   // PAS 129
      return Object.assign(desa(tipus + ' (' + mode + '): ' + r.trobats + ' · noves dades: ' + r.nous), { importacio: Object.assign({ tipus: tipus }, r) });
    }
    if (op === 'assigna_auto') {
      if (!E.quotes_vistiplau) return { ok: false, error: 'tr_quotes_sense_vistiplau' };
      if (E.publicada) return { ok: false, error: 'tr_estat_invalid' };
      const tots = alumnesTr_(E), ll = assignaTr_(actiusTr_(tots), E.quotes || {}); escriuTr_(tots, ctx.email);
      E.assignacio = { quan: ara_(), qui: ctx.email, sense: ll.filter((a) => !a.especialitat).length };
      return desa('sense assignar: ' + E.assignacio.sense);
    }
    if (op === 'assigna_desa') {
      const ll = alumnesTr_(E), per = {}; actiusTr_(ll).forEach((a) => { per[a.id] = a; });
      const D = depsAmbEsp_(), bloc = (e) => { const d = D[e]; if (!d || !E.publicada) return false; const s = E.deps[d.id] || {}; return s.estat === 'tancat' || s.bloquejat || !!s.vistiplau; };
      const err = [];
      let malNota = 0;
      (Array.isArray(req.canvis) ? req.canvis : []).forEach((c) => {
        const a = per[String(c.id)], e = String(c.especialitat || ''); if (!a) return;
        // PAS 104: la nota i les preferències també es poden corregir a mà (després d'importar-les)
        if (Object.prototype.hasOwnProperty.call(c, 'nota')) { const t = String(c.nota == null ? '' : c.nota).trim().replace(',', '.'), v = Number(t);
          if (t === '') a.nota = null; else if (isNaN(v) || v < 0 || v > 10) malNota++; else a.nota = Math.round(v * 100) / 100; }
        if (Array.isArray(c.prefs)) a.prefs = c.prefs.map(String).filter((x, i, l) => ESPECIALITATS.indexOf(x) >= 0 && l.indexOf(x) === i).slice(0, 5);
        // PAS 131: el tema i el professor contactat també es poden escriure o corregir a mà (també amb l'associació oberta)
        if (Object.prototype.hasOwnProperty.call(c, 'tema')) a.tema = String(c.tema == null ? '' : c.tema).trim().slice(0, 2000);
        if (Object.prototype.hasOwnProperty.call(c, 'contactat')) a.contactat = String(c.contactat == null ? '' : c.contactat).trim().slice(0, 300);
        if (!Object.prototype.hasOwnProperty.call(c, 'especialitat')) return;
        if (e && ESPECIALITATS.indexOf(e) < 0) return;
        if (e === a.especialitat) return;
        if (bloc(a.especialitat) || bloc(e)) { err.push(a.alumne); return; }
        a.especialitat = e; a.tipus = e ? 'manual' : ''; a.motiu = e ? '' : 'sense assignar'; a.id_professor = '';
      });
      if (malNota) return { ok: false, error: 'tr_nota_invalida' };
      if (err.length) return { ok: false, error: 'tr_departament_tancat', errors: err };
      escriuTr_(ll, ctx.email); return desa('manuals');
    }
    // PAS 103 · Excepcions: afegir a mà un alumne/a de 2n BAT, treure'l, retirar un alumne/a de 1r BAT i reincorporar-lo
    if (op === 'afegeix_2bat' || op === 'treu_2bat' || op === 'retira' || op === 'reincorpora') {
      const id = String(req.id || ''), tots = alumnesTr_(E), a = tots.filter((x) => x.id === id)[0];
      const D = depsAmbEsp_(), bloc = (e) => { const d = D[e]; if (!d || !E.publicada) return false; const s = E.deps[d.id] || {}; return s.estat === 'tancat' || s.bloquejat || !!s.vistiplau; };
      if (op === 'afegeix_2bat') {
        if (!candidatsTr_(E).some((x) => x.id === id)) return { ok: false, error: 'tr_alumne_invalid' };
        E.extra.push(id); return desa('afegeix 2n BAT ' + id);
      }
      if (!a) return { ok: false, error: 'tr_alumne_invalid' };
      if (op === 'treu_2bat' || op === 'retira') {
        if (op === 'treu_2bat' ? !a.extra : a.nivell !== '1r BAT' || a.exclos) return { ok: false, error: 'tr_alumne_invalid' };
        if (a.especialitat && bloc(a.especialitat)) return { ok: false, error: 'tr_departament_tancat', errors: [a.alumne] };
        a.especialitat = ''; a.tipus = ''; a.id_professor = ''; a.motiu = op === 'retira' ? 'retirat del TR' : '';
        if (op === 'treu_2bat') { E.extra = E.extra.filter((x) => String(x) !== id); escriuTr_(tots.filter((x) => x.id !== id), ctx.email); }
        else { E.exclosos.push(id); escriuTr_(tots, ctx.email); }
        return desa(op + ' ' + id);
      }
      if (!a.exclos) return { ok: false, error: 'tr_alumne_invalid' };
      E.exclosos = E.exclosos.filter((x) => String(x) !== id); a.motiu = 'sense assignar'; escriuTr_(tots, ctx.email);
      return desa('reincorpora ' + id);
    }
    // PAS 128c · Correus finals (acció manual de la coordinació): a l'alumnat (el seu professor/a amb el correu del centre), al
    // professorat (el seu alumnat amb el tema i el correu) i als caps (l'associació completa amb els correus de l'alumnat). Només
    // dels departaments/àmbits amb vist-i-plau. El cos es fa en el moment d'enviar-lo (a la cua no hi ha dades de l'alumnat).
    if (op === 'correus_finals') {
      const qui = String(req.qui || ''); if (['alumnat', 'professorat', 'caps'].indexOf(qui) < 0) return { ok: false, error: 'peticio_invalida' };
      const deps = departaments_().filter((d) => (E.deps[d.id] || {}).vistiplau); if (!deps.length) return { ok: false, error: 'tr_sense_vistiplau' };
      const PR = professoratTr_(), mails = {}; Object.keys(PR).forEach((e) => PR[e].forEach((p) => { mails[p.id] = p.email; }));
      const espOk = {}; deps.forEach((d) => d.especialitats.forEach((e) => { espOk[e] = d; }));
      const ll = actiusTr_(alumnesTr_(E)).filter((a) => a.id_professor && espOk[a.especialitat]);
      const domini = (m) => /@([a-z0-9-]+\.)*institutjoanmiro\.cat$/.test(String(m || ''));
      let n = 0, sense = 0;
      if (qui === 'alumnat') ll.forEach((a) => { if (domini(a.email)) { encuaCorreu_('tr_alumne', a.email, { id: a.id }); n++; } else sense++; });
      if (qui === 'professorat') Object.keys(ll.reduce((o, a) => { o[a.id_professor] = 1; return o; }, {})).forEach((id) => { if (domini(mails[id])) { encuaCorreu_('tr_professor', mails[id], { id_professor: id }); n++; } else sense++; });
      if (qui === 'caps') deps.forEach((d) => { if (d.cap && domini(mails[d.cap])) { encuaCorreu_('tr_cap', mails[d.cap], { dep: d.id }); n++; } else sense++; });
      E.correus_finals = Object.assign({}, E.correus_finals || {}); E.correus_finals[qui] = { quan: ara_(), qui: ctx.email, n: n, sense: sense };
      return Object.assign(desa(qui + ': ' + n + ' correus'), { correus: n, sense_correu: sense });
    }
    if (op === 'publica') {
      if (!E.quotes_vistiplau) return { ok: false, error: 'tr_quotes_sense_vistiplau' };
      const d = String(req.data_limit || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return { ok: false, error: 'peticio_invalida' };
      E.data_limit = d; E.publicada = true; departaments_().forEach((x) => { E.deps[x.id] = Object.assign({ estat: 'obert', bloquejat: false, vistiplau: null, tancat: null }, E.deps[x.id] || {}); });
      return desa('data límit ' + d);
    }
    // Departaments/àmbits
    const dep = departaments_().filter((x) => x.id === String(req.dep || ''))[0]; if (!dep) return { ok: false, error: 'peticio_invalida' };
    if (!E.publicada) return { ok: false, error: 'tr_estat_invalid' };
    const S = E.deps[dep.id] = Object.assign({ estat: 'obert', bloquejat: false, vistiplau: null, tancat: null }, E.deps[dep.id] || {});
    const esCap = dep.cap && dep.cap === jo, dinsTermini = !E.data_limit || avui <= E.data_limit;
    if (op === 'associa_desa') {
      if (!esCap && !gestor) return { ok: false, error: 'tr_no_es_cap' };
      if (S.estat !== 'obert' || S.bloquejat || S.vistiplau || (!gestor && !dinsTermini)) return { ok: false, error: 'tr_departament_tancat' };
      const PR = professoratTr_(), valids = {}; dep.especialitats.forEach((e) => (PR[e] || []).forEach((p) => { valids[p.id] = 1; }));
      const ll = alumnesTr_(E), per = {}; actiusTr_(ll).forEach((a) => { per[a.id] = a; });
      let mal = 0;
      (Array.isArray(req.associacions) ? req.associacions : []).forEach((x) => { const a = per[String(x.id)], p = String(x.id_professor || '');
        if (!a || dep.especialitats.indexOf(a.especialitat) < 0) return; if (p && !valids[p]) { mal++; return; } a.id_professor = p; });
      if (mal) return { ok: false, error: 'tr_professor_invalid' };
      escriuTr_(ll, ctx.email); return desa(dep.nom);
    }
    if (op === 'dep_tanca') {
      if (gestor && S.bloquejat && S.estat === 'obert') { S.estat = 'tancat'; S.tancat = { qui: ctx.email, quan: ara_() }; return desa(dep.nom); }
      if (!esCap && !gestor) return { ok: false, error: 'tr_no_es_cap' };
      if (S.estat !== 'obert' || S.bloquejat || (!gestor && !dinsTermini)) return { ok: false, error: 'tr_estat_invalid' };
      S.estat = 'tancat'; S.tancat = { qui: ctx.email, quan: ara_() }; return desa(dep.nom);
    }
    if (op === 'dep_reobre') {
      if (!esCap && !gestor) return { ok: false, error: 'tr_no_es_cap' };
      if (S.estat !== 'tancat' || S.bloquejat || S.vistiplau || (!gestor && !dinsTermini)) return { ok: false, error: 'tr_estat_invalid' };
      S.estat = 'obert'; S.tancat = null; return desa(dep.nom);
    }
    if (op === 'dep_bloqueja') { if (S.vistiplau) return { ok: false, error: 'tr_estat_invalid' }; S.bloquejat = true; return desa(dep.nom); }
    if (op === 'dep_desbloqueja') { if (S.vistiplau) return { ok: false, error: 'tr_estat_invalid' }; S.bloquejat = false; return desa(dep.nom); }
    if (op === 'dep_vistiplau') {
      if (S.estat !== 'tancat' || S.vistiplau) return { ok: false, error: 'tr_estat_invalid' };
      S.vistiplau = { qui: ctx.email, quan: ara_() };
      // PAS 150: el vist-i-plau ja no envia cap correu (els correus es fan amb els botons d'enviament corresponents)
      return desa(dep.nom);
    }
    if (op === 'dep_treu_vistiplau') { if (!S.vistiplau) return { ok: false, error: 'tr_estat_invalid' }; S.vistiplau = null; return desa(dep.nom); }
    return { ok: false, error: 'peticio_invalida' };
  } finally { lock.releaseLock(); }
}
// PAS 150: dins de correusPendents_, el context del TR (estat, departaments, professorat i alumnat actiu) es calcula un sol cop
let TR_CACHE_ = null;
function trCtxCorreu_() {
  if (TR_CACHE_ && TR_CACHE_.E) return TR_CACHE_;
  const E = trEstat_(), o = { E: E, deps: departaments_(), PR: professoratTr_(), actius: actiusTr_(alumnesTr_(E)) };
  if (TR_CACHE_) Object.assign(TR_CACHE_, o); return o;
}
function missatgeTr_(P) {
  const T = trCtxCorreu_(), dep = T.deps.filter((d) => d.id === P.dep)[0]; if (!dep) return { omet: true };
  const E = T.E; if (!(E.deps[dep.id] || {}).vistiplau) return { omet: true };
  const ll = T.actius.filter((a) => a.id_professor === P.id_professor && dep.especialitats.indexOf(a.especialitat) >= 0);
  if (!ll.length) return { omet: true };
  const titol = 'Treball de recerca: alumnat assignat';
  const cos = '<p>La coordinació de batxillerat ha donat el vist-i-plau a l\'assignació dels treballs de recerca (' + escH_(dep.nom) + ', curs ' + escH_(E.curs || '') + '). Teniu assignat aquest alumnat de batxillerat:</p>' +
    taulaCorreu_(['Alumne/a', 'Grup', 'Especialitat'], ll.map((a) => [a.alumne, a.grup, a.especialitat])) + '<p>També ho podeu consultar a GESTIO › Treball de recerca.</p>';
  return { assumpte: titol, html: htmlCorreu_(titol, cos), text: titol + '\n\n' + ll.map((a) => '- ' + a.alumne + ' (' + a.grup + ', ' + a.especialitat + ')').join('\n') + '\n\nGESTIO › Treball de recerca.' };
}
// PAS 128c · Correus finals del TR (alumnat, professorat i caps). Si ja no hi ha vist-i-plau o res a dir, s'ometen.
function missatgeTrFinal_(tipus, P) {
  const T = trCtxCorreu_(), E = T.E, deps = T.deps.filter((d) => (E.deps[d.id] || {}).vistiplau), espOk = {}; deps.forEach((d) => d.especialitats.forEach((e) => { espOk[e] = d; }));
  const PR = T.PR, prof = {}; Object.keys(PR).forEach((e) => PR[e].forEach((p) => { prof[p.id] = p; }));
  const ll = T.actius.filter((a) => a.id_professor && espOk[a.especialitat]);
  const nomP = (id) => { const p = prof[id]; return p ? p.nom.replace(/^(.*), (.*)$/, '$2 $1') : ''; }, mailP = (id) => (prof[id] || {}).email || '';
  const curs = escH_(E.curs || '');
  if (tipus === 'tr_alumne') {
    const a = ll.filter((x) => x.id === String(P.id))[0]; if (!a) return { omet: true };
    const titol = 'Treball de recerca: el teu tutor/a';
    const cos = '<p>Ja tens assignat el tutor/a del treball de recerca (curs ' + curs + '):</p>' + taulaCorreu_(['Especialitat', 'Tutor/a', 'Correu'], [[a.especialitat, nomP(a.id_professor), mailP(a.id_professor)]]) +
      '<p>Posa-t\'hi en contacte per començar a treballar el tema.</p>';
    return { assumpte: titol, html: htmlCorreu_(titol, cos), text: titol + '\n\n' + a.especialitat + ' · ' + nomP(a.id_professor) + ' · ' + mailP(a.id_professor) };
  }
  if (tipus === 'tr_professor') {
    const L = ll.filter((x) => x.id_professor === String(P.id_professor)); if (!L.length) return { omet: true };
    const titol = 'Treball de recerca: alumnat que tutoritzeu';
    const cos = '<p>Aquest és l\'alumnat de batxillerat que tutoritzeu al treball de recerca (curs ' + curs + '), amb el tema que van indicar (si en tenien) i el seu correu:</p>' +
      taulaCorreu_(['Alumne/a', 'Grup', 'Especialitat', 'Tema', 'Correu'], L.map((a) => [a.alumne, a.grup, a.especialitat, a.tema || '—', a.email || '—'])) + '<p>També ho podeu consultar a GESTIO › Treball de recerca.</p>';
    return { assumpte: titol, html: htmlCorreu_(titol, cos), text: titol + '\n\n' + L.map((a) => '- ' + a.alumne + ' (' + a.grup + ', ' + a.especialitat + ')' + (a.tema ? ' · ' + a.tema.slice(0, 200) : '') + ' · ' + (a.email || '')).join('\n') };
  }
  const d = deps.filter((x) => x.id === String(P.dep))[0]; if (!d) return { omet: true };
  const L = ll.filter((a) => d.especialitats.indexOf(a.especialitat) >= 0).sort((x, y) => nomP(x.id_professor).localeCompare(nomP(y.id_professor), 'ca') || x.alumne.localeCompare(y.alumne, 'ca'));
  if (!L.length) return { omet: true };
  const titol = 'Treball de recerca: associació de ' + d.nom;
  const cos = '<p>Associació completa de l\'alumnat i el professorat de ' + escH_(d.nom) + ' al treball de recerca (curs ' + curs + '):</p>' +
    taulaCorreu_(['Professor/a', 'Alumne/a', 'Grup', 'Especialitat', 'Correu de l\'alumne/a'], L.map((a) => [nomP(a.id_professor), a.alumne, a.grup, a.especialitat, a.email || '—']));
  return { assumpte: titol, html: htmlCorreu_(titol, cos), text: titol + '\n\n' + L.map((a) => '- ' + nomP(a.id_professor) + ': ' + a.alumne + ' (' + a.grup + ') · ' + (a.email || '')).join('\n') };
}
// ---------------------------------------------------------------------------------------------
// PAS 97 · REBUTS (mòdul «rebuts», categoria Secretaria). La pàgina de rebuts (la mateixa de l'aplicació antiga, a
// /assets/rebuts/) parla amb GESTIO: cada crida /api/… de l'aplicació arriba aquí com {ruta, metode, cerca, cos} i es
// resol amb el codi de l'aplicació (Rebuts.gs) sobre rebuts_db. Les comprovacions són les de les funcions de Netlify antigues.
// Rols: administració del mòdul → admin; edició → secretaria; consulta → consulta.
// Fases (config › rebuts_fase), perquè no es perdi cap dada mentre conviuen les dues aplicacions:
//   1 = només Consulta / Informes (lectura); 2 = + Nou rebut, editar i anul·lar; 3 = + Administració (alumnat, conceptes, curs nou).
const ROL_REBUTS_ = { admin: 'admin', edicio: 'secretaria', consulta: 'consulta' };
function seccionsRebuts_(rol, fase) {
  const o = ['consulta'];
  if (fase >= 2 && rol !== 'consulta') o.push('generacio');
  if (fase >= 3 && rol !== 'consulta') o.push('administracio');
  return o;
}
function rebutsGestio_(ctx, req) {
  const rol = ROL_REBUTS_[ctx.nivell('rebuts')];
  if (!rol) return { ok: false, error: 'sense_permis' };
  const cfg = ctx.cfg || llegeixConfig_(), faseCfg = Math.max(1, Math.min(4, Number(cfg.rebuts_fase) || 1)), fase = Math.min(3, faseCfg);   // PAS 99: la 4 retira l'aplicació antiga
  const alGestio = fase >= 2 && norm_(cfg.rebuts_alumnat) !== 'propi';   // PAS 99/100: l'alumnat surt de GESTIO (automàtic des de la fase 2)
  let vinc = null; const sincAl = () => { if (alGestio && !vinc) { const lk = LockService.getScriptLock(); lk.waitLock(20000); try { vinc = vinculaAlumnatRebuts_(true); } finally { lk.releaseLock(); } } return vinc; };
  const ruta = String(req.ruta || ''), metode = req.metode === 'POST' ? 'POST' : 'GET', q = req.cerca || {}, c = req.cos || {};
  if (!String(cfg.db_rebuts || '').trim()) return { ok: false, error: 'db_rebuts_no_configurat' };
  const usuari = COM_A_ ? COM_A_.real + ' (com a ' + COM_A_.docent + ')' : ctx.email, R = REBUTS_,   // PAS 107: el registre de Rebuts també ho marca
    admin = rol === 'admin', adm = rol === 'admin' || rol === 'secretaria';
  const enFase = (n) => fase >= n;
  // PAS 98: la fase es copia a rebuts_db (gestio_fase) perquè l'aplicació antiga deixi de fer el que ja es fa aquí
  if (ruta === '/api/sessio' || metode === 'POST') sincronitzaFaseRebuts_(faseCfg);
  if (ruta === '/api/sessio') {
    const p = ctx.persona;
    return { ok: true, usuari: ctx.email, nom: p ? [p.nom, p.cognom1].filter(Boolean).join(' ') : '', rol: rol, fase: fase, alumnat_gestio: alGestio, seccions: seccionsRebuts_(rol, fase) };
  }
  if (ruta === '/api/consulta') {
    if (metode === 'GET') { const cu = String(q.curs || ''); return R.consulta_(cu === 'tots' || /^\d{4}-\d{4}$/.test(cu) ? cu : ''); }
    if (!enFase(2)) return { ok: false, error: 'rebuts_fase' };
    if (c.accio === 'edita') {
      if (!adm) return { ok: false, error: 'sense_permis' };
      const num = Number(c.num), reb = c.rebut && typeof c.rebut === 'object' ? c.rebut : null;
      if (!Number.isInteger(num) || num <= 0) return { ok: false, error: 'num_invalid' };
      if (!reb || !Array.isArray(reb.linies) || reb.linies.length > 10) return { ok: false, error: 'peticio_invalida' };
      return R.editaRebut_(num, { data: String(reb.data || ''), nivell: String(reb.nivell || ''), mitja_pagament: String(reb.mitja_pagament || ''),
        linies: reb.linies.map((l) => ({ id_concepte: Number(l && l.id_concepte), descripcio: String((l && l.descripcio) || '').slice(0, 80), import: String(l && l.import == null ? '' : l.import).slice(0, 12) })) }, usuari, rol);
    }
    if (c.accio === 'anula') {
      if (!admin) return { ok: false, error: 'sense_permis' };
      const num = Number(c.num), motiu = typeof c.motiu === 'string' ? c.motiu.trim() : '';
      if (!Number.isInteger(num) || num <= 0) return { ok: false, error: 'num_invalid' };
      if (motiu.length < 5) return { ok: false, error: 'motiu_obligatori' };
      if (motiu.length > 200) return { ok: false, error: 'massa_llarg' };
      return R.anulaRebut_(num, motiu, usuari, rol);
    }
    return { ok: false, error: 'peticio_invalida' };
  }
  if (ruta === '/api/generacio') {
    if (!enFase(2)) return { ok: false, error: 'rebuts_fase' };
    if (!adm) return { ok: false, error: 'sense_permis' };
    if (metode === 'GET') {
      if (q.alumne !== undefined && q.alumne !== null) { if (!/^\d{1,9}$/.test(String(q.alumne))) return { ok: false, error: 'peticio_invalida' }; return R.rebutsAlumne_(Number(q.alumne)); }
      if (!alGestio) return R.generacio_();
      const vi = sincAl().vinculats, g = R.generacio_();   // PAS 99: només l'alumnat de GESTIO
      if (g.ok) g.alumnes = g.alumnes.filter((a) => vi.indexOf(a.id) >= 0);
      return g;
    }
    const text = (v, max) => (typeof v === 'string' && v.length <= max ? v.trim() : null);
    const enter = (v) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);
    const rebut = { data: text(c.data, 10), id_alumne: enter(c.id_alumne), mitja_pagament: text(c.mitja_pagament, 40),
      tipus: c.tipus === 'devolució' || c.tipus === 'devolucio' ? 'devolució' : (c.tipus === undefined || c.tipus === 'ordinari' ? 'ordinari' : null),
      rebut_original: c.rebut_original === undefined || c.rebut_original === null || c.rebut_original === '' ? '' : enter(c.rebut_original),
      linies: Array.isArray(c.linies) ? c.linies.slice(0, 11).map((l) => ({ id_concepte: enter(l && l.id_concepte), descripcio: text((l && l.descripcio) || '', 40),
        import: typeof (l && l.import) === 'number' || typeof (l && l.import) === 'string' ? String(l.import).slice(0, 12) : null })) : [] };
    if (!rebut.data || !rebut.id_alumne || !rebut.mitja_pagament || !rebut.linies.length || !rebut.tipus || rebut.rebut_original === null
      || rebut.linies.some((l) => !l.id_concepte || l.descripcio === null || l.import === null)) return { ok: false, error: 'peticio_invalida' };
    if (alGestio && sincAl().vinculats.indexOf(rebut.id_alumne) < 0) return { ok: false, error: 'alumne_no_gestio' };
    return R.creaRebut_(rebut, usuari, rol);
  }
  if (ruta === '/api/admin') {
    if (!enFase(3)) return { ok: false, error: 'rebuts_fase' };
    if (!adm) return { ok: false, error: 'sense_permis' };
    const TIPUS = ['alumnat', 'conceptes'];
    if (metode === 'GET') { if (TIPUS.indexOf(q.tipus) < 0) return { ok: false, error: 'tipus_desconegut' };
      if (q.tipus === 'alumnat' && alGestio) { const vi = sincAl(), l = R.llista_('alumnat'); l.gestio = true; l.sense_parella = vi.sense_parella.length; l.files = l.files.filter((f) => vi.vinculats.indexOf(f.id) >= 0); return l; }
      return R.llista_(q.tipus); }
    if (alGestio && c.tipus === 'alumnat') return { ok: false, error: 'alumnat_a_gestio' };   // PAS 99: l'alumnat s'edita a GESTIO
    const CAMPS = { alumnat: ['id', 'nom', 'cognom1', 'cognom2', 'nivell', 'observacions'], conceptes: ['id', 'concepte', 'import_habitual', 'observacions', 'devolucio'] };
    const tipus = c.tipus, accio = c.accio, dades = c.dades || {};
    if (TIPUS.indexOf(tipus) < 0 || ['alta', 'modifica', 'baixa', 'reactiva'].indexOf(accio) < 0 || typeof dades !== 'object' || Array.isArray(dades)) return { ok: false, error: 'peticio_invalida' };
    const net = {};
    for (const k of CAMPS[tipus]) {
      const v = dades[k]; if (v == null) continue;
      if (typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean') return { ok: false, error: 'peticio_invalida' };
      if (String(v).length > 300) return { ok: false, error: 'massa_llarg', camp: k };
      net[k] = v;
    }
    if (accio !== 'alta' && !Number.isInteger(Number(net.id))) return { ok: false, error: 'id_invalid' };
    return R.desa_(tipus, accio, net, usuari, rol, !!c.forca);
  }
  if (ruta === '/api/curs') {
    if (!enFase(3)) return { ok: false, error: 'rebuts_fase' };
    if (!admin) return { ok: false, error: 'sense_permis' };
    if (c.accio === 'prepara') {
      if (!/^\d{4}-\d{4}$/.test(String(c.curs_nou || '')) || ['bat', 'baixa'].indexOf(c.quart) < 0) return { ok: false, error: 'peticio_invalida' };
      if (alGestio) {   // PAS 99: només canvia el curs; els nivells, les altes i les baixes vénen de GESTIO
        const rc = R.llegeixConfig_();
        if (rc.curs_escolar && c.curs_nou <= rc.curs_escolar) return { ok: false, error: 'curs_no_posterior' };
        const m = c.curs_nou.match(/^(\d{4})-(\d{4})$/); if (Number(m[2]) !== Number(m[1]) + 1) return { ok: false, error: 'curs_invalid' };
        R.desaConfig_('curs_escolar', c.curs_nou); R.desaConfig_('darrera_promocio', c.curs_nou); sincAl();
        R.registra_(usuari, 'curs nou', c.curs_nou + ' (alumnat de GESTIO)');
        return { ok: true, curs_escolar: c.curs_nou, comptes: { promocionats: 0, baixes: 0, sense_nivell: 0 }, alumnat_gestio: true };
      }
      return R.preparaCurs_(c.curs_nou, c.quart, usuari, rol);
    }
    if (c.accio === 'importa') {
      if (alGestio) return { ok: false, error: 'alumnat_a_gestio' };
      if (!Array.isArray(c.files) || !c.files.length || c.files.length > 3000) return { ok: false, error: 'peticio_invalida' };
      return R.importaAlumnat_(c.files.map((f) => ({ nom_complet: typeof (f && f.nom_complet) === 'string' ? f.nom_complet.slice(0, 160) : '', nivell: typeof (f && f.nivell) === 'string' ? f.nivell.slice(0, 40) : '' })), c.baixa_absents === true, usuari, rol);
    }
    return { ok: false, error: 'peticio_invalida' };
  }
  if (ruta === '/api/resum') { if (!admin) return { ok: false, error: 'nomes_admins' }; sincAl(); return R.resum_(); }
  return { ok: false, error: 'peticio_invalida' };
}
// PDF de l'amonestació (HTML → PDF amb l'Apps Script), amb el logo del centre, a la carpeta de config › carpeta_amonestacions
const escH_ = (x) => String(x == null ? '' : x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const dataCat_ = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(iso || ''); };
function logoPdf_(cfg) {
  try { const r = UrlFetchApp.fetch(String(cfg.logo_pdf || ''), { muteHttpExceptions: true }); if (r.getResponseCode() === 200) return 'data:image/png;base64,' + Utilities.base64Encode(r.getContent()); } catch (e) { /* sense logo */ }
  return '';
}
function creaPdfAmonestacio_(o, cfg) {
  const idC = (String(cfg.carpeta_amonestacions || '').match(/[-\w]{25,}/) || [''])[0];
  if (!idC) throw new Error('Falta config › carpeta_amonestacions');
  const carpeta = DriveApp.getFolderById(idC);
  const bat = /BAT/.test(String(o.nivell || o.grup));
  const logo = logoPdf_(cfg);
  const fets = escH_(o.fets).replace(/\n/g, '<br>');
  const html = '<html><head><meta charset="utf-8"><style>' +
    'body{font-family:Arial,Helvetica,sans-serif;font-size:11pt;color:#1e1e2a;margin:0 8mm}' +
    '.cap{display:table;width:100%;border-bottom:2px solid #1c0cbc;padding-bottom:6px;margin-bottom:14px}.cap div{display:table-cell;vertical-align:middle}' +
    '.adr{text-align:right;font-size:8pt;color:#5a6070;line-height:1.4}h1{font-size:17pt;color:#1c0cbc;font-weight:normal;margin:6px 0 2px}' +
    '.tipus{font-size:9pt;font-weight:bold;color:#e8600c;letter-spacing:1px;margin:0 0 12px}table.d{border-collapse:collapse;width:100%;margin:10px 0}' +
    'table.d td{border:1px solid #d6dae6;padding:5px 8px;font-size:10.5pt}table.d td.e{width:32%;background:#f6f7fc;color:#1c0cbc;font-weight:bold}' +
    '.fets{border:1px solid #d6dae6;border-radius:4px;padding:8px 10px;min-height:60px;margin:4px 0 12px;line-height:1.45}p{line-height:1.45;margin:6px 0}' +
    '.peu{margin-top:18px;font-size:10.5pt}.signa{margin-top:26px;display:table;width:100%}.signa div{display:table-cell;width:50%;font-size:9pt;color:#5a6070}' +
    '</style></head><body>' +
    '<div class="cap"><div>' + (logo ? '<img src="' + logo + '" style="height:46px">' : '<b>Institut Joan Miró</b>') + '</div>' +
    '<div class="adr">Av. Verge de Montserrat, 53 · 08940 Cornellà de Llobregat<br>93 377 51 66 · www.institutjoanmiro.cat · a8033900@xtec.cat</div></div>' +
    '<h1>Amonestació lleu</h1><p class="tipus">FALTA PERJUDICIAL PER A LA CONVIVÈNCIA EN EL CENTRE (FALTA LLEU)</p>' +
    '<p>Benvolguda família,</p>' +
    '<p>D\'acord amb les Normes d\'Organització i Funcionament del Centre (NOFC) de l\'Institut Joan Miró, apartat 5.3 «Convivència de l\'alumnat al centre», ' +
    'i amb la Llei 12/2009, del 10 de juliol, d\'educació, us comuniquem que el vostre fill o filla ha tingut una conducta contrària a les normes de convivència del centre, ' +
    'que queda registrada en aquesta amonestació lleu (NOFC 5.3.3, Protocol d\'amonestació lleu).</p>' +
    '<table class="d"><tr><td class="e">Alumne/a</td><td>' + escH_(o.alumne) + '</td></tr><tr><td class="e">Grup-classe</td><td>' + escH_(o.grup) + '</td></tr>' +
    '<tr><td class="e">Data dels fets</td><td>' + escH_(dataCat_(o.data_fets)) + '</td></tr><tr><td class="e">Professor/a</td><td>' + escH_(o.professor) + '</td></tr></table>' +
    '<p><b>Fets i circumstàncies:</b></p><div class="fets">' + fets + '</div>' +
    '<p>D\'acord amb l\'apartat 5.3.2 de les NOFC, l\'acumulació de ' + (bat ? 'dues amonestacions lleus (batxillerat)' : 'cinc amonestacions lleus (ESO)') +
    ' pot comportar mesures correctores i sancionadores, que poden anar des de la realització d\'activitats acadèmiques individuals al centre fins a la no assistència al centre o a determinades classes, ' +
    'o la suspensió del dret de participar en sortides i activitats complementàries.</p>' +
    '<p>La Comissió de Convivència valorarà l\'evolució de l\'alumne/a i els fets ocorreguts, i determinarà, si escau, les mesures correctores i/o sancionadores.</p>' +
    '<p>Desitgem que aquesta amonestació tingui un efecte positiu i ajudi a millorar l\'actitud del vostre fill o filla.</p>' +
    '<p class="peu">Cornellà de Llobregat, ' + escH_(dataCat_(o.redactat_el || ara_())) + '</p>' +
    '<div class="signa"><div>Professor/a: ' + escH_(o.professor) + '</div><div>Direcció de l\'Institut Joan Miró</div></div>' +
    '</body></html>';
  const nom = ('Amonestació_lleu_' + o.grup + '_' + o.alumne + '_' + dataCat_(o.data_fets).replace(/\//g, '-') + '_' + o.professor).replace(/[\/\\:*?"<>|]/g, '-') + '.pdf';
  const pdf = Utilities.newBlob(html, 'text/html', 'amonestacio.html').getAs('application/pdf').setName(nom);
  return carpeta.createFile(pdf).getUrl();
}
// Execució manual: importa les amonestacions del formulari que es feia servir (config › font_amonestacions). Si es torna a
// executar, salta les que ja hi són (mateix alumne, data, professor i inici dels fets). Les dades del full no es toquen.
function importaAmonestacions() {
  const cfg = llegeixConfig_();
  const id = (String(cfg.font_amonestacions || '').match(/[-\w]{25,}/) || [''])[0];
  if (!id) throw new Error('Cal posar l\'URL del full a config › font_amonestacions.');
  const M = MODULS.amonestacions, sh = fullModul_(M, campsDe_('amonestacions', true));
  const capA = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_);
  const clau = (al, d, pr, f) => [normNom_(al), d, normNom_(pr), normNom_(String(f || '').slice(0, 40))].join('|');
  const existents = llegeixFull_(sh), vistes = {};
  existents.forEach((r) => { vistes[clau(r.alumne, r.data_fets, r.professor, r.fets)] = 1; });
  const alumnes = alumnesTots_(), perNom = {};
  alumnes.forEach((a) => { perNom[normNom_(a.nom)] = a; perNom[normNom_(a.n + ' ' + a.c1 + ' ' + a.c2)] = a; });
  const prof = llegeix_(FULL.prof), perProf = {};
  prof.forEach((p) => { perProf[normNom_([p.cognom1, p.cognom2].filter(Boolean).join(' ') + ', ' + p.nom)] = p; perProf[normNom_(p.cognom1 + ', ' + p.nom)] = p; if (p.email) perProf[String(p.email).toLowerCase()] = p; if (p.email_xtec) perProf[String(p.email_xtec).toLowerCase()] = p; });
  const iso = (x) => { const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(x || '')); return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : ''; };
  const hora = (x) => { const m = /(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(String(x || '')); return m ? ('0' + m[1]).slice(-2) + ':' + m[2] + ':' + (m[3] || '00') : '00:00:00'; };
  let seguent = 1 + existents.reduce((m, r) => Math.max(m, Number(String(r[M.id]).replace(/\D/g, '')) || 0), 0);
  const noves = [], noAlu = {}, noProf = {};
  let llegides = 0, saltades = 0, dolentes = 0;
  SpreadsheetApp.openById(id).getSheets().forEach((pest) => {
    const vals = pest.getDataRange().getDisplayValues();
    const fc = vals.findIndex((r) => r.some((k) => /^nom complet alumne/.test(normCap_(k))));
    if (fc < 0) return;
    const cap = vals[fc].map(normCap_), ci = (re) => cap.findIndex((k) => re.test(k));
    const cT = ci(/^marca de temps|^timestamp/), cA = ci(/^nom complet alumne/), cF = ci(/^fets/), cP = ci(/^professor/), cD = ci(/^data$/), cG = ci(/^grup/), cE = ci(/^adreca electronica|^correu/), cU = ci(/^merged doc url/);
    vals.slice(fc + 1).forEach((r) => {
      const al = String(r[cA] || '').trim(); if (!al) return;
      llegides++;
      const data = iso(r[cD]) || iso(r[cT]), fets = String(r[cF] || '').trim(), profNom = String(r[cP] || '').trim();
      if (!data || !fets) { dolentes++; return; }
      const k = clau(al, data, profNom, fets);
      if (vistes[k]) { saltades++; return; }
      vistes[k] = 1;
      const a = perNom[normNom_(al)], p = perProf[normNom_(profNom)] || (cE >= 0 ? perProf[String(r[cE] || '').toLowerCase()] : null);
      if (!a) noAlu[al] = 1;
      if (!p) noProf[profNom] = 1;
      const grup = String(r[cG] || '').trim().replace(/\bbat\b/i, 'BAT').replace(/\beso\b/i, 'ESO');
      const o = { data_fets: data, alumne: a ? a.nom : al, nivell: nivellDeGrup_(grup), grup: grup, professor: p ? [p.cognom1, p.cognom2].filter(Boolean).join(' ') + ', ' + p.nom : profNom,
        fets: fets, pdf: cU >= 0 ? String(r[cU] || '') : '', curs: cursDeData_(data), redactat_el: (iso(r[cT]) || data) + ' ' + hora(r[cT]),
        id_alumne: a ? a.id : '', id_professor: p ? p.id_professor : '', desat_per: 'importació' };
      o[M.id] = codi_(M, seguent++);
      noves.push(capA.map((c) => (o[c] !== undefined ? o[c] : '')));
    });
  });
  if (noves.length) sh.getRange(sh.getLastRow() + 1, 1, noves.length, capA.length).setValues(noves);
  historial_('importació', 'importacio', M.full, '', noves.length + ' amonestacions');
  marcaVersio_('amonestacions', 'importació');
  Logger.log('Amonestacions: ' + llegides + ' files llegides · ' + noves.length + ' importades · ' + saltades + ' ja hi eren · ' + dolentes + ' sense data o sense fets (no s\'importen).');
  const na = Object.keys(noAlu), np = Object.keys(noProf);
  if (na.length) Logger.log('Alumnes no trobats a l\'alumnat d\'ara (' + na.length + '; s\'importen amb el nom i el grup del formulari): ' + na.slice(0, 80).join('; '));
  if (np.length) Logger.log('Professorat no trobat (' + np.length + '; s\'importa amb el nom del formulari): ' + np.join('; '));
}

// PAS 33 · Avís de retards (control d'entrada): quantitat (3–20) i període
function retardsCfg_(cfg) {
  const q = Math.max(3, Math.min(50, Number(cfg.retards_quantitat) || 5));
  const p = PERIODES_RETARDS[String(cfg.retards_periode || '').trim()] ? String(cfg.retards_periode).trim() : 'tot el curs';
  // PAS 86: inici de curs (dates clau del calendari, «inici» de classes) per al comptatge total de retards de cada alumne/a
  let ic = ''; try { ic = (datesCalendari_(cfg).dates.filter((d) => d.tipus === 'inici')[0] || {}).des || ''; } catch (e) { ic = ''; }
  return { quantitat: q, periode: p, dies: PERIODES_RETARDS[p], periodes: Object.keys(PERIODES_RETARDS), pot_canviar: false, inici_curs: ic };
}
function retardsDesa_(ctx, req) {
  if (!pot_(ctx, 'control_entrada', 'admin')) return { ok: false, error: 'sense_permis' };
  const q = Number(req.quantitat), p = String(req.periode || '');
  if (!(q >= 3 && q <= 50 && Math.round(q) === q) || !PERIODES_RETARDS[p]) return { ok: false, error: 'peticio_invalida' };
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.conf), vals = sh.getDataRange().getValues();
  [['retards_quantitat', String(q)], ['retards_periode', p]].forEach((kv) => {
    const i = vals.findIndex((r) => r[0] === kv[0]);
    if (i >= 1) sh.getRange(i + 1, 2).setValues([[kv[1]]]); else sh.appendRow([kv[0], kv[1], '']);
  });
  historial_(ctx.email, 'config', FULL.conf, 'retards', q + ' en ' + p);
  return { ok: true, retards: retardsCfg_(Object.assign({}, ctx.cfg, { retards_quantitat: q, retards_periode: p })) };
}

// PAS 33 · Còpia de seguretat de ijm_nucli_db i ijm_alumnat_db a una carpeta de Drive (es guarden les 8 darreres de cada)
function copiaSeguretat() {
  const cfg = llegeixConfig_();
  let carpeta;
  const idC = (String(cfg.carpeta_copies || '').match(/[-\w]{25,}/) || [''])[0];
  if (idC) carpeta = DriveApp.getFolderById(idC);
  else {
    const it = DriveApp.getFoldersByName('GESTIO · còpies de seguretat');
    carpeta = it.hasNext() ? it.next() : DriveApp.createFolder('GESTIO · còpies de seguretat');
    const sh = SpreadsheetApp.getActive().getSheetByName(FULL.conf), vals = sh.getDataRange().getValues(), i = vals.findIndex((r) => r[0] === 'carpeta_copies');
    if (i >= 1) sh.getRange(i + 1, 2).setValues([[carpeta.getUrl()]]);
  }
  const avui = Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd HH.mm');
  const fitxers = [SpreadsheetApp.getActive().getId()];
  const idA = (String(cfg.db_alumnat || '').match(/[-\w]{25,}/) || [''])[0];
  if (idA) fitxers.push(idA);
  const fetes = [];
  fitxers.forEach((id) => {
    const f = DriveApp.getFileById(id), base = f.getName();
    f.makeCopy(base + ' · còpia ' + avui, carpeta); fetes.push(base);
    // Només les 8 darreres còpies d'aquest fitxer
    const copies = [], it = carpeta.getFiles();
    while (it.hasNext()) { const c = it.next(); if (c.getName().indexOf(base + ' · còpia ') === 0) copies.push(c); }
    copies.sort((a, b) => b.getName().localeCompare(a.getName())).slice(8).forEach((c) => c.setTrashed(true));
  });
  historial_('copiaSeguretat', 'copia', '', '', fetes.join(', ') + ' → ' + carpeta.getName());
  Logger.log('Còpia de seguretat feta (' + fetes.join(', ') + ') a la carpeta «' + carpeta.getName() + '»: ' + carpeta.getUrl());
}
// Execució manual, una sola vegada: programa copiaSeguretat cada dilluns a les 3 de la matinada
function activaCopiaSetmanal() {
  ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === 'copiaSeguretat').forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('copiaSeguretat').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(3).inTimezone('Europe/Madrid').create();
  Logger.log('Còpia setmanal activada: cada dilluns cap a les 3 h. Ara se\'n fa una per comprovar que funciona.');
  copiaSeguretat();
}

// PAS 146 · Rebuts: la còpia diària de rebuts_db la fa GESTIO (abans la feia el projecte de l'aplicació antiga, que es retira).
// Execució manual, una sola vegada: cada nit entre les 2 i les 3 (30 còpies a «rebuts_db · còpies de seguretat») i una ara.
function activaCopiaRebutsDiaria() {
  ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === 'copiaRebuts').forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('copiaRebuts').timeBased().everyDays(1).atHour(2).inTimezone('Europe/Madrid').create();
  copiaRebuts();
  Logger.log('Còpia diària de rebuts_db activada a GESTIO (cada nit entre les 2 i les 3). Ara se n\'ha fet una.');
}
function aturaCopiaRebutsDiaria() {
  ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === 'copiaRebuts').forEach((t) => ScriptApp.deleteTrigger(t));
  Logger.log('Còpia diària de rebuts_db aturada a GESTIO.');
}

// PAS 31: neteja (a configura) les persones de baixa que encara eren membres d'algun equip
function treuMembresDeBaixa_() {
  const baixa = {};
  llegeix_(FULL.prof).forEach((p) => { if (deBaixa_(p)) baixa[p.id_professor] = 1; });
  llegeix_(FULL.pas).forEach((p) => { if (deBaixa_(p)) baixa[p.id_pas] = 1; });
  const ids = {}; llegeix_(FULL.memb).forEach((m) => { if (baixa[m.id_membre]) ids[m.id_membre] = 1; });
  const llista = Object.keys(ids);
  if (!llista.length) return;
  desaMembres_(llista.map((id) => ({ id: id, equips: [] })), 'configura');
  Logger.log('Persones de baixa que s\'han tret dels equips: ' + llista.join(', '));
}
function desaMembres_(canvis, usuari) {
  invalidaCtx_();
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.memb);
  const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_);
  const ci = cap.indexOf('id_membre'), ce = cap.indexOf('id_equip');
  const ids = canvis.map((c) => c.id);
  const queden = vals.slice(1).filter((r) => ids.indexOf(String(r[ci])) < 0 && r.join('') !== '');
  canvis.forEach((c) => c.equips.forEach((e) => { const r = cap.map(() => ''); r[ci] = c.id; r[ce] = e; queden.push(r); }));
  if (vals.length > 1) sh.getRange(2, 1, vals.length - 1, cap.length).clearContent();
  if (queden.length) sh.getRange(2, 1, queden.length, cap.length).setValues(queden);
  canvis.forEach((c) => historial_(usuari, 'equips', FULL.memb, c.id, JSON.stringify(c.equips)));
}

// Esborrar del tot (només per a errors d'alta): admin del mòdul
function esborra_(ctx, req) {
  const modul = String(req.modul || ''), M = MODULS[modul];
  if (!M) return { ok: false, error: 'modul_desconegut' };
  // PAS 35: l'alumnat (ESO i batxillerat) també es pot esborrar des d'edició (coordinacions), dins dels seus grups
  // PAS 39: les matèries i els grups del currículum també es poden esborrar des d'edició
  if (!pot_(ctx, modul, M.registre || ETAPES[modul] || modul === 'curriculum' || modul === 'curriculum_grups' ? 'edicio' : 'admin')) return { ok: false, error: 'sense_permis' };
  const ids = (req.ids || []).map(String);
  if (!ids.length) return { ok: false, error: 'peticio_invalida' };
  const abE = ctx.abast ? ctx.abast(modul) : null, cgE = campGrup_(modul);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = fullModul_(M, campsDe_(modul, true));
    const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_), ci = cap.indexOf(M.id);
    const esborrades = [], bloquejades = [];
    for (let i = vals.length - 1; i >= 1; i--) {
      if (ids.indexOf(String(vals[i][ci])) >= 0) {
        const o = {}; cap.forEach((k, j) => { o[k] = vals[i][j]; });
        if (abE && cgE && !dinsAbast_(abE, o[cgE])) continue;
        // PAS 146: una amonestació que forma part d'una sanció no s'esborra (primer cal anul·lar la sanció)
        if (modul === 'amonestacions' && String(o.id_sancio || '').trim()) { bloquejades.push(String(vals[i][ci])); continue; }
        // Amonestacions: el PDF va a la paperera de Drive (s'hi pot recuperar durant 30 dies)
        if (modul === 'amonestacions' && o.pdf) { try { DriveApp.getFileById((String(o.pdf).match(/[-\w]{25,}/) || [''])[0]).setTrashed(true); } catch (e) { /* sense accés o ja esborrat */ } }
        historial_(ctx.email, 'esborra', M.full, String(vals[i][ci]), JSON.stringify(o).slice(0, 45000));
        sh.deleteRow(i + 1); esborrades.push(String(vals[i][ci]));
      }
    }
    if (M.equips) desaMembres_(esborrades.map((id) => ({ id: id, equips: [] })), ctx.email);
    // PAS 146: les entrades (retards de batxillerat) que havien fet una amonestació esborrada tornen a quedar lliures
    if (modul === 'amonestacions' && esborrades.length) { try { const ME = MODULS.control_entrada, se = ME.ss().getSheetByName(ME.full), ve = se ? se.getDataRange().getValues() : [], ce = ve.length ? ve[0].map(norm_) : [], ie = ce.indexOf('estat'), is = ce.indexOf('id_sancio');
      let n = 0; if (ie >= 0 && is >= 0) ve.forEach((r, j) => { if (j && esborrades.indexOf(String(r[is] || '')) >= 0) { se.getRange(j + 1, ie + 1).setValue('blanc'); se.getRange(j + 1, is + 1).setValue(''); n++; } });
      if (n) { marcaVersio_('control_entrada', ctx.email); marcaVersio_('sancions', ctx.email); } } catch (e) { /* sense control d'entrada */ } }
    if (!esborrades.length && bloquejades.length) return { ok: false, error: 'amonestacio_sancionada', ids: bloquejades };
    marcaVersio_(modul, ctx.email);
    return { ok: true, esborrades: esborrades, bloquejades: bloquejades };
  } finally { lock.releaseLock(); }
}

// ------------------------------------------------------------------ camps (columnes) d'un mòdul: admin
function campsDesa_(ctx, req) {
  const modul = String(req.modul || ''), M = MODULS[modul];
  if (!M) return { ok: false, error: 'modul_desconegut' };
  if (!pot_(ctx, modul, 'admin')) return { ok: false, error: 'sense_permis' };
  const nous = Array.isArray(req.camps) ? req.camps : [];
  const existents = campsDe_(modul, true);
  const claus = {};
  const files = [];
  for (let i = 0; i < nous.length; i++) {
    const c = nous[i];
    const clau = String(c.clau || '').trim().toLowerCase();
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(clau) || [M.id, 'id_persona', 'actiu', 'data', 'desat_per', 'equips', 'id'].indexOf(clau) >= 0) return { ok: false, error: 'clau_invalida', camp: clau || '(buida)' };
    if (claus[clau]) return { ok: false, error: 'clau_repetida', camp: clau };
    claus[clau] = 1;
    let tipus = TIPUS.indexOf(c.tipus) >= 0 ? c.tipus : 'text';
    if (!String(c.nom || '').trim()) return { ok: false, error: 'nom_buit', camp: clau };
    let valors = String(c.valors || '').slice(0, 1000), obligatori = !!c.obligatori, actiu = c.actiu !== false, origen = c.origen === 'clickedu' ? 'clickedu' : 'gestio';
    if (clau === 'estat') {
      // Camp de sistema: sempre llista obligatòria i activa, amb «baixa» (i al professorat, «actiu») com a valors
      tipus = 'llista'; obligatori = true; actiu = true; origen = 'gestio';
      const ops = valors.split('|').map((x) => x.trim()).filter(Boolean);
      (modul === 'professorat' || modul === 'pas' ? ['actiu', 'baixa'] : ['baixa']).forEach((x) => { if (ops.indexOf(x) < 0) ops.push(x); });
      valors = ops.join('|');
    }
    files.push([modul, clau, String(c.nom).trim().slice(0, 80), tipus, valors, obligatori ? 'si' : 'no', c.unic ? 'si' : 'no',
      NIVELLS.indexOf(c.visible_des_de) >= 0 ? c.visible_des_de : 'consulta', origen, i + 1, actiu ? 'si' : 'no']);
  }
  // Un camp existent no es pot fer desaparèixer: s'arxiva (actiu = no) perquè les dades es conservin
  const perduts = existents.filter((e) => !claus[e.clau]).map((e) => e.clau);
  if (perduts.length) return { ok: false, error: 'camp_no_es_pot_treure', camps: perduts };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName(FULL.camps);
    const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_), cm = cap.indexOf('modul');
    const altres = vals.slice(1).filter((r) => String(r[cm]) !== modul && r.join('') !== '');
    const totes = altres.concat(files.map((f) => CAP.camps.map((k) => f[CAP.camps.indexOf(k)])));
    if (vals.length > 1) sh.getRange(2, 1, vals.length - 1, cap.length).clearContent();
    if (totes.length) sh.getRange(2, 1, totes.length, CAP.camps.length).setValues(totes);
    fullModul_(M, campsDe_(modul, true));
    historial_(ctx.email, 'camps', FULL.camps, modul, JSON.stringify(files.map((f) => f.slice(1, 5))).slice(0, 45000));
    return { ok: true };
  } finally { lock.releaseLock(); }
}

// ------------------------------------------------------------------ permisos d'un mòdul
// Es donen a equips. PAS 27: només els administradors globals (equips amb admin a «Tots els mòduls», p. ex. EQ-DIR)
// els gestionen, des del mòdul «Administració del sistema» (matriu: permisosMatriuDesa_). Dins dels mòduls ja no hi ha
// botó Permisos; aquestes dues accions es mantenen per compatibilitat, però també només per a admins globals.
function assignables_(ctx, modul) {
  return ctx.global ? NIVELLS.slice() : [];
}
function permisos_(ctx, modul) {
  if (!modul || !ctx.global) return { ok: false, error: 'sense_permis' };
  const perms = llegeix_(FULL.perm);
  const eqs = llegeix_(FULL.eq).filter((q) => norm_(q.actiu) !== 'no');
  const llista = eqs.map((q) => {
    const r = perms.filter((p) => p.id_equip === q.id_equip && p.id_modul === modul)[0];
    const total = perms.filter((p) => p.id_equip === q.id_equip && p.id_modul === '*')[0];
    return { id_equip: q.id_equip, nom: q.nom, tipus: q.tipus, nivell: r ? norm_(r.nivell) : '', tots_moduls: total ? norm_(total.nivell) : '' };
  });
  return { ok: true, modul: modul, equips: llista, assignables: assignables_(ctx, modul), nivell: ctx.nivell(modul) };
}
function permisosDesa_(ctx, req) {
  const modul = String(req.modul || '');
  if (!modul || modul === '*') return { ok: false, error: 'peticio_invalida' };
  const pots = assignables_(ctx, modul);
  if (!pots.length) return { ok: false, error: 'sense_permis' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName(FULL.perm);
    const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_);
    const ce = cap.indexOf('id_equip'), cm = cap.indexOf('id_modul'), cn = cap.indexOf('nivell');
    let files = vals.slice(1).filter((r) => r.join('') !== '');
    const canvis = Array.isArray(req.canvis) ? req.canvis : [];
    for (const c of canvis) {
      const eq = String(c.id_equip || ''), nou = norm_(c.nivell || '');
      const actual = files.filter((r) => String(r[ce]) === eq && String(r[cm]) === modul)[0];
      const nivellActual = actual ? norm_(actual[cn]) : '';
      // Només es toca un equip que tingui un nivell que es pugui donar (no es pot rebaixar un igual o superior)
      if (nivellActual && pots.indexOf(nivellActual) < 0) return { ok: false, error: 'nivell_no_permes', id_equip: eq };
      if (nou && pots.indexOf(nou) < 0) return { ok: false, error: 'nivell_no_permes', id_equip: eq };
      files = files.filter((r) => !(String(r[ce]) === eq && String(r[cm]) === modul));
      if (nou) { const r = cap.map(() => ''); r[ce] = eq; r[cm] = modul; r[cn] = nou; files.push(r); }
      historial_(ctx.email, 'permisos', FULL.perm, eq + ' · ' + modul, nivellActual + ' → ' + (nou || '(cap)'));
    }
    if (vals.length > 1) sh.getRange(2, 1, vals.length - 1, cap.length).clearContent();
    if (files.length) sh.getRange(2, 1, files.length, cap.length).setValues(files);
    return { ok: true };
  } finally { lock.releaseLock(); }
}

// Matriu de permisos (mòdul Administració del sistema, només admins globals): canvis [{ id_equip, id_modul (o *), nivell ('' = cap) }]
function permisosMatriuDesa_(ctx, req) {
  if (!ctx.global) return { ok: false, error: 'sense_permis' };
  const canvis = Array.isArray(req.canvis) ? req.canvis : [];
  const equips = llegeix_(FULL.eq).map((q) => q.id_equip), moduls = llegeix_(FULL.mod).map((m) => m.id_modul).concat(['*']);
  for (const c of canvis) {
    if (equips.indexOf(String(c.id_equip)) < 0) return { ok: false, error: 'id_equip_invalid', id_equip: c.id_equip };
    if (moduls.indexOf(String(c.id_modul)) < 0 || c.id_modul === 'sistema' || c.id_modul === 'equips') return { ok: false, error: 'peticio_invalida' };
    if (c.nivell && NIVELLS.indexOf(norm_(c.nivell)) < 0) return { ok: false, error: 'nivell_no_permes', id_equip: c.id_equip };
  }
  // Salvaguarda: l'equip directiu no es pot quedar sense «*» admin des del web (es canvia directament al full)
  if (canvis.some((c) => c.id_equip === 'EQ-DIR' && c.id_modul === '*' && norm_(c.nivell) !== 'admin')) return { ok: false, error: 'eq_dir_protegit' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName(FULL.perm);
    const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_);
    const ce = cap.indexOf('id_equip'), cm = cap.indexOf('id_modul'), cn = cap.indexOf('nivell');
    let files = vals.slice(1).filter((r) => r.join('') !== '');
    canvis.forEach((c) => {
      const eq = String(c.id_equip), mod = String(c.id_modul), nou = norm_(c.nivell || '');
      const abans = (files.filter((r) => String(r[ce]) === eq && String(r[cm]) === mod)[0] || [])[cn] || '';
      files = files.filter((r) => !(String(r[ce]) === eq && String(r[cm]) === mod));
      if (nou) { const r = cap.map(() => ''); r[ce] = eq; r[cm] = mod; r[cn] = nou; files.push(r); }
      if (norm_(abans) !== nou) historial_(ctx.email, 'permisos', FULL.perm, eq + ' · ' + mod, norm_(abans) + ' → ' + (nou || '(cap)'));
    });
    if (vals.length > 1) sh.getRange(2, 1, vals.length - 1, cap.length).clearContent();
    if (files.length) sh.getRange(2, 1, files.length, cap.length).setValues(files);
    return { ok: true };
  } finally { lock.releaseLock(); }
}

// ------------------------------------------------------------------ equips (només admins globals)
function equips_(ctx) {
  if (!ctx.global) return { ok: false, error: 'sense_permis' };
  const membres = llegeix_(FULL.memb);
  const perms = llegeix_(FULL.perm);
  // Persones que poden ser membres d'un equip: professorat i PAS (PAS 28)
  const pers = llegeix_(FULL.prof).map((p) => ({ id: p.id_professor, p: p, detall: p.especialitat || '' }))
    .concat(llegeix_(FULL.pas).map((p) => ({ id: p.id_pas, p: p, detall: 'PAS' })));
  const nomDe = (id) => { const x = pers.filter((y) => y.id === id)[0]; return x ? [x.p.nom, x.p.cognom1, x.p.cognom2].filter(Boolean).join(' ') : id; };
  return { ok: true, equips: llegeix_(FULL.eq).map((q) => ({ id_equip: q.id_equip, nom: q.nom, tipus: q.tipus || 'gestio', descripcio: q.descripcio || '',
    actiu: norm_(q.actiu) === 'no' ? 'no' : 'si', grups: llistaGrups_(q.grups),
    membres: q.id_equip === EQ_CLAUSTRE ? [] : membres.filter((m) => m.id_equip === q.id_equip).map((m) => nomDe(m.id_membre)),
    membres_ids: q.id_equip === EQ_CLAUSTRE ? [] : membres.filter((m) => m.id_equip === q.id_equip).map((m) => m.id_membre),
    automatic: q.id_equip === EQ_CLAUSTRE ? { des_de: String(ctx.cfg.claustre_des_de || ''), actiu: claustreActiu_(ctx.cfg) } : null,
    permisos: perms.filter((p) => p.id_equip === q.id_equip).map((p) => ({ modul: p.id_modul, nivell: p.nivell })) })),
    // PAS 63: mòduls en l'ordre de la portada (Professorat, PAS, Alumnat ESO…)
    moduls: llegeix_(FULL.mod).map((m, i) => ({ id: m.id_modul, nom: m.nom, grup: m.grup || 'Altres', o: Number(m.ordre) || 50, i: i })).sort((a, b) => a.o - b.o || a.i - b.i).map((m) => ({ id: m.id, nom: m.nom, grup: m.grup })), grups: GRUPS_ESO.concat(GRUPS_1BAT, GRUPS_2BAT),
    // Per triar membres: professorat i PAS que no són de baixa (els de baixa que ja hi són també surten)
    persones: pers.filter((x) => !deBaixa_(x.p) || membres.some((m) => m.id_membre === x.id))
      // PAS 32: «Cognoms, Nom», per ordre alfabètic del 1r cognom
      .map((x) => ({ id: x.id, nom: [x.p.cognom1, x.p.cognom2].filter(Boolean).join(' ') + (x.p.nom ? ', ' + x.p.nom : ''), especialitat: x.detall, baixa: deBaixa_(x.p),
        ordre: normNom_([x.p.cognom1, x.p.cognom2, x.p.nom].join(' ')) }))
      .sort((a, b) => a.ordre.localeCompare(b.ordre, 'ca')) };
}
function equipsDesa_(ctx, req) {
  if (!ctx.global) return { ok: false, error: 'sense_permis' };
  const llista = Array.isArray(req.equips) ? req.equips : [];
  const vist = {};
  for (const q of llista) {
    // PAS 34: el codi es normalitza (majúscules, sense accents ni espais) abans de comprovar-lo
    q.id_equip = codiEquip_(q.id_equip);
    const id = q.id_equip;
    if (!/^EQ-[A-Z0-9-]{1,20}$/.test(id)) return { ok: false, error: 'id_equip_invalid', id_equip: id || '(buit)' };
    if (vist[id]) return { ok: false, error: 'id_equip_repetit', id_equip: id };
    if (!String(q.nom || '').trim()) return { ok: false, error: 'nom_buit', camp: id };
    const tots = GRUPS_ESO.concat(GRUPS_1BAT, GRUPS_2BAT), dolent = llistaGrups_(q.grups).filter((g) => tots.indexOf(g) < 0)[0];
    if (dolent) return { ok: false, error: 'grup_desconegut', id_equip: id, grup: dolent };
    vist[id] = 1;
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName(FULL.eq);
    const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_);
    const antics = vals.slice(1).map((r) => String(r[cap.indexOf('id_equip')])).filter(Boolean);
    const treuen = antics.filter((id) => !vist[id]);
    if (treuen.length) return { ok: false, error: 'equip_no_es_pot_treure', equips: treuen };
    const files = llista.map((q) => cap.map((k) => ({ id_equip: String(q.id_equip).trim().toUpperCase(), nom: String(q.nom).trim(),
      tipus: q.tipus === 'docent' ? 'docent' : 'gestio', descripcio: String(q.descripcio || '').slice(0, 500), actiu: q.actiu === 'no' ? 'no' : 'si',
      grups: llistaGrups_(q.grups).join(', ') })[k] || ''));
    if (vals.length > 1) sh.getRange(2, 1, vals.length - 1, cap.length).clearContent();
    if (files.length) sh.getRange(2, 1, files.length, cap.length).setValues(files);
    historial_(ctx.email, 'equips', FULL.eq, '', JSON.stringify(llista.map((q) => q.id_equip + ':' + q.nom)).slice(0, 45000));
    return { ok: true };
  } finally { lock.releaseLock(); }
}

const codiEquip_ = (x) => {
  let c = String(x || '').trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s_.·]+/g, '-').replace(/[^A-Z0-9-]/g, '').replace(/-+/g, '-').replace(/-$/, '');
  if (c && !/^EQ-/.test(c)) c = 'EQ-' + c.replace(/^EQ/, '');
  return c;
};
// PAS 34 · Esborrar un equip (només admins globals; mai l'equip directiu): treu l'equip, els seus membres i els seus permisos
function equipEsborra_(ctx, req) {
  if (!ctx.global) return { ok: false, error: 'sense_permis' };
  const id = String(req.id_equip || '');
  if (id === 'EQ-DIR') return { ok: false, error: 'eq_dir_protegit' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActive();
    const treu = (nom) => {
      const sh = ss.getSheetByName(nom); if (!sh || sh.getLastRow() < 2) return 0;
      const vals = sh.getDataRange().getValues(), j = vals[0].map(norm_).indexOf('id_equip');
      const queden = vals.slice(1).filter((r) => String(r[j]) !== id && r.join('') !== ''), n = vals.length - 1 - queden.length;
      if (n) { sh.getRange(2, 1, vals.length - 1, vals[0].length).clearContent(); if (queden.length) sh.getRange(2, 1, queden.length, vals[0].length).setValues(queden); }
      return n;
    };
    if (!llegeix_(FULL.eq).some((q) => q.id_equip === id)) return { ok: false, error: 'id_equip_invalid', id_equip: id };
    const membres = treu(FULL.memb), permisos = treu(FULL.perm);
    treu(FULL.eq);
    historial_(ctx.email, 'esborra_equip', FULL.eq, id, JSON.stringify({ membres: membres, permisos: permisos }));
    return { ok: true, id_equip: id, membres: membres, permisos: permisos };
  } finally { lock.releaseLock(); }
}
// Membres d'un equip (des del mòdul Equips): substitueix la llista de membres d'aquell equip. Només admins globals.
function membresDesa_(ctx, req) {
  if (!ctx.global) return { ok: false, error: 'sense_permis' };
  const eq = String(req.id_equip || '');
  if (!llegeix_(FULL.eq).some((q) => q.id_equip === eq)) return { ok: false, error: 'id_equip_invalid', id_equip: eq };
  const ids = (Array.isArray(req.membres) ? req.membres.map(String) : []).filter((id, i, t) => t.indexOf(id) === i);
  const existents = llegeix_(FULL.prof).map((p) => p.id_professor).concat(llegeix_(FULL.pas).map((p) => p.id_pas));
  const dolents = ids.filter((id) => existents.indexOf(id) < 0);
  if (dolents.length) return { ok: false, error: 'no_existeix', ids: dolents };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName(FULL.memb);
    const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_);
    const ci = cap.indexOf('id_membre'), ce = cap.indexOf('id_equip'), cc = cap.indexOf('carrec');
    const antics = vals.slice(1).filter((r) => String(r[ce]) === eq);
    const queden = vals.slice(1).filter((r) => String(r[ce]) !== eq && r.join('') !== '');
    ids.forEach((id) => {
      const vell = antics.filter((r) => String(r[ci]) === id)[0];   // es conserva el càrrec dins l'equip
      const r = cap.map(() => ''); r[ce] = eq; r[ci] = id; if (vell && cc >= 0) r[cc] = vell[cc]; queden.push(r);
    });
    if (vals.length > 1) sh.getRange(2, 1, vals.length - 1, cap.length).clearContent();
    if (queden.length) sh.getRange(2, 1, queden.length, cap.length).setValues(queden);
    const abans = antics.map((r) => String(r[ci]));
    const entren = ids.filter((id) => abans.indexOf(id) < 0), surten = abans.filter((id) => ids.indexOf(id) < 0);
    historial_(ctx.email, 'membres', FULL.memb, eq, JSON.stringify({ entren: entren, surten: surten }));
    return { ok: true, entren: entren.length, surten: surten.length };
  } finally { lock.releaseLock(); }
}

// ------------------------------------------------------------------ utilitats de fulls
// Claus que tenen columna a la pestanya de dades (els calculats es generen en llegir: no ocupen espai)
function desats_(camps) { return camps.filter((c) => c.tipus !== 'calculat').map((c) => c.clau); }
function norm_(s) { return String(s == null ? '' : s).trim().toLowerCase(); }
function ara_() { return Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd HH:mm:ss'); }
// PAS 101 · VELOCITAT: en les accions de només lectura, cada full es llegeix una sola vegada per petició (abans, p. ex.,
// horaris_dades llegia el Professorat 6 vegades). La memòria dura només la petició; les accions que escriuen no la fan servir.
const ACCIONS_LECTURA_ = ['inici', 'dades', 'desiderata_dades', 'd2_dades', 'horaris_dades', 'ocupacio_dades', 'horari_editor_dades', 'horari_consulta_dades',
  'departaments_web_dades', 'carrecs_dades', 'calendari_dades', 'matricula_dades', 'sancions_dades'];   // (horari_declaracio_dades i treball_recerca_dades poden escriure: sense memòria)
// PAS 143: accions que escriuen però que també fan servir la memòria de lectures (cada full es llegeix un cop; el full que
// s'escriu se n'oblida: filaDepw_). Sense departaments_admin (canvia la configuració i la torna a llegir).
const ESCRIPTURES_MEMO_ = ['departaments_web_desa', 'departaments_web_imatge', 'departaments_estat'];
let MEMO_FULLS_ = null;
function clauFull_(full) { try { return full.getParent().getId() + '|' + full.getName(); } catch (e) { return ''; } }
function llegeixFull_(full) {
  const k = MEMO_FULLS_ && full ? clauFull_(full) : '';
  if (k && MEMO_FULLS_[k]) return MEMO_FULLS_[k].map((o) => Object.assign({}, o));   // còpia: qui la rep la pot modificar
  const r = llegeixFullSenseMemo_(full);
  if (k) MEMO_FULLS_[k] = r.map((o) => Object.assign({}, o));
  return r;
}
function llegeixFullSenseMemo_(full) {
  if (!full || full.getLastRow() < 2) return [];
  const vals = full.getDataRange().getDisplayValues();
  const cap = vals[0].map(norm_);
  return vals.slice(1).filter((r) => r.join('') !== '').map((r) => {
    const o = {};
    cap.forEach((k, i) => { if (k) o[k] = String(r[i] == null ? '' : r[i]).trim(); });
    return o;
  });
}
function llegeix_(nom) { return llegeixFull_(SpreadsheetApp.getActive().getSheetByName(nom)); }
function llegeixConfig_() {
  if (MEMO_FULLS_ && CTX_CFG_) return Object.assign({}, CTX_CFG_);   // PAS 101: en una lectura, la configuració del context
  const cfg = {};
  CONFIG_PER_DEFECTE.forEach((c) => { cfg[c[0]] = c[1]; });
  llegeix_(FULL.conf).forEach((r) => { if (r.clau) cfg[r.clau] = r.valor; });
  return cfg;
}
function historial_(usuari, accio, taula, id, detall) {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.hist);
  // PAS 107: si s'actua en nom d'un altre docent («Entra com a»), es veuen els dos: «admin@… (com a docent@…)»
  if (COM_A_) usuari = COM_A_.real + ' (com a ' + COM_A_.docent + ')';
  if (sh) sh.appendRow([ara_(), usuari, accio, taula, id, detall || '']);
  if (TAULES_CTX_().indexOf(taula) >= 0) invalidaCtx_();
}
/** Pestanya de dades d'un mòdul (al seu fitxer): la crea si no hi és i hi afegeix les columnes que falten */
function fullModul_(M, camps) {
  const ss = M.ss();
  const cap = [M.id].concat(desats_(camps), M.registre ? ['desat_per'] : ['data', 'desat_per']);
  let sh = ss.getSheetByName(M.full);
  if (!sh) {
    sh = ss.insertSheet(M.full);
    sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).setNumberFormat('@');   // text pla: dates i codis no es transformen
    sh.getRange(1, 1, 1, cap.length).setValues([cap]).setFontWeight('bold'); sh.setFrozenRows(1);
    return sh;
  }
  const actual = sh.getLastColumn() > 0 ? sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_) : [];
  const falten = cap.filter((k) => actual.indexOf(k) < 0);
  if (falten.length) {
    sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).setNumberFormat('@');
    sh.getRange(1, actual.length + 1, 1, falten.length).setValues([falten]).setFontWeight('bold');
  }
  return sh;
}
/** Pestanya del nucli (config, equips…): la crea si no hi és i hi afegeix al final les columnes que falten */
function assegura_(nom) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(nom);
  const cap = (CAP[nom] || []).slice();
  if (!sh) {
    sh = ss.insertSheet(nom);
    if (cap.length) { sh.getRange(1, 1, 1, cap.length).setValues([cap]).setFontWeight('bold'); sh.setFrozenRows(1); }
    return sh;
  }
  if (!cap.length) return sh;
  const actual = sh.getLastColumn() > 0 ? sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_) : [];
  const falten = cap.filter((k) => actual.indexOf(k) < 0);
  if (falten.length) sh.getRange(1, actual.length + 1, 1, falten.length).setValues([falten]).setFontWeight('bold');
  return sh;
}

// ---------------------------------------------------------------------------------------------
// Execució manual des de l'editor: crea les pestanyes, la configuració, els mòduls, els camps inicials,
// l'equip de direcció amb el permís admin a tots els mòduls i, si config › db_alumnat ja hi és, la pestanya
// «alumnes» d'ijm_alumnat_db. Adapta els fulls de versions anteriors. No esborra dades.
function configura() {
  invalidaCtx_();
  const ss = SpreadsheetApp.getActive();
  canviaNomsPAS24_();
  canviaMembresPAS28_();   // abans d'assegura_: si no, afegiria una columna id_membre buida
  [FULL.conf, FULL.eq, FULL.memb, FULL.mod, FULL.perm, FULL.camps, FULL.hist].forEach((n) => assegura_(n));
  const conf = ss.getSheetByName(FULL.conf);
  if (conf.getLastRow() < 1) conf.getRange(1, 1, 1, 3).setValues([['clau', 'valor', 'descripcio']]).setFontWeight('bold');
  const claus = llegeix_(FULL.conf).map((r) => r.clau);
  CONFIG_PER_DEFECTE.forEach((c) => { if (claus.indexOf(c[0]) < 0) conf.appendRow(c); });
  const mods = llegeix_(FULL.mod).map((m) => m.id_modul);
  assegura_(FULL.mod);
  MODULS_PER_DEFECTE.forEach((m) => { if (mods.indexOf(m[0]) < 0) ss.getSheetByName(FULL.mod).appendRow(m); });
  migraGrupHorarisPAS95_(ss);
  // PAS 49: grup de cada mòdul a la portada (només s'omple si és buit: es pot canviar a la pestanya moduls)
  const shMods = ss.getSheetByName(FULL.mod), vMods = shMods.getDataRange().getValues(), cMods = vMods[0].map(norm_), cg = cMods.indexOf('grup');
  if (cg >= 0) for (let i = 1; i < vMods.length; i++) { const d = MODULS_PER_DEFECTE.filter((m) => m[0] === vMods[i][0])[0]; if (d && d[5] && !String(vMods[i][cg] || '').trim()) shMods.getRange(i + 1, cg + 1).setValues([[d[5]]]); }
  const esquema = Number(llegeixConfig_().esquema) || 0;
  const profNou = !llegeix_(FULL.camps).some((c) => c.modul === 'professorat');
  canviaModulsPAS29_();
  if (llegeix_(FULL.camps).some((c) => c.modul === 'alumnat')) { canviaCampsAlumnatPAS28_(); sincronitzaCamps_('alumnat', CAMPS_ALUMNAT, ['nivell', 'grup_anterior', 'grup_actual', 'estat']); canviaCampsAlumnatPAS141_(); }
  if (llegeix_(FULL.camps).some((c) => c.modul === 'batxillerat')) sincronitzaCamps_('batxillerat', CAMPS_BATXILLERAT, ['nivell', 'grup_anterior', 'grup_actual', 'estat']);
  canviaOrdreModulsPAS30_();
  treuMembresDeBaixa_();
  marcaFitxesProva_();
  if (llegeix_(FULL.camps).some((c) => c.modul === 'professorat')) { sincronitzaCamps_('professorat', CAMPS_PROFESSORAT, ['estat', 'situacio']); canviaCampsProfessoratPAS30_(); }
  if (llegeix_(FULL.camps).some((c) => c.modul === 'pas')) { sincronitzaCamps_('pas', CAMPS_PAS, ['estat']); arxivaCamps_('pas', PAS_ARXIVATS); }
  [['professorat', CAMPS_PROFESSORAT], ['alumnat', CAMPS_ALUMNAT], ['batxillerat', CAMPS_BATXILLERAT], ['pas', CAMPS_PAS], ['control_entrada', CAMPS_CONTROL], ['amonestacions', CAMPS_AMONESTACIONS], ['consell_orientador', CAMPS_CONSELL], ['curriculum', CAMPS_CURRICULUM], ['curriculum_grups', CAMPS_CURR_GRUPS]].forEach((x) => {
    if (!llegeix_(FULL.camps).some((c) => c.modul === x[0])) {
      const sh = ss.getSheetByName(FULL.camps);
      const t = ETAPES[x[0]] ? titolsGrups_(cursDe_(llegeixConfig_(), x[0])) : {};
      sh.getRange(sh.getLastRow() + 1, 1, x[1].length, 11).setValues(x[1].map((c, i) => [x[0], c[0], t[c[0]] || c[1], c[2], c[3], c[4], c[5], c[6], c[7], i + 1, 'si']));
    }
  });
  actualitzaProfessorat_();
  if (esquema < 24 && !profNou) visibilitatConsultaPAS24_();
  canviaCodisPAS25_();
  fullModul_(MODULS.professorat, campsDe_('professorat', true));
  fullModul_(MODULS.pas, campsDe_('pas', true));
  sembraCurriculum_();
  fullModul_(MODULS.curriculum_grups, campsDe_('curriculum_grups', true));
  if (String(llegeixConfig_().db_alumnat || '').trim()) {
    canviaAlumnesPAS28_();
    fullModul_(MODULS.alumnat, campsDe_('alumnat', true));
    fullModul_(MODULS.batxillerat, campsDe_('batxillerat', true));
    if (llegeix_(FULL.camps).some((c) => c.modul === 'control_entrada')) sincronitzaCamps_('control_entrada', CAMPS_CONTROL);   // PAS 72
    fullModul_(MODULS.control_entrada, campsDe_('control_entrada', true));
    estatEntradesPAS72_();
    fullSancions_();
    if (llegeix_(FULL.camps).some((c) => c.modul === 'amonestacions')) sincronitzaCamps_('amonestacions', CAMPS_AMONESTACIONS);   // PAS 76: estat i sanció
    fullModul_(MODULS.amonestacions, campsDe_('amonestacions', true));
    estatsPAS76_();
    try { actualitzaCamp_('amonestacions', 'estat', { valors: 'blanc|groc|vermell|verd' }); } catch (e) { Logger.log('PAS 143 estat amonestacions: ' + e); }   // PAS 143: groc = obsoleta
    try { const t = transfereixSubstitucions_('configura'); if (t) Logger.log('Substitucions: ' + t + ' assignacions/sessions transferides al substitut.'); } catch (e) { Logger.log('Substitucions: ' + e); }   // PAS 79
    fullModul_(MODULS.amonestacions, campsDe_('amonestacions', true));
    fullModul_(MODULS.consell_orientador, campsDe_('consell_orientador', true));
    fullMatricula_();   // PAS 70
    ompleNivellPAS28_();
    Logger.log('ijm_alumnat_db: pestanyes «alumnes» (ESO), «alumnes_bat» (batxillerat), «entrades» (control d\'entrada) i «amonestacions» a punt.');
  } else Logger.log('Encara no hi ha config › db_alumnat: el mòdul Alumnat no funcionarà fins que hi poseu l\'URL d\'ijm_alumnat_db.');
  if (!llegeix_(FULL.eq).some((q) => q.id_equip === 'EQ-DIR')) ss.getSheetByName(FULL.eq).appendRow(['EQ-DIR', 'Equip directiu', 'gestio', 'Administració de GESTIO', 'si']);
  if (!llegeix_(FULL.perm).some((p) => p.id_equip === 'EQ-DIR' && p.id_modul === '*')) ss.getSheetByName(FULL.perm).appendRow(['EQ-DIR', '*', 'admin']);
  creaEquipsTutoria4t_();
  sincronitzaCamps_('curriculum', CAMPS_CURRICULUM);
  fullModul_(MODULS.curriculum, campsDe_('curriculum', true));
  migraGrupsPAS45_();
  // PAS 47: Desiderata (full, equip «Caps de departament» sense membres i el seu permís d'edició)
  assegura_(FULL.des);
  assegura_(FULL.dep);
  // PAS 48: nomenclatura «departament/àmbit»
  const shEq = SpreadsheetApp.getActive().getSheetByName(FULL.eq), veq = shEq.getDataRange().getValues();
  for (let i = 1; i < veq.length; i++) if (veq[i][0] === 'EQ-CAPS' && veq[i][1] === 'Caps de departament') shEq.getRange(i + 1, 2, 1, 3).setValues([['Caps de departament/àmbit', veq[i][2], 'Caps de departament/àmbit: Desiderata, Edició pàgina web departaments/àmbits i Llibres de text (els membres es posen sols des de Currículum › Assignacions › Càrrecs)']]);
  const shMod = SpreadsheetApp.getActive().getSheetByName(FULL.mod), vmod = shMod.getDataRange().getValues();
  // PAS 151: el mòdul «Equips i permisos» es diu «Administració del sistema» (només si encara té el nom antic)
  // PAS 152: l'id del mòdul passa de «equips» a «sistema» (enllaç #sistema); també els permisos i els destacats que el nomenin
  for (let i = 1; i < vmod.length; i++) if (vmod[i][0] === 'equips') { shMod.getRange(i + 1, 1).setValues([['sistema']]); vmod[i][0] = 'sistema'; }
  if (vmod.filter((r) => r[0] === 'sistema').length > 1) { for (let i = vmod.length - 1; i >= 1; i--) if (vmod[i][0] === 'sistema' && vmod.slice(1, i).some((r) => r[0] === 'sistema')) { shMod.deleteRow(i + 1); vmod.splice(i, 1); } }
  { const sp = SpreadsheetApp.getActive().getSheetByName(FULL.perm); if (sp && sp.getLastRow() > 1) { const vp = sp.getDataRange().getValues(), cm = vp[0].map(norm_).indexOf('id_modul');
      if (cm >= 0) for (let i = 1; i < vp.length; i++) if (vp[i][cm] === 'equips') sp.getRange(i + 1, cm + 1).setValue('sistema'); } }
  { const spr = SpreadsheetApp.getActive().getSheetByName(FULL.pref); if (spr && spr.getLastRow() > 1) { const vr = spr.getDataRange().getValues(), cd = vr[0].map(norm_).indexOf('destacats');
      if (cd >= 0) for (let i = 1; i < vr.length; i++) if (/(^|,)\s*equips\s*(,|$)/.test(String(vr[i][cd]))) spr.getRange(i + 1, cd + 1).setValue(String(vr[i][cd]).split(',').map((x) => x.trim() === 'equips' ? 'sistema' : x.trim()).join(',')); } }
  for (let i = 1; i < vmod.length; i++) if (vmod[i][0] === 'sistema' && String(vmod[i][1]) === 'Equips i permisos') { const d = MODULS_PER_DEFECTE.filter((m) => m[0] === 'sistema')[0]; shMod.getRange(i + 1, 2, 1, 2).setValues([[d[1], d[2]]]); }
  // PAS 80: el mòdul Departaments/àmbits es diu «Edició pàgina web departaments/àmbits» (només si encara té el nom antic)
  for (let i = 1; i < vmod.length; i++) if (vmod[i][0] === 'departaments' && String(vmod[i][1]) === 'Departaments/àmbits') shMod.getRange(i + 1, 2).setValues([['Edició pàgina web departaments/àmbits']]);
  for (let i = 1; i < veq.length; i++) if (veq[i][0] === 'EQ-CAPS' && /Desiderata › Departaments/.test(String(veq[i][3] || ''))) shEq.getRange(i + 1, 4).setValues([['Caps de departament/àmbit: Desiderata, Edició pàgina web departaments/àmbits i Llibres de text (els membres es posen sols des de Currículum › Assignacions › Càrrecs)']]);
  for (let i = 1; i < vmod.length; i++) if (vmod[i][0] === 'desiderata' || vmod[i][0] === 'horaris') shMod.getRange(i + 1, 3).setValues([[MODULS_PER_DEFECTE.filter((m) => m[0] === vmod[i][0])[0][2]]]);
  webInicial_();   // PAS 186: els primers destacats i la primera notícia (només la primera vegada)
  // PAS 187: el web és a institutjoanmiro.cat: el logo dels PDF, si encara era el de l'adreça antiga
  { const sc = SpreadsheetApp.getActive().getSheetByName(FULL.conf); if (sc && sc.getLastRow() > 1) { const vc = sc.getDataRange().getValues();
    for (let i = 1; i < vc.length; i++) if (vc[i][0] === 'logo_pdf' && /institutjoanmiro\.netlify\.app/.test(String(vc[i][1]))) sc.getRange(i + 1, 2).setValue(String(vc[i][1]).replace('institutjoanmiro.netlify.app', 'institutjoanmiro.cat')); } }
  // PAS 182b: la revista es diu «MésJoanmi» (si la descripció encara és la del PAS 181, es posa la nova)
  for (let i = 1; i < vmod.length; i++) if (vmod[i][0] === 'revista' && /Revista Joanmi/.test(String(vmod[i][2]))) shMod.getRange(i + 1, 3).setValues([[MODULS_PER_DEFECTE.filter((m) => m[0] === 'revista')[0][2]]]);
  if (!llegeix_(FULL.eq).some((q) => q.id_equip === 'EQ-CAPS')) SpreadsheetApp.getActive().getSheetByName(FULL.eq).appendRow(['EQ-CAPS', 'Caps de departament/àmbit', 'gestio', 'Caps de departament/àmbit: Desiderata, Edició pàgina web departaments/àmbits i Llibres de text (els membres es posen sols des de Currículum › Assignacions › Càrrecs)', 'si', '']);
  if (!llegeix_(FULL.perm).some((x) => x.id_equip === 'EQ-CAPS' && x.id_modul === 'desiderata')) SpreadsheetApp.getActive().getSheetByName(FULL.perm).appendRow(['EQ-CAPS', 'desiderata', 'edicio']);
  // PAS 75: els caps de departament/àmbit editen la pàgina web del seu departament (mòdul Departaments/àmbits)
  if (!llegeix_(FULL.perm).some((x) => x.id_equip === 'EQ-CAPS' && x.id_modul === 'departaments')) SpreadsheetApp.getActive().getSheetByName(FULL.perm).appendRow(['EQ-CAPS', 'departaments', 'edicio']);
  for (let i = 1; i < veq.length; i++) if (veq[i][0] === 'EQ-CAPS' && /^Caps de departament\/àmbit: Desiderata i Edició pàgina web departaments\/àmbits \(/.test(String(veq[i][3] || ''))) shEq.getRange(i + 1, 4).setValues([[String(veq[i][3]).replace('Desiderata i Edició pàgina web departaments/àmbits', 'Desiderata, Edició pàgina web departaments/àmbits i Llibres de text')]]);   // PAS 88
  if (!llegeix_(FULL.perm).some((x) => x.id_equip === 'EQ-CAPS' && x.id_modul === 'llibres')) SpreadsheetApp.getActive().getSheetByName(FULL.perm).appendRow(['EQ-CAPS', 'llibres', 'edicio']);   // PAS 88
  try { if (idLlibres_()) vinculaLlibres(); } catch (e) { Logger.log('joanmiro_db: ' + e.message); }
  try { migraCarrecs_(); } catch (e) { Logger.log('Càrrecs: ' + e.message); }   // PAS 89
  try { if (afegeixAcollida_()) Logger.log('Currículum: matèria «Acollida» afegida (ESO-BAT X). Reviseu-ne les hores i genereu els grups.'); } catch (e) { Logger.log('Acollida: ' + e.message); }   // PAS 92
  try { const n = transfereixSubstitucions_('configura'); if (n) Logger.log('Substitucions: ' + n + ' assignacions retornades o transferides (Currículum, horari i desiderata).'); } catch (e) { Logger.log('Substitucions: ' + e.message); }   // PAS 90
  fullDep_(FULL_DEPW_, CAP_DEPW_); fullDep_(FULL_DEPP_, CAP_DEPP_);
  actualitzaCamp_('curriculum', 'grups', { actiu: 'no' });
  sincronitzaCamps_('curriculum_grups', CAMPS_CURR_GRUPS);
  posaOrigenCamp_('curriculum_grups', 'hores', 'gestio');
  posaOrigenCamp_('curriculum_grups', 'grup', 'clickedu');
  fullModul_(MODULS.curriculum_grups, campsDe_('curriculum_grups', true));
  // PAS 42: hores lectives del professorat (l'antic «Hores lectives de classe» passa a ser el total calculat)
  sincronitzaCamps_('professorat', CAMPS_PROFESSORAT);
  CAMPS_PROFESSORAT.filter((c) => c[0] === 'hores_lectives' || c[0] === 'total_lectives').forEach((c) => actualitzaCamp_('professorat', c[0], { nom: c[1], tipus: c[2], valors: c[3] }));
  fullModul_(MODULS.professorat, campsDe_('professorat', true));
  ordenaLlistes_([['professorat', 'especialitat'], ['curriculum', 'especialitat'], ['curriculum_grups', 'especialitat']]);
  fullCalendari_();   // PAS 56
  // PAS 59: l'estat «substitut» passa a «actiu» (que és substitut ho diu la situació laboral); nivell ESO-BAT al currículum
  if (esquema < 59) {
    actualitzaCamp_('professorat', 'estat', { valors: 'actiu|baixa laboral|permís|baixa' });
    actualitzaCamp_('curriculum', 'nivell', { valors: NIVELLS_ESO.concat(NIVELLS_BAT, [NIVELL_MULTI]).join('|') });
    const shP = ss.getSheetByName(FULL.prof);
    if (shP && shP.getLastRow() > 1) { const vp = shP.getDataRange().getValues(), cpE = vp[0].map(norm_).indexOf('estat');
      if (cpE >= 0) for (let i = 1; i < vp.length; i++) if (norm_(vp[i][cpE]) === 'substitut') shP.getRange(i + 1, cpE + 1).setValues([['actiu']]); }
  }
  // PAS 58: equip «Claustre (tot el professorat)» amb consulta als mòduls bàsics (membres automàtics; vegeu context_)
  if (!llegeix_(FULL.eq).some((q) => q.id_equip === EQ_CLAUSTRE)) ss.getSheetByName(FULL.eq).appendRow([EQ_CLAUSTRE, 'Claustre (tot el professorat)', 'docent', 'Tot el professorat en actiu, automàticament (no cal afegir-hi membres). Data d\'inici: config › claustre_des_de.', 'si']);
  MODULS_CLAUSTRE.forEach((m) => { if (!llegeix_(FULL.perm).some((x) => x.id_equip === EQ_CLAUSTRE && x.id_modul === m)) ss.getSheetByName(FULL.perm).appendRow([EQ_CLAUSTRE, m, 'consulta']); });
  // PAS 57: les hores (lectives, tutories, atenció individual i reduccions) es veuen i es canvien al mòdul Ocupació; a la
  // graella del Professorat s'arxiven (les dades es queden al full professorat, on les llegeixen els altres mòduls)
  if (esquema < 57) LECTIVES_ALUMNAT.concat(LECTIVES_REDUCCIONS).map((x) => x[0]).concat(['hores_lectives', 'total_lectives']).forEach((k) => actualitzaCamp_('professorat', k, { actiu: 'no' }));
  if (esquema < 69) canviaModulsPAS69_();
  columnesOcupacio_();
  // PAS 81: pestanyes del full notificacions_db (si config › db_notificacions hi és)
  try { if (idNotif_()) { [NOTIF_SUBS_, NOTIF_MSG_].forEach((n) => fullNotif_(n)); const sn = ssNotif_(); ['Full 1', 'Full1', 'Sheet1', 'Hoja 1'].forEach((n) => { const f = sn.getSheetByName(n); if (f && f.getLastRow() === 0 && sn.getSheets().length > 1) sn.deleteSheet(f); }); } } catch (e) { Logger.log('notificacions_db: ' + e.message); }
  posaConfig_('esquema', String(ESQUEMA));
  ['Full 1', 'Full1', 'Sheet1', 'Hoja 1'].forEach((n) => { const f = ss.getSheetByName(n); if (f && f.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(f); });
  Logger.log('Fet. Pestanyes: ' + ss.getSheets().map((s) => s.getName()).join(', '));
}
// PAS 38: un equip de tutoria per grup de 4t d'ESO (amb el grup i edició al consell orientador). Els membres els posa direcció.
function creaEquipsTutoria4t_() {
  const ss = SpreadsheetApp.getActive(), eq = llegeix_(FULL.eq), perm = llegeix_(FULL.perm);
  const shE = ss.getSheetByName(FULL.eq), capE = shE.getRange(1, 1, 1, shE.getLastColumn()).getDisplayValues()[0].map(norm_);
  const fets = [];
  ['4t ESO A', '4t ESO B', '4t ESO C', '4t ESO D'].forEach((g) => {
    const id = 'EQ-TUT' + g.replace(/\s+/g, '').toUpperCase();
    if (!eq.some((q) => q.id_equip === id)) {
      const o = { id_equip: id, nom: 'Tutoria ' + g, tipus: 'docent', descripcio: 'Tutor/a de ' + g + ': consell orientador del grup', actiu: 'si', grups: g };
      shE.appendRow(capE.map((k) => (o[k] !== undefined ? o[k] : ''))); fets.push(id);
    }
    if (!perm.some((p) => p.id_equip === id && p.id_modul === 'consell_orientador')) ss.getSheetByName(FULL.perm).appendRow([id, 'consell_orientador', 'edicio']);
  });
  if (fets.length) Logger.log('Equips de tutoria creats (cal posar-hi el tutor/a des d\'Administració del sistema): ' + fets.join(', '));
}
// PAS 40: ordena alfabèticament les opcions d'aquests desplegables (pestanya «camps»); no afegeix ni treu cap opció
function posaOrigenCamp_(modul, clau, origen) {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.camps);
  const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_), cm = cap.indexOf('modul'), cc = cap.indexOf('clau'), co = cap.indexOf('origen');
  for (let i = 1; i < vals.length; i++) if (vals[i][cm] === modul && vals[i][cc] === clau && vals[i][co] !== origen) sh.getRange(i + 1, co + 1).setValues([[origen]]);
}
function actualitzaCamp_(modul, clau, o) {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.camps);
  const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_), cm = cap.indexOf('modul'), cc = cap.indexOf('clau');
  for (let i = 1; i < vals.length; i++) if (vals[i][cm] === modul && vals[i][cc] === clau) Object.keys(o).forEach((k) => { const j = cap.indexOf(k); if (j >= 0 && String(vals[i][j]) !== String(o[k])) sh.getRange(i + 1, j + 1).setValues([[o[k]]]); });
}
function ordenaLlistes_(llista) {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.camps);
  if (!sh || sh.getLastRow() < 2) return;
  const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_), cm = cap.indexOf('modul'), cc = cap.indexOf('clau'), cv = cap.indexOf('valors');
  for (let i = 1; i < vals.length; i++) {
    if (!llista.some((x) => x[0] === vals[i][cm] && x[1] === vals[i][cc])) continue;
    const ops = String(vals[i][cv] || '').split('|').map((x) => x.trim()).filter(Boolean);
    const ord = ops.slice().sort((a, b) => a.localeCompare(b, 'ca')).join('|');
    if (ord !== ops.join('|')) sh.getRange(i + 1, cv + 1).setValues([[ord]]);
  }
}
function posaConfig_(clau, valor) {
  invalidaCtx_();
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.conf);
  const vals = sh.getDataRange().getValues();
  for (let i = 1; i < vals.length; i++) if (String(vals[i][0]).trim() === clau) { sh.getRange(i + 1, 2).setValues([[valor]]); return; }
  sh.appendRow([clau, valor, '']);
}

// PAS 24: «persones» → «professorat» i «id_persona» → «id_professor» (pestanya de dades i membres)
function canviaNomsPAS24_() {
  const ss = SpreadsheetApp.getActive();
  const antiga = ss.getSheetByName('persones');
  if (antiga && !ss.getSheetByName(FULL.prof)) { antiga.setName(FULL.prof); Logger.log('Pestanya «persones» → «professorat».'); }
  [FULL.prof, FULL.memb].forEach((n) => {
    const sh = ss.getSheetByName(n);
    if (!sh || sh.getLastColumn() < 1) return;
    const cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0];
    const j = cap.map(norm_).indexOf('id_persona');
    if (j >= 0) { sh.getRange(1, j + 1, 1, 1).setValues([['id_professor']]); Logger.log(n + ': id_persona → id_professor.'); }
  });
}
// PAS 25: els codis del professorat passen de PER-0001 a PRO-0001 (pestanyes professorat i membres).
// L'historial antic es deixa tal com era. Es pot repetir: si ja no hi ha cap PER-, no fa res.
function canviaCodisPAS25_() {
  const ss = SpreadsheetApp.getActive();
  let n = 0;
  [FULL.prof, FULL.memb].forEach((nom) => {
    const sh = ss.getSheetByName(nom);
    if (!sh || sh.getLastRow() < 2) return;
    const cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_);
    const j = cap.indexOf('id_professor') >= 0 ? cap.indexOf('id_professor') : cap.indexOf('id_membre');
    if (j < 0) return;
    const rg = sh.getRange(2, j + 1, sh.getLastRow() - 1, 1), vals = rg.getDisplayValues();
    let canvi = false;
    const nous = vals.map((r) => { const v = String(r[0]); if (/^PER-\d+$/.test(v)) { canvi = true; n++; return ['PRO-' + v.slice(4)]; } return [v]; });
    if (canvi) rg.setValues(nous);
  });
  if (n) { historial_('configura', 'actualitzacio', FULL.prof, '', 'codis PER- → PRO- (' + n + ' cel·les)'); Logger.log('Codis del professorat: PER- → PRO- (' + n + ' cel·les).'); }
}
// PAS 28 · membres: la columna id_professor passa a id_membre (hi poden anar codis PRO-… i PAS-…). Es pot repetir.
function canviaMembresPAS28_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.memb);
  if (!sh || sh.getLastColumn() < 1) return;
  const cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_);
  const j = cap.indexOf('id_professor');
  if (j >= 0 && cap.indexOf('id_membre') < 0) { sh.getRange(1, j + 1, 1, 1).setValues([['id_membre']]); Logger.log('membres: id_professor → id_membre.'); }
}
// PAS 28 · camps de l'alumnat: grup_2526 → grup_anterior, grup_2627 → grup_actual (ja no obligatori: després del
// tancament queda per assignar), i dos camps nous: «nivell» (obligatori, després dels cognoms) i «decisio_final»
// (després de l'estat). Els títols dels grups surten de config › curs. Es pot repetir.
function canviaCampsAlumnatPAS28_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.camps);
  const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_);
  const iC = (k) => cap.indexOf(k);
  const propis = vals.slice(1).filter((r) => String(r[iC('modul')]) === 'alumnat')
    .sort((a, b) => (Number(a[iC('ordre')]) || 0) - (Number(b[iC('ordre')]) || 0));
  const altres = vals.slice(1).filter((r) => String(r[iC('modul')]) !== 'alumnat' && r.join('') !== '');
  const claus = propis.map((r) => String(r[iC('clau')]));
  if (claus.indexOf('grup_2526') < 0 && claus.indexOf('grup_2627') < 0 && claus.indexOf('nivell') >= 0 && claus.indexOf('decisio_final') >= 0) return;
  const titols = titolsGrups_(llegeixConfig_().curs);
  const def = (clau) => { const c = CAMPS_ALUMNAT.filter((x) => x[0] === clau)[0]; const r = cap.map(() => '');
    [['modul', 'alumnat'], ['clau', c[0]], ['nom', c[1]], ['tipus', c[2]], ['valors', c[3]], ['obligatori', c[4]], ['unic', c[5]],
      ['visible_des_de', c[6]], ['origen', c[7]], ['actiu', 'si']].forEach((kv) => { if (iC(kv[0]) >= 0) r[iC(kv[0])] = kv[1]; });
    return r; };
  const nous = [];
  propis.forEach((r) => {
    const k = String(r[iC('clau')]);
    if (k === 'grup_2526') { r[iC('clau')] = 'grup_anterior'; r[iC('nom')] = titols.grup_anterior; }
    if (k === 'grup_2627') { r[iC('clau')] = 'grup_actual'; r[iC('nom')] = titols.grup_actual; r[iC('obligatori')] = 'no'; }
    if (k === 'grup_2526' && claus.indexOf('nivell') < 0) nous.push(def('nivell'));
    nous.push(r);
    if (k === 'estat' && claus.indexOf('decisio_final') < 0) nous.push(def('decisio_final'));
  });
  if (!nous.some((r) => String(r[iC('clau')]) === 'nivell')) nous.splice(Math.min(3, nous.length), 0, def('nivell'));
  if (!nous.some((r) => String(r[iC('clau')]) === 'decisio_final')) nous.push(def('decisio_final'));
  nous.forEach((r, i) => { r[iC('ordre')] = i + 1; });
  const totes = altres.concat(nous);
  if (vals.length > 1) sh.getRange(2, 1, vals.length - 1, cap.length).clearContent();
  sh.getRange(2, 1, totes.length, cap.length).setValues(totes);
  historial_('configura', 'actualitzacio', FULL.camps, 'alumnat', 'grup_2526 → grup_anterior, grup_2627 → grup_actual, + nivell, + decisio_final');
  Logger.log('Camps de l\'alumnat: grups renomenats, nivell i decisió final afegits.');
}
// PAS 28 · pestanya alumnes: les capçaleres grup_2526 / grup_2627 passen a grup_anterior / grup_actual. Es pot repetir.
function canviaAlumnesPAS28_() {
  const sh = ssAlumnat_().getSheetByName(FULL.alu);
  if (!sh || sh.getLastColumn() < 1) return;
  const cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0];
  let canvi = false;
  const nou = cap.map((k) => { const n = norm_(k); if (n === 'grup_2526') { canvi = true; return 'grup_anterior'; } if (n === 'grup_2627') { canvi = true; return 'grup_actual'; } return k; });
  if (canvi) { sh.getRange(1, 1, 1, nou.length).setValues([nou]); Logger.log('alumnes: grup_2526/grup_2627 → grup_anterior/grup_actual.'); }
}
// PAS 28 · omple el nivell (buit) a partir del grup actual: «2n ESO B» → «2n ESO»
function ompleNivellPAS28_() {
  const sh = ssAlumnat_().getSheetByName(FULL.alu);
  if (!sh || sh.getLastRow() < 2) return;
  const cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_);
  const jn = cap.indexOf('nivell'), jg = cap.indexOf('grup_actual');
  if (jn < 0 || jg < 0) return;
  const n = sh.getLastRow() - 1;
  const niv = sh.getRange(2, jn + 1, n, 1).getDisplayValues(), grp = sh.getRange(2, jg + 1, n, 1).getDisplayValues();
  let omplerts = 0;
  const nous = niv.map((r, i) => { if (String(r[0]).trim()) return [r[0]]; const g = String(grp[i][0]); const v = NIVELLS_ESO.filter((x) => g.indexOf(x) === 0)[0] || ''; if (v) omplerts++; return [v]; });
  if (omplerts) { sh.getRange(2, jn + 1, n, 1).setValues(nous); historial_('configura', 'actualitzacio', FULL.alu, '', 'nivell omplert a ' + omplerts + ' files'); Logger.log('alumnes: nivell omplert a ' + omplerts + ' files.'); }
}

// ------------------------------------------------------------------ tancament de curs (ALUMNAT ESO i BATXILLERAT) · PAS 28-29
// Qui té edició del mòdul (coordinacions de nivell). Totes les files que no són de baixa han de tenir «Decisió final».
//   promociona → nivell següent, estat «promociona»   · repeteix → mateix nivell, estat «repeteix 1r/2n…» («repeteix 1r BAT»…)
//   baixa      → estat «baixa»                         · a totes: grup actual → grup anterior, grup actual buit (per assignar)
//   L'últim nivell de l'etapa (4t ESO, 2n BAT) que promociona acaba l'etapa: estat «baixa». L'alumnat que passa de 4t a
//   1r de batxillerat s'hi dona d'alta amb la importació de la matrícula (Importa fitxer).
// Abans de canviar res es copia la pestanya (copia_<curs>_<data>); després el curs del mòdul avança i els títols dels grups canvien.
function tancaCurs_(ctx, req) {
  const modul = String(req.modul || 'alumnat'), M = MODULS[modul], E = ETAPES[modul];
  if (!M || !E) return { ok: false, error: 'peticio_invalida' };
  if (!pot_(ctx, modul, 'edicio') || (ctx.abast && ctx.abast(modul))) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const curs = cursDe_(ctx.cfg, modul);
  if (!/^\d{4}-\d{4}$/.test(curs)) return { ok: false, error: 'curs_invalid' };
  if (String(req.curs || '') !== curs) return { ok: false, error: 'curs_canviat', curs: curs };   // ja l'ha tancat algú altre
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const camps = campsDe_(modul, true);
    const valorsNivell = ((camps.filter((c) => c.clau === 'nivell')[0] || {}).valors || '').split('|').map((x) => x.trim()).filter(Boolean);
    const sh = fullModul_(M, camps);
    const vals = sh.getDataRange().getDisplayValues(), cap = vals[0].map(norm_);
    const col = (k) => cap.indexOf(k);
    ['nivell', 'grup_anterior', 'grup_actual', 'estat', 'decisio_final'].forEach((k) => { if (col(k) < 0) throw new Error('falta_columna_' + k); });
    const files = vals.slice(1).map((r, i) => ({ fila: i + 2, r: r })).filter((f) => f.r.join('') !== '');
    const pendents = [], sensNivell = [], falta = {};
    files.forEach((f) => {
      const o = {}; cap.forEach((k, j) => { if (k) o[k] = String(f.r[j] || '').trim(); });
      f.o = o;
      if (deBaixa_(o)) return;
      const d = norm_(o.decisio_final);
      if (DECISIONS.indexOf(d) < 0) { pendents.push({ id: o[M.id], nom: [o.nom, o.cognom1, o.cognom2].filter(Boolean).join(' '), nivell: o.nivell, grup: o.grup_actual }); return; }
      const i = E.nivells.indexOf(o.nivell);
      if (i < 0 && d !== 'baixa') { sensNivell.push(o[M.id]); return; }
      if (d === 'promociona') { const seg = E.nivells[i + 1]; if (seg && valorsNivell.indexOf(seg) < 0) falta[seg] = (falta[seg] || 0) + 1; }
    });
    if (pendents.length) return { ok: false, error: 'pendents', pendents: pendents.slice(0, 300), total: pendents.length };
    if (sensNivell.length) return { ok: false, error: 'sense_nivell', ids: sensNivell.slice(0, 100) };
    if (Object.keys(falta).length) return { ok: false, error: 'nivell_no_existeix', nivells: Object.keys(falta).map((k) => ({ nivell: k, alumnes: falta[k] })) };
    // 1) Còpia de seguretat
    const ss = ssAlumnat_();
    const nomCopia = 'copia_' + (modul === 'batxillerat' ? 'bat_' : '') + curs + '_' + Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyyMMdd-HHmm');
    sh.copyTo(ss).setName(nomCopia);
    // 2) Canvis
    const ara = ara_(), comptes = {};
    const compta = (k) => { comptes[k] = (comptes[k] || 0) + 1; };
    const nous = files.map((f) => {
      const o = Object.assign({}, f.o);
      const d = norm_(o.decisio_final);
      if (!deBaixa_(o)) {
        const i = E.nivells.indexOf(o.nivell);
        if (d === 'promociona') {
          const seg = E.nivells[i + 1];
          if (seg) {
            o.nivell = seg; o.estat = 'promociona'; compta(f.o.nivell + ' → ' + seg);
            // Els camps que no són del nivell nou es buiden (p. ex. les matèries de 1r BAT en passar a 2n); la còpia els conserva
            cap.forEach((k) => { if (k && !aplica_(modul, k, i + 2)) o[k] = ''; });
          }
          else { o.estat = 'baixa'; compta(f.o.nivell + ' → acaba l\'etapa'); }
        } else if (d === 'repeteix') { o.estat = E.repeteix(o.nivell); compta(o.nivell + ' · repeteix'); }
        else if (d === 'baixa') { o.estat = 'baixa'; compta('baixa'); }
        o.grup_anterior = f.o.grup_actual; o.grup_actual = '';
        o.data = ara; o.desat_per = ctx.email;
      }
      o.decisio_final = '';
      return cap.map((k) => (k && o[k] !== undefined ? o[k] : ''));
    });
    if (nous.length) sh.getRange(2, 1, nous.length, cap.length).setValues(nous);
    // 3) El curs del mòdul avança i els títols dels grups canvien
    const a = Number(curs.slice(0, 4)), cursNou = (a + 1) + '-' + (a + 2);
    // PAS 165: el tancament de curs de l'ESO ACTIVA el curs següent als mòduls de planificació. Abans d'avançar, el registre de
    // cursos queda escrit (el curs heretat continua sent el que es tanca); si el curs nou encara no s'havia preparat, es fa
    // ara el traspàs. Si falla, el tancament continua i el curs queda sense full (Sistema › Cursos › Prepara).
    let traspas = null;
    if (modul === 'alumnat') { const cfg0 = llegeixConfig_(); cfg0.curs = curs; desaCursosPla_(cursosPla_(cfg0));
      if (!cursosPla_(cfg0).some((c) => c.curs === cursNou)) { try { traspas = preparaCursPla_(cfg0, cursNou, ctx.email); } catch (e) { traspas = { ok: false, error: String(e && e.message || e) }; } } }
    posaConfig_(clauCurs_(modul), cursNou); posaConfig_(clauCopia_(modul), nomCopia + '|' + curs);
    reanomenaGrups_(cursNou, modul);
    historial_(ctx.email, 'tancament', M.full, curs + ' → ' + cursNou, JSON.stringify({ copia: nomCopia, resum: comptes }));
    marcaVersio_(modul, ctx.email);
    return { ok: true, curs: cursNou, copia: nomCopia, resum: comptes, traspas: traspas || undefined };
  } finally { lock.releaseLock(); }
}
function reanomenaGrups_(curs, modul) {
  modul = modul || 'alumnat';
  const t = titolsGrups_(curs);
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.camps);
  const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_);
  for (let i = 1; i < vals.length; i++) {
    const k = String(vals[i][cap.indexOf('clau')]);
    if (String(vals[i][cap.indexOf('modul')]) === modul && t[k]) sh.getRange(i + 1, cap.indexOf('nom') + 1).setValues([[t[k]]]);
  }
}
// Execució manual (des de l'editor), si el tancament s'ha fet per error: torna a posar la pestanya tal com era abans del
// darrer tancament (config › copia_tancament…), el curs anterior i els títols dels grups. Els canvis fets després del
// tancament es perden (la pestanya actual es conserva com a «desfet_<data>»).
function desfesTancament() { desfes_('alumnat'); }
function desfesTancamentBatxillerat() { desfes_('batxillerat'); }
function desfes_(modul) {
  const M = MODULS[modul];
  const cfg = llegeixConfig_();
  const parts = String(cfg[clauCopia_(modul)] || '').split('|');
  if (!parts[0]) throw new Error('No hi ha cap tancament per desfer (config › ' + clauCopia_(modul) + ' és buit).');
  const ss = ssAlumnat_();
  const copia = ss.getSheetByName(parts[0]);
  if (!copia) throw new Error('No trobo la pestanya de còpia «' + parts[0] + '».');
  const actual = ss.getSheetByName(M.full);
  if (actual) actual.setName('desfet_' + (modul === 'batxillerat' ? 'bat_' : '') + Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyyMMdd-HHmm'));
  copia.copyTo(ss).setName(M.full);
  posaConfig_(clauCurs_(modul), parts[1]); posaConfig_(clauCopia_(modul), '');
  reanomenaGrups_(parts[1], modul);
  historial_('desfesTancament', 'tancament_desfet', M.full, parts[1], parts[0]);
  marcaVersio_(modul, 'desfesTancament');
  Logger.log('Desfet: ' + M.full + ' torna a ser com a «' + parts[0] + '» i el curs torna a ser ' + parts[1] + '.');
}

// ------------------------------------------------------------------ mòdul NOU PROFESSOR/A (PAS 29)
// Formulari d'alta d'un docent nou per a secretaria. Qui hi té edició pot donar d'alta un docent al professorat
// sense tenir accés a la graella del professorat. Els camps i la validació són els del mòdul Professorat.
function nouProfessor_(ctx) {
  if (!pot_(ctx, 'nou_professor', 'edicio')) return { ok: false, error: 'sense_permis' };
  const camps = campsNou_();
  // Per a «Substitueix a»: el professorat que no és de baixa, amb el càrrec (en triar-lo, el càrrec del substitut s'omple sol)
  const professorat = llegeix_(FULL.prof).filter((p) => !deBaixa_(p) && !esProva_(p) && p.nom)
    .map((p) => ({ id: p.id_professor, nom: [p.cognom1, p.cognom2].filter(Boolean).join(' ') + ', ' + p.nom, carrec: p.carrec || '' }))
    .sort((a, b) => normNom_(a.nom).localeCompare(normNom_(b.nom), 'ca'));
  return { ok: true, camps: camps, obert: obert_(ctx), curs: ctx.cfg.curs || '', professorat: professorat, provincies: PROVINCIES };
}
// Camps del formulari: els del professorat que es veuen des d'edició; obligatoris, els de NOU_OBLIGATORIS (PAS 30)
function campsNou_() {
  return campsDe_('professorat', true).filter((c) => c.actiu && c.tipus !== 'calculat' && c.origen !== 'clickedu' && c.clau !== 'prova' && NIVELLS.indexOf(c.visible_des_de) <= NIVELLS.indexOf('edicio'))
    .map((c) => Object.assign({}, c, { obligatori: c.obligatori || NOU_OBLIGATORIS.indexOf(c.clau) >= 0 }));
}
function altaProfessor_(ctx, req) {
  if (!pot_(ctx, 'nou_professor', 'edicio')) return { ok: false, error: 'sense_permis' };
  const v = req.valors && typeof req.valors === 'object' ? req.valors : {};
  delete v.equips;
  // PAS 30: obligatoris del formulari, «Substitueix a» si és substitut, codi postal i telèfon
  const camps = campsNou_(), errs = [];
  camps.forEach((c) => { if (c.obligatori && c.clau !== 'data_arribada_centre' && !String(v[c.clau] == null ? '' : v[c.clau]).trim()) errs.push({ id: 'nou', error: 'obligatori', camp: c.nom }); });
  const nomDe = (k) => (camps.filter((c) => c.clau === k)[0] || { nom: k }).nom;
  if (v.situacio === 'Substitut' && !String(v.substitueix || '').trim()) errs.push({ id: 'nou', error: 'obligatori', camp: nomDe('substitueix') });
  if (String(v.codi_postal || '').trim() && !/^\d{5}$/.test(String(v.codi_postal).trim())) errs.push({ id: 'nou', error: 'cp_invalid', camp: nomDe('codi_postal') });
  if (String(v.telefon || '').trim() && String(v.telefon).replace(/\D/g, '').length < 9) errs.push({ id: 'nou', error: 'telefon_invalid', camp: nomDe('telefon') });
  if (errs.length) return { ok: false, error: 'validacio', errors: errs };
  if (v.situacio !== 'Substitut') v.substitueix = '';
  // El càrrec del substitut: el de la persona a qui substitueix (si no se n'ha escrit cap)
  if (v.substitueix && !String(v.carrec || '').trim()) {
    const s = personaPerNom_(llegeix_(FULL.prof), v.substitueix);
    if (s) v.carrec = s.carrec || '';
  }
  delete v.data_arribada_centre;   // la posa el servidor: el dia que es desa
  // Mateix desat que la graella del professorat, amb nivell d'edició només per a aquesta alta
  const ctxAlta = Object.assign({}, ctx, { carrecIntern: true, nivell: (m) => (m === 'professorat' ? 'edicio' : ctx.nivell(m)) });   // PAS 89: el càrrec heretat del substituït
  const r = desa_(ctxAlta, { modul: 'professorat', canvis: [], altes: [{ tmp: 'nou', valors: v }] });
  if (!r.ok) return r;
  const f = (r.files || [])[0] || {};
  historial_(ctx.email, 'alta_nou_professor', FULL.prof, f.id || '', 'des del formulari Nou professor/a');
  return { ok: true, id: f.id, data: f.data, valors: f.valors };
}

// ------------------------------------------------------------------ PAS 68 · NOU ALUMNE/A
// Alta d'un alumne/a amb les dades mínimes: nom, cognoms, nivell, estat i tres autoritzacions. Va a Alumnat ESO o a Alumnat
// Batxillerat segons el nivell. Qui ve de fora del centre és «alumne extern»; els altres estats són per a l'alumnat del centre.
const CAMPS_NOU_ALUMNE = ['nom', 'cognom1', 'cognom2', 'nivell', 'estat', 'aut_imatge', 'aut_dies_especials', 'aut_medicaments'];
function nouAlumne_(ctx) {
  if (!pot_(ctx, 'nou_alumne', 'edicio')) return { ok: false, error: 'sense_permis' };
  return { ok: true, obert: obert_(ctx), curs: ctx.cfg.curs || '', nivells: NIVELLS_ESO.concat(NIVELLS_BAT),
    estats: { eso: ESTATS_ALUMNAT.filter((e) => e !== 'baixa'), bat: ESTATS_BAT.filter((e) => e !== 'baixa') } };
}
function altaAlumne_(ctx, req) {
  if (!pot_(ctx, 'nou_alumne', 'edicio')) return { ok: false, error: 'sense_permis' };
  const x = req.valors && typeof req.valors === 'object' ? req.valors : {}, v = {}, errs = [];
  CAMPS_NOU_ALUMNE.forEach((k) => { v[k] = String(x[k] == null ? '' : x[k]).trim().slice(0, 80); });
  const bat = NIVELLS_BAT.indexOf(v.nivell) >= 0, modul = bat ? 'batxillerat' : 'alumnat';
  if (!v.nom) errs.push({ id: 'nou', error: 'obligatori', camp: 'Nom' });
  if (!v.cognom1) errs.push({ id: 'nou', error: 'obligatori', camp: '1r cognom' });
  if (NIVELLS_ESO.concat(NIVELLS_BAT).indexOf(v.nivell) < 0) errs.push({ id: 'nou', error: 'obligatori', camp: 'Nivell' });
  const estats = (bat ? ESTATS_BAT : ESTATS_ALUMNAT).filter((e) => e !== 'baixa');
  if (estats.indexOf(v.estat) < 0) errs.push({ id: 'nou', error: 'obligatori', camp: 'Estat' });
  ['aut_imatge', 'aut_dies_especials', 'aut_medicaments'].forEach((k) => { if (v[k] && ['sí', 'no'].indexOf(v[k]) < 0) errs.push({ id: 'nou', error: 'valor_invalid', camp: k }); });
  if (errs.length) return { ok: false, error: 'validacio', errors: errs };
  // Repetit? (mateix nom i cognoms al mateix full, sense baixes)
  const M = MODULS[modul], sh = M.ss().getSheetByName(M.full), clau = normNom_([v.cognom1, v.cognom2, v.nom].join(' '));
  if (sh && sh.getLastRow() > 1 && !req.igualment && llegeixFull_(sh).some((r) => !deBaixa_(r) && normNom_([r.cognom1, r.cognom2, r.nom].join(' ')) === clau))
    return { ok: false, error: 'repetit', missatge: 'Ja hi ha un alumne/a amb aquest nom i cognoms a ' + (bat ? 'Alumnat Batxillerat' : 'Alumnat ESO') + '.' };
  const ctxAlta = Object.assign({}, ctx, { nivell: (m) => (m === modul ? 'edicio' : ctx.nivell(m)) });
  const r = desa_(ctxAlta, { modul: modul, canvis: [], altes: [{ tmp: 'nou', valors: v }] });
  if (!r.ok) return r;
  const f = (r.files || [])[0] || {};
  historial_(ctx.email, 'alta_nou_alumne', M.full, f.id || '', 'des del formulari Nou alumne/a');
  return { ok: true, id: f.id, modul: modul };
}

// ------------------------------------------------------------------ CONTROL D'ENTRADA (PAS 29)
// Llista de l'alumnat (ESO i batxillerat, sense baixes) per triar a «Nova entrada», ordenada per 1r i 2n cognom.
function alumnesTots_() {
  const tots = [];
  ['alumnat', 'batxillerat'].forEach((modul) => {
    const M = MODULS[modul], sh = M.ss().getSheetByName(M.full);
    if (!sh) return;
    llegeixFull_(sh).forEach((r) => {
      if (deBaixa_(r) || !r[M.id]) return;
      tots.push({ id: r[M.id], nom: [String(r.cognom1 || '').trim(), String(r.cognom2 || '').trim()].filter(Boolean).join(' ') + ', ' + String(r.nom || '').trim(),
        nivell: r.nivell || nivellDeGrup_(r.grup_actual), grup: r.grup_actual || '', n: String(r.nom || ''), c1: String(r.cognom1 || ''), c2: String(r.cognom2 || '') });
    });
  });
  const k = (a) => normNom_([a.c1, a.c2, a.n].join(' '));
  return tots.sort((a, b) => k(a).localeCompare(k(b), 'ca'));
}
// PAS 38 · Una fila d'una pestanya pel codi (cerca la cel·la del codi i llegeix només aquella fila)
function filaPerId_(sh, cap, idClau, id) {
  const ci = cap.indexOf(idClau);
  if (ci < 0 || !id || sh.getLastRow() < 2) return null;
  const col = sh.getRange(2, ci + 1, sh.getLastRow() - 1, 1);
  let fila = 0;
  if (typeof col.createTextFinder === 'function') { const c = col.createTextFinder(id).matchEntireCell(true).findNext(); if (c) fila = c.getRow(); }
  else { const v = col.getDisplayValues(); const i = v.findIndex((r) => String(r[0]).trim() === id); if (i >= 0) fila = i + 2; }
  return fila ? { fila: fila, r: sh.getRange(fila, 1, 1, cap.length).getDisplayValues()[0] } : null;
}
// PAS 37 · Un sol alumne pel codi (ESO o batxillerat, sense baixes): cerca la cel·la del codi i llegeix només aquella fila
function alumnePerId_(id) {
  if (!id) return null;
  for (const modul of ['alumnat', 'batxillerat']) {
    const M = MODULS[modul], sh = M.ss().getSheetByName(M.full);
    if (!sh || sh.getLastRow() < 2) continue;
    const cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_), ci = cap.indexOf(M.id);
    if (ci < 0) continue;
    let fila = 0;
    const col = sh.getRange(2, ci + 1, sh.getLastRow() - 1, 1);
    if (typeof col.createTextFinder === 'function') { const c = col.createTextFinder(id).matchEntireCell(true).findNext(); if (c) fila = c.getRow(); }
    else { const v = col.getDisplayValues(); const i = v.findIndex((r) => String(r[0]).trim() === id); if (i >= 0) fila = i + 2; }
    if (!fila) continue;
    const vals = sh.getRange(fila, 1, 1, cap.length).getDisplayValues()[0], r = {};
    cap.forEach((k, j) => { if (k) r[k] = String(vals[j] == null ? '' : vals[j]).trim(); });
    if (deBaixa_(r)) return null;
    return { id: r[M.id], nom: [String(r.cognom1 || '').trim(), String(r.cognom2 || '').trim()].filter(Boolean).join(' ') + ', ' + String(r.nom || '').trim(),
      nivell: r.nivell || nivellDeGrup_(r.grup_actual), grup: r.grup_actual || '' };
  }
  return null;
}
function entradaAlumnes_(ctx) {
  if (!pot_(ctx, 'control_entrada', 'edicio')) return { ok: false, error: 'sense_permis' };
  const ab = ctx.abast ? ctx.abast('control_entrada') : null;
  return { ok: true, alumnes: alumnesTots_().filter((a) => dinsAbast_(ab, a.grup)).map((a) => ({ id: a.id, nom: a.nom, nivell: a.nivell, grup: a.grup })) };
}
// Registra l'entrada ara (data i hora de Madrid) amb el nom, el nivell i el grup que té l'alumne en aquest moment
function entradaNova_(ctx, req) {
  if (!pot_(ctx, 'control_entrada', 'edicio')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  // PAS 37: es busca només aquest alumne (abans es llegia tot l'alumnat d'ESO i de batxillerat)
  const a = alumnePerId_(String(req.id_alumne || ''));
  if (!a) return { ok: false, error: 'no_existeix' };
  if (!dinsAbast_(ctx.abast ? ctx.abast('control_entrada') : null, a.grup)) return { ok: false, error: 'fora_abast' };
  const M = MODULS.control_entrada;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    // PAS 37: la pestanya ja existeix (configura): no cal llegir els camps ni revisar-ne les columnes a cada entrada
    const sh = M.ss().getSheetByName(M.full) || fullModul_(M, campsDe_('control_entrada', true));
    const cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_);
    const ids = sh.getLastRow() > 1 ? sh.getRange(2, cap.indexOf(M.id) + 1, sh.getLastRow() - 1, 1).getDisplayValues().map((r) => Number(String(r[0]).replace(/\D/g, '')) || 0) : [];
    const ara = ara_();
    const o = { estat: 'blanc', alumne: a.nom, nivell: a.nivell, grup: a.grup, data: ara.slice(0, 10), hora: ara.slice(11, 16), id_alumne: a.id, desat_per: ctx.email };
    o[M.id] = codi_(M, 1 + ids.reduce((m, n) => Math.max(m, n), 0));
    sh.appendRow(cap.map((k) => (o[k] !== undefined ? o[k] : '')));
    historial_(ctx.email, 'entrada', M.full, o[M.id], a.id);
    marcaVersio_('control_entrada', ctx.email);
    return { ok: true, fila: Object.assign({ id: o[M.id] }, o) };
  } finally { lock.releaseLock(); }
}
// ------------------------------------------------------------------ PAS 72/76 · SANCIONS
// Una sanció és d'un alumne/a: tipus, descripció, data i estat («en tràmit», «sancionat» o «anul·lada»). Mai no es posa
// sola: la valora i la crea l'administració. PAS 76: quatre tipus; la d'acumulació de retards agrupa entrades del Control
// d'entrada i les d'amonestacions (lleus o greu) poden agrupar amonestacions. Els registres associats prenen l'estat
// vermell (sanció en curs) o verd (sancionat); quan en surten, blanc. Full ijm_alumnat_db › sancions.
const CAP_SANCIONS_ = ['id_sancio', 'id_alumne', 'alumne', 'nivell', 'grup', 'descripcio', 'data', 'estat', 'entrades', 'creat', 'creat_per', 'actualitzat', 'actualitzat_per', 'tipus', 'amonestacions', 'mesura', 'mesura_descripcio', 'signada', 'suspensio'];   // PAS 143: + suspensio (dies, 0-5)   // PAS 115: data = de la sanció; creat = registre (automàtic)
const MESURES_SANCIO_ = { tarda: 'Tarda(s)', expulsio: 'Expulsió', tarda_expulsio: 'Tarda(s) + Expulsió', mediacio: 'Mediació', altres: 'Altres' };   // PAS 115 · PAS 126c: + Altres · PAS 169: + Mediació
const ESTATS_SANCIO_ = { 'en tràmit': 'vermell', 'sancionat': 'verd', 'anul·lada': 'blanc' };   // PAS 73: anul·lada = de baixa (els registres queden lliures)
const TIPUS_SANCIO_ = { retards: 'Acumulació de retards', mobil: 'Ús indegut del mòbil', amonestacions: 'Acumulació d\'amonestacions lleus', greu: 'Falta greu' };   // PAS 76 (PAS 115: «Falta greu»)
// Mòduls de sancions: qui les gestiona (admin d'algun d'aquests) i qui les veu
// PAS 163: sancionar (crear, modificar, aplicar i registrar estats) → edició o administració a Sancions, o administració a Control
// d'entrada o Amonestacions. La signatura i el segell de la direcció (sancionsSignatura_), només l'administració de Sancions
const potSancionar_ = (ctx) => pot_(ctx, 'sancions', 'edicio') || ['control_entrada', 'amonestacions'].some((m) => pot_(ctx, m, 'admin'));
function fullSancions_() {
  const ss = ssAlumnat_(); let sh = ss.getSheetByName(FULL.sanc);
  if (!sh) { sh = ss.insertSheet(FULL.sanc); sh.getRange(1, 1, sh.getMaxRows(), Math.max(sh.getMaxColumns(), CAP_SANCIONS_.length)).setNumberFormat('@');
    sh.getRange(1, 1, 1, CAP_SANCIONS_.length).setValues([CAP_SANCIONS_]).setFontWeight('bold'); sh.setFrozenRows(1); return sh; }
  const act = sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0] : [], falten = CAP_SANCIONS_.filter((k) => act.indexOf(k) < 0);
  if (falten.length) { sh.getRange(1, act.length + 1, sh.getMaxRows(), falten.length).setNumberFormat('@'); sh.getRange(1, act.length + 1, 1, falten.length).setValues([falten]).setFontWeight('bold'); }
  return sh;
}
// Les entrades antigues (sense estat) passen a «blanc»
function estatEntradesPAS72_() {
  const M = MODULS.control_entrada, sh = M.ss().getSheetByName(M.full); if (!sh || sh.getLastRow() < 2) return;
  const cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_), j = cap.indexOf('estat'); if (j < 0) return;
  const rg = sh.getRange(2, j + 1, sh.getLastRow() - 1, 1), v = rg.getDisplayValues();
  if (v.some((r) => !String(r[0]).trim())) rg.setValues(v.map((r) => [String(r[0]).trim() || 'blanc']));
}
// PAS 76 · Colors nous: taronja (en tràmit) → vermell; llista de l'estat del control d'entrada amb el groc (justificat);
// amonestacions sense estat → blanc; sancions antigues → tipus «retards»
function estatsPAS76_() {
  actualitzaCamp_('control_entrada', 'estat', { valors: 'blanc|groc|vermell|verd' });
  [MODULS.control_entrada, MODULS.amonestacions].forEach((M) => { const sh = M.ss().getSheetByName(M.full); if (!sh || sh.getLastRow() < 2) return;
    const cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_), j = cap.indexOf('estat'); if (j < 0) return;
    const rg = sh.getRange(2, j + 1, sh.getLastRow() - 1, 1), v = rg.getDisplayValues();
    if (v.some((r) => !String(r[0]).trim() || r[0] === 'taronja')) rg.setValues(v.map((r) => [r[0] === 'taronja' ? 'vermell' : String(r[0]).trim() || 'blanc'])); });
  const sh = fullSancions_(); if (sh.getLastRow() < 2) return;
  const cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0], j = cap.indexOf('tipus'); if (j < 0) return;
  const rg = sh.getRange(2, j + 1, sh.getLastRow() - 1, 1), v = rg.getDisplayValues();
  if (v.some((r) => !String(r[0]).trim())) rg.setValues(v.map((r) => [String(r[0]).trim() || 'retards']));
}
// PAS 143 · Dates del full de sancions sempre com a text «AAAA-MM-DD HH:MM» (o «AAAA-MM-DD»). Abans, en editar una sanció,
// les cel·les que el full havia convertit en data es tornaven a escriure com «Fri Dec 11 2026 15:06:27 GMT+0100…» i el
// registre sortia com «Registrada el Fri Dec 11 a les 2026». Aquí es corregeixen en llegir i en escriure.
const MESOS_ANG_ = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
function textDataSan_(v) {
  if (v instanceof Date) { const t = Utilities.formatDate(v, 'Europe/Madrid', 'yyyy-MM-dd HH:mm'); return / 00:00$/.test(t) ? t.slice(0, 10) : t; }
  const x = String(v == null ? '' : v), m = /^[A-Z][a-z]{2} ([A-Z][a-z]{2}) (\d{1,2}) (\d{4})(?: (\d{2}):(\d{2}))?/.exec(x);
  if (m && MESOS_ANG_[m[1]]) { const d = m[3] + '-' + MESOS_ANG_[m[1]] + '-' + ('0' + m[2]).slice(-2); return m[4] && !(m[4] === '00' && m[5] === '00') ? d + ' ' + m[4] + ':' + m[5] : d; }
  const e = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?: (\d{1,2}):(\d{2}))?/.exec(x);   // «11/12/2026 15:06» (format del full)
  if (e) { const d = e[3] + '-' + ('0' + e[2]).slice(-2) + '-' + ('0' + e[1]).slice(-2); return e[4] ? d + ' ' + ('0' + e[4]).slice(-2) + ':' + e[5] : d; }
  return x;
}
const CAMPS_DATA_SAN_ = ['data', 'creat', 'actualitzat'];
// Totes les sancions (dins de l'abast del mòdul des d'on es demanen)
function sancionsDe_(ctx, modul) {
  const sh = ssAlumnat_().getSheetByName(FULL.sanc); if (!sh || sh.getLastRow() < 2) return [];
  const ab = ctx.abast ? ctx.abast(modul || 'control_entrada') : null;
  const v = sh.getDataRange().getDisplayValues(), cap = v[0];
  return v.slice(1).filter((r) => r.join('') !== '').map((r) => { const o = {}; cap.forEach((k, i) => { o[k] = r[i]; }); o.entrades = String(o.entrades || '').split(' | ').filter(Boolean);
    o.amonestacions = String(o.amonestacions || '').split(' | ').filter(Boolean); o.tipus = TIPUS_SANCIO_[o.tipus] ? o.tipus : 'retards';
    o.signada = o.signada === 'sí' ? 'sí' : 'no'; o.mesura = MESURES_SANCIO_[o.mesura] ? o.mesura : '';
    CAMPS_DATA_SAN_.forEach((k) => { o[k] = textDataSan_(o[k]); }); if (o.data.length > 10) o.data = o.data.slice(0, 10);   // PAS 143
    o.suspensio = Math.max(0, Math.min(5, parseInt(o.suspensio, 10) || 0)); return o; })   // PAS 115 · PAS 143: + suspensió
    .filter((o) => dinsAbast_(ab, o.grup) && (modul !== 'control_entrada' || o.tipus === 'retards') && (modul !== 'amonestacions' || o.tipus !== 'retards'));
}
// Registres (entrades o amonestacions) d'un mòdul: llegeix el full i torna les files triades
function registresSancio_(M, ids) {
  const sh = M.ss().getSheetByName(M.full), v = sh.getDataRange().getValues(), c = v[0].map(norm_);
  const ix = { e: c.indexOf('estat'), s: c.indexOf('id_sancio'), id: c.indexOf(M.id), a: c.indexOf('id_alumne'), al: c.indexOf('alumne'), n: c.indexOf('nivell'), g: c.indexOf('grup'), d: c.indexOf(M === MODULS.amonestacions ? 'data_fets' : 'data') };
  return { sh: sh, v: v, ix: ix, triades: v.map((r, i) => ({ r: r, i: i })).filter((x) => x.i > 0 && ids.indexOf(String(x.r[ix.id])) >= 0) };
}
// Posa l'estat (color) i la sanció als registres triats i deixa en blanc els que en surten
function lligaRegistres_(R, ids, sid, color, lliga) {
  const canvi = [], ix = R.ix;
  R.v.forEach((r, i) => { if (i < 1) return; const id = String(r[ix.id]), dins = lliga && ids.indexOf(id) >= 0, era = String(r[ix.s] || '') === sid;
    if (dins && (r[ix.e] !== color || String(r[ix.s]) !== sid)) { R.sh.getRange(i + 1, ix.e + 1).setValue(color); R.sh.getRange(i + 1, ix.s + 1).setValue(sid); canvi.push({ id: id, estat: color, id_sancio: sid }); }
    else if (!dins && era) { R.sh.getRange(i + 1, ix.e + 1).setValue('blanc'); R.sh.getRange(i + 1, ix.s + 1).setValue(''); canvi.push({ id: id, estat: 'blanc', id_sancio: '' }); } });
  return canvi;
}
function sancioDesa_(ctx, req) {
  if (req.modul !== 'sancions') return { ok: false, error: 'sancions_al_modul' };   // PAS 116: centralitzades al mòdul Sancions
  if (!potSancionar_(ctx)) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const desc = String(req.descripcio || '').trim().slice(0, 500), data = String(req.data || '').trim(), estat = String(req.estat || '');
  const ids = (req.entrades || []).map(String).filter((x, i, a) => x && a.indexOf(x) === i), amIds = (req.amonestacions || []).map(String).filter((x, i, a) => x && a.indexOf(x) === i);
  const tipus = TIPUS_SANCIO_[req.tipus] ? String(req.tipus) : (amIds.length ? 'amonestacions' : 'retards');
  const err = [];
  // PAS 115: la descripció és opcional; mesura (tarda/expulsió/totes dues, amb descripció) i «signada» (per defecte, no)
  const mesura = req.mesura === undefined ? undefined : String(req.mesura || ''), mesDesc = req.mesura_descripcio === undefined ? undefined : String(req.mesura_descripcio || '').trim().slice(0, 300);
  const signada = req.signada === undefined ? undefined : (req.signada === true || req.signada === 'sí' ? 'sí' : 'no');
  const susp = req.suspensio === undefined ? undefined : Number(req.suspensio);   // PAS 143: dies de suspensió (0-5)
  if (susp !== undefined && (!Number.isInteger(susp) || susp < 0 || susp > 5)) return { ok: false, error: 'dades_invalides', errors: ['La suspensió ha de ser de 0 a 5 dies.'] };
  if (mesura && !MESURES_SANCIO_[mesura]) err.push('La mesura ha de ser tarda(s), expulsió, totes dues, mediació o altres.');
  // PAS 116: totes les sancions es creen i es gestionen al mòdul Sancions (també les d'acumulació de retards)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) err.push('Cal la data.');
  if (!ESTATS_SANCIO_[estat]) err.push('L\'estat ha de ser «en tràmit», «sancionat» o «anul·lada».');
  if (tipus === 'retards' && !ids.length) err.push('Cal triar almenys una entrada (retard).');
  if (tipus === 'amonestacions' && !amIds.length) err.push('Cal triar almenys una amonestació.');
  if (tipus !== 'retards' && ids.length) err.push('Només les sancions per acumulació de retards porten entrades.');
  if (tipus === 'retards' && amIds.length) err.push('Aquest tipus de sanció no porta amonestacions.');   // PAS 115: el mòbil, sí
  if (ids.length > 200 || amIds.length > 200) err.push('Massa registres.');
  if (!ids.length && !amIds.length && !String(req.id_alumne || '')) err.push('Cal triar l\'alumne/a.');
  if (err.length) return { ok: false, error: 'dades_invalides', errors: err };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const shs = fullSancions_(), vs = shs.getDataRange().getValues(), cs = vs[0].map(String), col = (k) => cs.indexOf(k);
    let fila = -1, sid = String(req.id_sancio || '');
    if (sid) { fila = vs.findIndex((r, i) => i > 0 && String(r[col('id_sancio')]) === sid); if (fila < 1) return { ok: false, error: 'no_trobat' }; }
    // Registres triats: tots del mateix alumne/a i de cap altra sanció
    const RE = registresSancio_(MODULS.control_entrada, ids), RA = registresSancio_(MODULS.amonestacions, amIds);
    if (RE.triades.length !== ids.length || RA.triades.length !== amIds.length) return { ok: false, error: 'dades_invalides', errors: ['Algun registre ja no existeix.'] };
    const triats = RE.triades.map((x) => ({ r: x.r, ix: RE.ix })).concat(RA.triades.map((x) => ({ r: x.r, ix: RA.ix })));
    let alu = null;
    if (triats.length) {
      const k = (x) => String(x.r[x.ix.a] || norm_(x.r[x.ix.al]));
      if (triats.some((x) => k(x) !== k(triats[0]))) return { ok: false, error: 'dades_invalides', errors: ['Tots els registres han de ser del mateix alumne/a.'] };
      const altra = triats.filter((x) => String(x.r[x.ix.s] || '') && String(x.r[x.ix.s]) !== sid);
      if (altra.length) return { ok: false, error: 'dades_invalides', errors: ['Hi ha registres que ja són d\'una altra sanció (' + altra.map((x) => x.r[x.ix.s]).filter((v, i, a) => a.indexOf(v) === i).join(', ') + ').'] };
      const d = triats.slice().sort((a, b) => String(b.r[b.ix.d]).localeCompare(String(a.r[a.ix.d])))[0];
      alu = { id: String(d.r[d.ix.a] || ''), nom: String(d.r[d.ix.al] || ''), nivell: String(d.r[d.ix.n] || ''), grup: String(d.r[d.ix.g] || '') };
    } else if (fila > 0 && !req.id_alumne) {
      alu = { id: String(vs[fila][col('id_alumne')] || ''), nom: String(vs[fila][col('alumne')] || ''), nivell: String(vs[fila][col('nivell')] || ''), grup: String(vs[fila][col('grup')] || '') };
    } else {
      const a = alumnePerId_(String(req.id_alumne || '')); if (!a) return { ok: false, error: 'no_existeix' };
      alu = { id: a.id, nom: a.nom, nivell: a.nivell, grup: a.grup };
    }
    if (!dinsAbast_(ctx.abast ? ctx.abast('sancions') : null, alu.grup) && !dinsAbast_(ctx.abast ? ctx.abast('control_entrada') : null, alu.grup)) return { ok: false, error: 'fora_abast' };
    const ara = ara_(), color = ESTATS_SANCIO_[estat];
    if (fila < 0) { const n = vs.slice(1).map((r) => Number(String(r[col('id_sancio')]).replace(/\D/g, '')) || 0).reduce((m, x) => Math.max(m, x), 0); sid = 'SAN-' + ('00000' + (n + 1)).slice(-5); }
    const o = { id_sancio: sid, id_alumne: alu.id, alumne: alu.nom, nivell: alu.nivell, grup: alu.grup, tipus: tipus,
      descripcio: desc, data: data, estat: estat, entrades: ids.join(' | '), amonestacions: amIds.join(' | '), actualitzat: ara, actualitzat_per: ctx.email };
    // PAS 115: si la petició no els porta (p. ex. Anul·la), es conserven els de la sanció
    const ant = (k, d) => (fila > 0 && col(k) >= 0 ? String(vs[fila][col(k)] || '') : d);
    o.mesura = mesura !== undefined ? mesura : ant('mesura', ''); o.mesura_descripcio = mesDesc !== undefined ? mesDesc : ant('mesura_descripcio', '');
    o.signada = signada !== undefined ? signada : (ant('signada', 'no') === 'sí' ? 'sí' : 'no');
    o.suspensio = String(susp !== undefined ? susp : (parseInt(ant('suspensio', '0'), 10) || 0));
    if (fila < 0) { o.creat = ara; o.creat_per = ctx.email; const cs2 = cs.concat(CAP_SANCIONS_.filter((k) => cs.indexOf(k) < 0));
      if (cs2.length > cs.length) shs.getRange(1, cs.length + 1, 1, cs2.length - cs.length).setValues([cs2.slice(cs.length)]).setFontWeight('bold');
      const nf = shs.getLastRow() + 1; shs.getRange(nf, 1, 1, cs2.length).setNumberFormat('@').setValues([cs2.map((k) => String(o[k] !== undefined ? o[k] : ''))]); }   // PAS 143: com a text (abans appendRow: el full en feia dates)
    else { const r = vs[fila].slice(); Object.keys(o).forEach((k) => { if (col(k) >= 0) r[col(k)] = o[k]; });
      // PAS 143: les cel·les de data no es tornen a escriure com a «Fri Dec 11 2026…»; les columnes que falten, s'afegeixen
      const cs2 = cs.concat(CAP_SANCIONS_.filter((k) => cs.indexOf(k) < 0)), r2 = cs2.map((k, j) => (o[k] !== undefined ? o[k] : CAMPS_DATA_SAN_.indexOf(k) >= 0 ? textDataSan_(r[j]) : (r[j] instanceof Date ? textDataSan_(r[j]) : (r[j] == null ? '' : r[j]))));
      if (cs2.length > cs.length) { shs.getRange(1, cs.length + 1, shs.getMaxRows(), cs2.length - cs.length).setNumberFormat('@'); shs.getRange(1, cs.length + 1, 1, cs2.length - cs.length).setValues([cs2.slice(cs.length)]).setFontWeight('bold'); }
      shs.getRange(fila + 1, 1, 1, cs2.length).setNumberFormat('@').setValues([r2.map(String)]); }
    const lliga = estat !== 'anul·lada';   // PAS 73: una sanció anul·lada deixa els registres lliures (blancs)
    const canvi = RE.ix.e >= 0 && RE.ix.s >= 0 ? lligaRegistres_(RE, ids, sid, color, lliga) : [];
    const canviA = RA.ix.e >= 0 && RA.ix.s >= 0 ? lligaRegistres_(RA, amIds, sid, color, lliga) : [];
    historial_(ctx.email, fila < 0 ? 'sancio_nova' : 'sancio_edita', FULL.sanc, sid, TIPUS_SANCIO_[tipus] + ' · ' + ids.length + ' entrades · ' + amIds.length + ' amonestacions · ' + estat + (o.mesura ? ' · ' + MESURES_SANCIO_[o.mesura] : '') + (Number(o.suspensio) ? ' · suspensió: ' + o.suspensio + ' dies' : '') + ' · signada: ' + o.signada);
    ['control_entrada', 'amonestacions', 'sancions'].forEach((m) => marcaVersio_(m, ctx.email));
    return { ok: true, sancio: Object.assign({}, o, { entrades: ids, amonestacions: amIds, suspensio: Number(o.suspensio) || 0 }), entrades: canvi, amonestacions: canviA, sancions: sancionsDe_(ctx, req.modul) };
  } finally { lock.releaseLock(); }
}
function sancioEsborra_(ctx, req) {
  if (req.modul !== 'sancions') return { ok: false, error: 'sancions_al_modul' };   // PAS 116
  if (!potSancionar_(ctx)) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const sid = String(req.id_sancio || ''), lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const shs = fullSancions_(), vs = shs.getDataRange().getValues(), cs = vs[0].map(String), fila = vs.findIndex((r, i) => i > 0 && String(r[cs.indexOf('id_sancio')]) === sid);
    if (fila < 1) return { ok: false, error: 'no_trobat' };
    const RE = registresSancio_(MODULS.control_entrada, []), RA = registresSancio_(MODULS.amonestacions, []);
    const canvi = RE.ix.s >= 0 ? lligaRegistres_(RE, [], sid, 'blanc', false) : [], canviA = RA.ix.s >= 0 ? lligaRegistres_(RA, [], sid, 'blanc', false) : [];
    historial_(ctx.email, 'sancio_esborra', FULL.sanc, sid, JSON.stringify(vs[fila]));
    shs.deleteRow(fila + 1);
    ['control_entrada', 'amonestacions', 'sancions'].forEach((m) => marcaVersio_(m, ctx.email));
    return { ok: true, entrades: canvi, amonestacions: canviA, sancions: sancionsDe_(ctx, req.modul) };
  } finally { lock.releaseLock(); }
}
// PAS 76 · Entrada justificada (groc): no compta mai per a l'avís. Només l'administració del control d'entrada, i només si
// l'entrada no és de cap sanció.
function entradaEstat_(ctx, req) {
  if (!pot_(ctx, 'control_entrada', 'admin')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const id = String(req.id || ''), estat = req.estat === 'groc' ? 'groc' : 'blanc', lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const R = registresSancio_(MODULS.control_entrada, [id]); if (!R.triades.length) return { ok: false, error: 'no_trobat' };
    const x = R.triades[0]; if (String(x.r[R.ix.s] || '')) return { ok: false, error: 'entrada_sancionada' };
    if (!dinsAbast_(ctx.abast ? ctx.abast('control_entrada') : null, String(x.r[R.ix.g] || ''))) return { ok: false, error: 'fora_abast' };
    R.sh.getRange(x.i + 1, R.ix.e + 1).setValue(estat);
    historial_(ctx.email, 'entrada_estat', MODULS.control_entrada.full, id, estat);
    marcaVersio_('control_entrada', ctx.email);
    return { ok: true, entrada: { id: id, estat: estat } };
  } finally { lock.releaseLock(); }
}
// PAS 143 · Boleta d'estat al mòdul Sancions: un registre lliure (blanc) passa a «obsolet» (groc) i a l'inrevés. Els
// obsolets no compten per als avisos ni es poden triar per a cap sanció (com els sancionats). {tipus: 'entrades' |
// 'amonestacions', id, estat: 'groc' | 'blanc'}
function registreEstat_(ctx, req) {
  if (!potSancionar_(ctx)) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const M = req.tipus === 'amonestacions' ? MODULS.amonestacions : req.tipus === 'entrades' ? MODULS.control_entrada : null; if (!M) return { ok: false, error: 'peticio_invalida' };
  const id = String(req.id || ''), estat = req.estat === 'groc' ? 'groc' : 'blanc', lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const R = registresSancio_(M, [id]); if (!R.triades.length || R.ix.e < 0) return { ok: false, error: 'no_trobat' };
    const x = R.triades[0], ara = String(x.r[R.ix.e] || 'blanc');
    if ((R.ix.s >= 0 && String(x.r[R.ix.s] || '')) || (ara !== 'blanc' && ara !== 'groc')) return { ok: false, error: 'registre_sancionat' };
    if (!dinsAbast_(ctx.abast ? ctx.abast('sancions') : null, String(x.r[R.ix.g] || ''))) return { ok: false, error: 'fora_abast' };
    R.sh.getRange(x.i + 1, R.ix.e + 1).setValue(estat);
    historial_(ctx.email, 'registre_estat', M.full, id, estat === 'groc' ? 'obsolet' : 'sense sanció');
    marcaVersio_(M === MODULS.amonestacions ? 'amonestacions' : 'control_entrada', ctx.email); marcaVersio_('sancions', ctx.email);
    return { ok: true, id: id, estat: estat };
  } finally { lock.releaseLock(); }
}
// PAS 146 · Nom i cognoms de la directora o el director: el càrrec directiu «Director/a…» de Càrrecs i Ocupació (c2_carrecs);
// si no n'hi ha, config › matricula_direccio
function direccioNom_(cfg) {
  try {
    const ss = ssModuls2_(), sh = ss && ss.getSheetByName(C2_CAR_);
    if (sh) { const c = llegeixFull_(sh).filter((x) => String(x.tipus || '') === 'directiu' && /^director/i.test(String(x.nom || '').trim()) && String(x.id_professor || '').trim())[0];
      if (c) { const id = separa_(c.id_professor)[0], p = llegeix_(FULL.prof).filter((q) => String(q.id_professor) === String(id))[0];
        if (p) return [p.nom, p.cognom1, p.cognom2].map((t) => String(t || '').trim()).filter(Boolean).join(' '); } }
  } catch (e) { /* es fa servir la configuració */ }
  return String((cfg || {}).matricula_direccio || '').trim();
}
// PAS 146 · Diversos canvis d'estat alhora (Sancions: es marquen les boletes i es desa una sola vegada).
// {canvis: [{tipus: 'entrades'|'amonestacions', id, estat: 'groc'|'blanc'}]} → {ok, fets, errors: [{id, error}]}
function registreEstats_(ctx, req) {
  if (!potSancionar_(ctx)) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const ll = (Array.isArray(req.canvis) ? req.canvis : []).slice(0, 2000); if (!ll.length) return { ok: false, error: 'peticio_invalida' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const fets = [], errors = [], vers = {};
    ['entrades', 'amonestacions'].forEach((tipus) => {
      const els = ll.filter((x) => x && x.tipus === tipus); if (!els.length) return;
      const M = tipus === 'amonestacions' ? MODULS.amonestacions : MODULS.control_entrada, E = {}; els.forEach((x) => { E[String(x.id || '')] = x.estat === 'groc' ? 'groc' : 'blanc'; });
      const R = registresSancio_(M, Object.keys(E)); if (R.ix.e < 0) { Object.keys(E).forEach((id) => errors.push({ id: id, error: 'no_trobat' })); return; }
      const trobats = {};
      R.triades.forEach((x) => { const id = String(x.r[R.ix.id]); if (E[id] === undefined || trobats[id]) return; trobats[id] = 1;
        const ara = String(x.r[R.ix.e] || 'blanc');
        if ((R.ix.s >= 0 && String(x.r[R.ix.s] || '')) || (ara !== 'blanc' && ara !== 'groc')) return errors.push({ id: id, error: 'registre_sancionat' });
        if (!dinsAbast_(ctx.abast ? ctx.abast('sancions') : null, String(x.r[R.ix.g] || ''))) return errors.push({ id: id, error: 'fora_abast' });
        if (ara !== E[id]) { R.sh.getRange(x.i + 1, R.ix.e + 1).setValue(E[id]); vers[tipus] = 1; }
        fets.push({ tipus: tipus, id: id, estat: E[id] }); });
      Object.keys(E).forEach((id) => { if (!trobats[id]) errors.push({ id: id, error: 'no_trobat' }); });
    });
    if (fets.length) historial_(ctx.email, 'registre_estats', 'sancions', '', fets.filter((x) => x.estat === 'groc').length + ' obsoletes · ' + fets.filter((x) => x.estat === 'blanc').length + ' sense sanció');
    if (vers.amonestacions) marcaVersio_('amonestacions', ctx.email); if (vers.entrades) marcaVersio_('control_entrada', ctx.email); if (fets.length) marcaVersio_('sancions', ctx.email);
    return { ok: true, fets: fets, errors: errors };
  } finally { lock.releaseLock(); }
}
// PAS 143 · Batxillerat: els retards (entrades) d'un alumne/a de batxillerat no fan una sanció d'acumulació de retards sinó una
// AMONESTACIÓ LLEU, que segueix el flux habitual de les amonestacions (llista, PDF, avís, sanció per acumulació). Les
// entrades queden sancionades (verd) amb el codi de l'amonestació. {entrades: [ids]}
function entradesAmonestacio_(ctx, req) {
  if (!potSancionar_(ctx)) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const ids = (req.entrades || []).map(String).filter((x, i, a) => x && a.indexOf(x) === i);
  if (!ids.length || ids.length > 100) return { ok: false, error: 'dades_invalides', errors: ['Marqueu almenys una entrada.'] };
  const MA = MODULS.amonestacions, lock = LockService.getScriptLock(); lock.waitLock(20000);
  let o;
  try {
    const RE = registresSancio_(MODULS.control_entrada, ids); if (RE.triades.length !== ids.length) return { ok: false, error: 'dades_invalides', errors: ['Alguna entrada ja no existeix.'] };
    const ix = RE.ix, k = (x) => String(x.r[ix.a] || norm_(x.r[ix.al]));
    if (RE.triades.some((x) => k(x) !== k(RE.triades[0]))) return { ok: false, error: 'dades_invalides', errors: ['Totes les entrades han de ser del mateix alumne/a.'] };
    if (RE.triades.some((x) => String(x.r[ix.s] || '') || String(x.r[ix.e] || 'blanc') !== 'blanc')) return { ok: false, error: 'dades_invalides', errors: ['Només es poden triar entrades sense sanció (blanques).'] };
    const d0 = RE.triades[0].r, idAlu = String(d0[ix.a] || ''), a = idAlu ? alumnePerId_(idAlu) : null;
    const niv = a ? a.nivell : String(d0[ix.n] || ''); if (NIVELLS_BAT.indexOf(niv) < 0) return { ok: false, error: 'dades_invalides', errors: ['Només per a l\'alumnat de batxillerat (a l\'ESO es fa una sanció d\'acumulació de retards).'] };
    if (!dinsAbast_(ctx.abast ? ctx.abast('sancions') : null, a ? a.grup : String(d0[ix.g] || ''))) return { ok: false, error: 'fora_abast' };
    const jh = RE.v[0].map(norm_).indexOf('hora'), llista = RE.triades.map((x) => ({ d: String(x.r[ix.d] instanceof Date ? textDataSan_(x.r[ix.d]) : x.r[ix.d]).slice(0, 10), h: jh >= 0 ? String(x.r[jh] instanceof Date ? Utilities.formatDate(x.r[jh], 'Europe/Madrid', 'HH:mm') : x.r[jh] || '').slice(0, 5) : '' }))
      .sort((p, q) => (p.d + p.h).localeCompare(q.d + q.h));
    const fets = 'Acumulació de ' + ids.length + (ids.length === 1 ? ' retard' : ' retards') + ' al control d\'entrada: ' + llista.map((x) => x.d.split('-').reverse().join('/') + (x.h ? ' ' + x.h : '')).join(', ') + '.';
    const p = ctx.persona && /^PRO-/.test(String(ctx.persona.id)) ? llegeix_(FULL.prof).filter((x) => x.id_professor === String(ctx.persona.id))[0] : null;
    const sh = fullModul_(MA, campsDe_('amonestacions', true)), cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_);
    const nums = sh.getLastRow() > 1 ? sh.getRange(2, cap.indexOf(MA.id) + 1, sh.getLastRow() - 1, 1).getDisplayValues().map((r) => Number(String(r[0]).replace(/\D/g, '')) || 0) : [];
    const ara = ara_();
    o = { data_fets: ara.slice(0, 10), alumne: a ? a.nom : String(d0[ix.al] || ''), nivell: niv, grup: a ? a.grup : String(d0[ix.g] || ''), professor: p ? [p.cognom1, p.cognom2].filter(Boolean).join(' ') + ', ' + p.nom : 'Control d\'entrada', fets: fets.slice(0, 3000),
      pdf: '', curs: ctx.cfg.curs || cursDeData_(ara.slice(0, 10)), redactat_el: ara, id_alumne: idAlu, id_professor: p ? p.id_professor : '', desat_per: ctx.email, estat: 'blanc' };
    o[MA.id] = codi_(MA, 1 + nums.reduce((m, n) => Math.max(m, n), 0));
    sh.appendRow(cap.map((c) => (o[c] !== undefined ? o[c] : '')));
    const canvi = lligaRegistres_(RE, ids, o[MA.id], 'verd', true);
    historial_(ctx.email, 'entrades_amonestacio', MA.full, o[MA.id], idAlu + ' · ' + ids.length + ' entrades');
    ['control_entrada', 'amonestacions', 'sancions'].forEach((m) => marcaVersio_(m, ctx.email));
    o._canvi = canvi;
  } finally { lock.releaseLock(); }
  // el PDF de l'amonestació, com al flux habitual (si no es pot fer, es farà amb la tasca dels PDF pendents)
  let errPdf = ''; try { o.pdf = creaPdfAmonestacio_(o, ctx.cfg); posaCampAmon_(o[MA.id], 'pdf', o.pdf); } catch (e) { errPdf = String(e && e.message || e); }
  const canvi = o._canvi; delete o._canvi;
  return { ok: true, amonestacio: Object.assign({ id: o[MA.id] }, o), entrades: canvi, error_pdf: errPdf || undefined, sancions: sancionsDe_(ctx, 'sancions') };
}
// PAS 143 · Signatura i segell de la direcció per als PDF de comunicació de sancions (imatge, data URL JPEG/PNG). Es desa a
// config › sancions_signatura (no és al codi ni al web públic); només la reben qui pot crear sancions.
function sancionsSignatura_(ctx, req) {
  if (!pot_(ctx, 'sancions', 'admin')) return { ok: false, error: 'sense_permis' };
  const img = String(req.imatge || '');
  if (img && (!/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(img) || img.length > 48000)) return { ok: false, error: 'imatge_invalida' };
  posaConfig_('sancions_signatura', img); historial_(ctx.email, 'sancions_signatura', FULL.conf, 'sancions_signatura', img ? img.length + ' caràcters' : 'esborrada');
  return { ok: true, signatura: img };
}
// PAS 76 · Mòdul SANCIONS: totes les sancions (de l'abast), amb un resum dels registres associats (data i hora de les
// entrades; data i professor/a de les amonestacions, sense els fets) i l'alumnat per crear-ne de noves
function sancionsDades_(ctx) {
  if (!pot_(ctx, 'sancions', 'consulta')) return { ok: false, error: 'sense_permis' };
  const ab = ctx.abast ? ctx.abast('sancions') : null, sanc = sancionsDe_(ctx, 'sancions');
  const llegeixR = (M, camps) => { const sh = M.ss().getSheetByName(M.full); if (!sh || sh.getLastRow() < 2) return []; const v = sh.getDataRange().getDisplayValues(), c = v[0].map(norm_);
    return v.slice(1).filter((r) => r.join('') !== '').map((r) => { const o = { id: r[c.indexOf(M.id)] }; camps.forEach((k) => { o[k] = c.indexOf(k) >= 0 ? r[c.indexOf(k)] : ''; }); return o; }).filter((o) => dinsAbast_(ab, o.grup)); };
  const pot = potSancionar_(ctx) && obert_(ctx);
  return { ok: true, nivell: ctx.nivell('sancions'), obert: obert_(ctx), pot_sancionar: pot, tipus: TIPUS_SANCIO_, mesures: MESURES_SANCIO_, estats: Object.keys(ESTATS_SANCIO_), sancions: sanc,
    signatura: potSancionar_(ctx) ? String(ctx.cfg.sancions_signatura || '') : '', pot_signatura: pot_(ctx, 'sancions', 'admin'),   // PAS 143
    direccio_nom: potSancionar_(ctx) ? direccioNom_(ctx.cfg) : '',   // PAS 146: sota la línia de la signatura (Càrrecs i Ocupació)
    entrades: llegeixR(MODULS.control_entrada, ['data', 'hora', 'estat', 'id_sancio', 'id_alumne', 'alumne', 'nivell', 'grup']),   // PAS 116: amb el nivell
    amonestacions: llegeixR(MODULS.amonestacions, ['data_fets', 'professor', 'estat', 'id_sancio', 'id_alumne', 'alumne', 'nivell', 'grup', 'fets', 'pdf', 'curs', 'redactat_el']),   // PAS 117: amb els fets i el PDF (visor)
    // PAS 117: els criteris dels avisos (com al Control d'entrada i a les Amonestacions); els canvia qui administra aquells mòduls
    retards: Object.assign(retardsCfg_(ctx.cfg), { pot_canviar: pot_(ctx, 'control_entrada', 'admin') }),
    avis_amon: (function () { const A = Object.assign(avisAmonCfg_(ctx.cfg), { pot_canviar: pot_(ctx, 'amonestacions', 'admin') }); delete A.carpeta; return A; })(),
    alumnes: pot ? alumnesTots_().filter((a) => dinsAbast_(ab, a.grup)).map((a) => ({ id: a.id, nom: a.nom, nivell: a.nivell, grup: a.grup })) : [] };
}
// PAS 30 · Execució manual: esborra les entrades que es van importar (desat_per = importació) i torna a importar el full.
// Les entrades fetes des del web («Nova entrada») no es toquen.
function reimportaControlEntrada() {
  const M = MODULS.control_entrada, sh = fullModul_(M, campsDe_('control_entrada', true));
  const vals = sh.getDataRange().getDisplayValues(), cap = vals[0].map(norm_), j = cap.indexOf('desat_per');
  const queden = vals.slice(1).filter((r) => String(r[j]) !== 'importació'), n = vals.length - 1 - queden.length;
  if (n) {
    sh.getRange(2, 1, vals.length - 1, cap.length).clearContent();
    if (queden.length) sh.getRange(2, 1, queden.length, cap.length).setValues(queden);
  }
  Logger.log('Control d\'entrada: ' + n + ' entrades importades abans s\'han esborrat. Ara es tornen a importar.');
  importaControlEntrada();
}
// Execució manual: importa el registre que es feia fins ara (config › font_control_entrada). Reconeix les columnes pel
// nom (marca de temps o data i hora; alumne o nom i cognoms; grup; nivell) i busca cada alumne a l'alumnat per posar-hi
// el codi, el nivell i el grup. Si es torna a executar, salta les entrades que ja hi són (mateix alumne, data i hora).
function importaControlEntrada() {
  const cfg = llegeixConfig_();
  const id = (String(cfg.font_control_entrada || '').match(/[-\w]{25,}/) || [''])[0];
  if (!id) throw new Error('Cal posar l\'URL del full a config › font_control_entrada.');
  const M = MODULS.control_entrada, sh = fullModul_(M, campsDe_('control_entrada', true));
  const capA = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_);
  const vistes = {}; llegeixFull_(sh).forEach((r) => { vistes[normNom_(r.alumne) + '|' + r.data + '|' + r.hora] = 1; });
  // Alumnat: per nom «Cognoms, Nom» i per «Nom Cognoms»
  const alumnes = alumnesTots_(), perNom = {};
  alumnes.forEach((a) => { perNom[normNom_(a.nom)] = a; perNom[normNom_(a.n + ' ' + a.c1 + ' ' + a.c2)] = a; perNom[normNom_(a.c1 + ' ' + a.c2 + ' ' + a.n)] = a; });
  const origen = SpreadsheetApp.openById(id);
  let n = 0, saltades = 0, sense = 0, files = 0, darrera = '', primeraNova = '', darreraNova = '';
  const noves = [], noTrobats = {};
  let seguent = 1 + llegeixFull_(sh).reduce((m, r) => Math.max(m, Number(String(r[M.id]).replace(/\D/g, '')) || 0), 0);
  origen.getSheets().forEach((pest) => {
    const rang = pest.getDataRange(), vals = rang.getDisplayValues(), crus = rang.getValues();
    // PAS 30: la capçalera és la primera fila amb una columna de data («Marca de temps», «Data»…). L'alumne i el grup es
    // reconeixen pel nom de la columna o, si es diuen «Columna 1», «Columna 2»…, pel contingut («Cognoms, Nom» i «2n ESO A»).
    const reTemps = /^(marca de temps|timestamp|marca temporal)$/, reData = /^(data|dia|fecha|data i hora)$/;
    const fc = vals.findIndex((r) => r.some((k) => reTemps.test(normCap_(k)) || reData.test(normCap_(k))));
    if (fc < 0) { Logger.log(origen.getName() + ' › ' + pest.getName() + ': sense columna de data; es salta.'); return; }
    const cap = vals[fc].map(normCap_), ci = (re) => cap.findIndex((k) => re.test(k));
    const cTemps = ci(reTemps), cData = ci(reData), cHora = ci(/^(hora|hora d entrada|hora entrada)$/), cNiv = ci(/^nivell$/);
    const mostra = vals.slice(fc + 1).filter((r) => r.join('').trim()).slice(0, 200);
    const perContingut = (re) => cap.findIndex((k, j) => j !== cTemps && j !== cData && mostra.length && mostra.filter((r) => String(r[j] || '').trim()).length > 0 &&
      mostra.filter((r) => re.test(String(r[j] || '').trim())).length >= 0.7 * mostra.filter((r) => String(r[j] || '').trim()).length);
    let cAlu = ci(/^(alumne|alumna|nom i cognoms|nom complet|cognoms i nom|cognoms nom|nom de l alumne)$/), cGrup = ci(/^(grup|grup classe|curs|classe)$/);
    if (cGrup < 0) cGrup = perContingut(/^(1r|2n|3r|4t)\s*(eso|bat)/i);
    if (cAlu < 0) cAlu = perContingut(/^[^,\d]+,\s*[^,\d]+$/);
    if (cAlu < 0) { Logger.log(origen.getName() + ' › ' + pest.getName() + ': no trobo la columna de l\'alumne; es salta.'); return; }
    Logger.log(origen.getName() + ' › ' + pest.getName() + ': columnes ' + [cTemps >= 0 ? 'marca de temps' : '', cData >= 0 ? 'data' : '', cHora >= 0 ? 'hora' : '', 'alumne', cGrup >= 0 ? 'grup' : '', cNiv >= 0 ? 'nivell' : ''].filter(Boolean).join(', '));
    vals.slice(fc + 1).forEach((r, k) => {
      const nom = String(r[cAlu] || '').trim();
      if (!nom) return;
      files++;
      // PAS 41: si la cel·la és una data de veritat es fa servir el valor (no el text), perquè un full amb configuració
      // regional dels EUA mostra «11/6/2026» (mes/dia) i es llegiria com a 11 de juny.
      const cru = crus[fc + 1 + k] || [], dt = (j) => (j >= 0 && cru[j] instanceof Date ? Utilities.formatDate(cru[j], 'Europe/Madrid', 'dd/MM/yyyy HH:mm') : '');
      // Data i hora: «dd/mm/aaaa hh:mm(:ss)» (marca de temps), «dd/mm/aaaa» o «aaaa-mm-dd»
      const brut = cTemps >= 0 ? (dt(cTemps) || String(r[cTemps])) : (dt(cData).slice(0, 10) || String(r[cData] || '')) + ' ' + String(cHora >= 0 ? r[cHora] || '' : '');
      let m = /(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/.exec(brut), data = '';
      if (m) data = (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
      else if ((m = /(\d{4})-(\d{2})-(\d{2})/.exec(brut))) data = m[0];
      const h = /(\d{1,2}):(\d{2})/.exec(brut);
      const hora = h ? ('0' + h[1]).slice(-2) + ':' + h[2] : '';
      if (!data) { sense++; return; }
      const a = perNom[normNom_(nom)];
      if (!a) noTrobats[nom] = (noTrobats[nom] || 0) + 1;
      const o = { estat: 'blanc', alumne: a ? a.nom : nom, nivell: a ? a.nivell : (cNiv >= 0 ? String(r[cNiv] || '') : nivellDeGrup_(cGrup >= 0 ? r[cGrup] : '')),
        grup: a ? a.grup : (cGrup >= 0 ? String(r[cGrup] || '').trim().replace(/\bbat\b/i, 'BAT') : ''), data: data, hora: hora, id_alumne: a ? a.id : '', desat_per: 'importació' };
      const clau = normNom_(o.alumne) + '|' + o.data + '|' + o.hora;
      if (!darrera || data > darrera) darrera = data;
      if (vistes[clau]) { saltades++; return; }
      if (!primeraNova || data < primeraNova) primeraNova = data; if (!darreraNova || data > darreraNova) darreraNova = data;
      vistes[clau] = 1;
      o[M.id] = codi_(M, seguent++);
      noves.push(capA.map((k) => (o[k] !== undefined ? o[k] : '')));
      n++;
    });
  });
  if (noves.length) sh.getRange(sh.getLastRow() + 1, 1, noves.length, capA.length).setValues(noves);
  historial_('importació', 'importacio', M.full, '', noves.length + ' entrades');
  marcaVersio_('control_entrada', 'importació');
  const nt = Object.keys(noTrobats);
  Logger.log('Control d\'entrada: ' + files + ' files llegides · ' + n + ' entrades importades · ' + saltades + ' ja hi eren · ' + sense + ' sense data (no s\'importen).');
  Logger.log('Data més recent del full d\'origen: ' + (darrera || '—') + (n ? ' · entrades noves del ' + primeraNova + ' al ' + darreraNova : ' · cap entrada nova') + ' · el full de Gestió («' + M.full + '») ara té ' + (sh.getLastRow() - 1) + ' entrades.');
  if (nt.length) Logger.log('No trobats a l\'alumnat (' + nt.length + '; s\'importen amb el nom tal com era i sense codi d\'alumne): ' + nt.slice(0, 100).join('; '));
}

// ------------------------------------------------------------------ PAS 30 · equips docents per grup-classe
// Execució manual: crea (o completa) un equip per grup-classe a partir d'EQUIPS_DOCENTS (EQ-1ESOA «Equip docent 1r ESO A»,
// tipus docent, columna grups) amb el professorat que hi fa classe, i li dona consulta al mòdul d'alumnat del grup (ESO o
// batxillerat), limitada al grup. No treu res: si es torna a executar, només afegeix el que falti.
function creaEquipsDocents() {
  const ss = SpreadsheetApp.getActive();
  assegura_(FULL.eq);
  const prof = llegeix_(FULL.prof);
  const perNom = {}, perNomC1 = {};
  prof.forEach((p) => { perNom[normNom_([p.nom, p.cognom1, p.cognom2].join(' '))] = p; const k = normNom_(p.nom + ' ' + p.cognom1); perNomC1[k] = perNomC1[k] ? 'repetit' : p; });
  const troba = (t) => {
    if (!Array.isArray(t)) return null;
    return perNom[normNom_(t.join(' '))] || (perNomC1[normNom_(t[0] + ' ' + t[1])] !== 'repetit' ? perNomC1[normNom_(t[0] + ' ' + t[1])] : null) ||
      prof.filter((p) => normNom_(p.cognom1 + ' ' + p.cognom2) === normNom_(t[1] + ' ' + t[2]))[0] || null;
  };
  const shE = ss.getSheetByName(FULL.eq), capE = shE.getRange(1, 1, 1, shE.getLastColumn()).getDisplayValues()[0].map(norm_);
  const equips = llegeix_(FULL.eq), membres = llegeix_(FULL.memb), perms = llegeix_(FULL.perm);
  let nousEq = 0, nousM = 0, nousP = 0;
  const noTrobats = {};
  Object.keys(EQUIPS_DOCENTS).forEach((grup) => {
    const id = 'EQ-' + grup.replace(/^(\d)(r|n|t)\s+/, '$1').replace(/\s+/g, '').toUpperCase();
    if (!equips.some((q) => q.id_equip === id)) {
      const o = { id_equip: id, nom: 'Equip docent ' + grup, tipus: 'docent', descripcio: 'Professorat que fa classe al grup ' + grup + ' (consulta de l\'alumnat del grup)', actiu: 'si', grups: grup };
      shE.appendRow(capE.map((k) => o[k] || '')); nousEq++;
    }
    EQUIPS_DOCENTS[grup].forEach((t) => {
      const p = troba(t);
      if (!p) { noTrobats[Array.isArray(t) ? t[0] + ' ' + t[1] : t] = 1; return; }
      if (!membres.some((m) => m.id_equip === id && m.id_membre === p.id_professor)) { ss.getSheetByName(FULL.memb).appendRow([id, p.id_professor, '']); membres.push({ id_equip: id, id_membre: p.id_professor }); nousM++; }
    });
    const modul = /BAT/.test(grup) ? 'batxillerat' : 'alumnat';
    if (!perms.some((r) => r.id_equip === id && r.id_modul === modul)) { ss.getSheetByName(FULL.perm).appendRow([id, modul, 'consulta']); perms.push({ id_equip: id, id_modul: modul }); nousP++; }
  });
  historial_('creaEquipsDocents', 'equips', FULL.eq, '', JSON.stringify({ equips: nousEq, membres: nousM, permisos: nousP }));
  Logger.log('Equips docents: ' + nousEq + ' equips nous, ' + nousM + ' membres afegits, ' + nousP + ' permisos de consulta (limitats al grup).');
  const nt = Object.keys(noTrobats);
  if (nt.length) Logger.log('No trobats al professorat (afegiu-los a mà a Administració del sistema › Membres): ' + nt.join(', '));
}

// ------------------------------------------------------------------ PAS 30 · importacions de llistats de Clickedu
// Font: un CSV pujat a Drive (separat per ; i en la codificació de Windows, com els exporta Clickedu) o un full de càlcul.
function llegeixFont_(ref) {
  const id = (String(ref || '').match(/[-\w]{25,}/) || [''])[0];
  if (!id) throw new Error('Falta l\'URL del fitxer a config.');
  // Només s'obre com a full de càlcul si ho és (si no, Apps Script anota un error encara que després es llegeixi bé com a CSV)
  const fitxer = DriveApp.getFileById(id);
  if (fitxer.getMimeType() === MimeType.GOOGLE_SHEETS) return SpreadsheetApp.openById(id).getSheets()[0].getDataRange().getDisplayValues();
  const blob = fitxer.getBlob();
  let text = blob.getDataAsString('UTF-8');
  if (text.indexOf('�') >= 0) text = blob.getDataAsString('windows-1252');
  const primera = text.split(/\r?\n/)[0];
  return Utilities.parseCsv(text, (primera.match(/;/g) || []).length >= (primera.match(/,/g) || []).length ? ';' : ',');
}
// Una fila del llistat de Clickedu → camps de GESTIO (dates a aaaa-mm-dd, telèfon sense «34-», província pel codi postal)
function dadesPersona_(cap, r) {
  const g = (k) => { const j = cap.indexOf(normCap_(k)); return j >= 0 ? String(r[j] == null ? '' : r[j]).trim() : ''; };
  const iso = (x) => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(x); return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : ''; };
  const pais = g('País').split(',').map((x) => x.trim()).filter(Boolean);
  let cp = g('Codi postal').replace(/\D/g, '');
  if (!cp && /^\d{4,5}$/.test(pais[0] || '')) cp = pais[0];
  if (cp.length === 4) cp = '0' + cp;
  const poblacio = /^\d/.test(pais[0] || '') ? (pais[1] || '') : (pais[0] || '');
  return { nom: g('Nom'), cognom1: g('Primer cognom'), cognom2: g('Segon cognom'), nif: g('DNI/NIF/NIE').toUpperCase().replace(/[\s.\-]/g, ''),
    data_naixement: iso(g('Data de naixement')), nacionalitat: g('Nacionalitat'), adreca: g('Adreça'), poblacio: poblacio, codi_postal: cp,
    provincia: PROVINCIES[cp.slice(0, 2)] || '', telefon: g('Telèfon mòbil').replace(/^\+?34[-\s]?/, '').replace(/[^\d+]/g, ''), data_arribada_centre: iso(g('Data d\'alta')) };
}
// Omple (sense esborrar res) les dades personals de les persones d'un full (professorat o PAS); crea les que no hi són si es demana
function importaPersones_(modul, ref, camps, crea) {
  const M = MODULS[modul], files = llegeixFont_(ref);
  const fc = files.findIndex((r) => r.some((k) => normCap_(k) === 'primer cognom'));
  if (fc < 0) throw new Error('El fitxer no té la capçalera de Clickedu («Primer cognom», «Nom»…).');
  const cap = files[fc].map(normCap_);
  const sh = fullModul_(M, campsDe_(modul, true));
  const vals = sh.getDataRange().getDisplayValues(), capA = vals[0].map(norm_);
  const col = (k) => capA.indexOf(k);
  const persones = vals.slice(1).map((r, i) => ({ i: i + 1, r: r }));
  const perNif = {}, perNom = {}, perCognoms = {};
  persones.forEach((x) => {
    const nif = String(x.r[col('nif')] || '').toUpperCase(); if (nif) perNif[nif] = x;
    perNom[normNom_([x.r[col('nom')], x.r[col('cognom1')], x.r[col('cognom2')]].join(' '))] = x;
    // Si el nom de pila no coincideix (Ernest/Ernesto, Assumpta/Asunción), els dos cognoms, si només els té una persona
    if (String(x.r[col('cognom2')] || '').trim()) { const k = normNom_(x.r[col('cognom1')] + ' ' + x.r[col('cognom2')]); perCognoms[k] = perCognoms[k] ? 'repetit' : x; }
  });
  const perCog = (d) => { const x = d.cognom2 ? perCognoms[normNom_(d.cognom1 + ' ' + d.cognom2)] : null; return x && x !== 'repetit' ? x : null; };
  const ara = ara_(), noTrobats = [], fets = {}, noves = [];
  let omplerts = 0;
  let seguent = 1 + persones.reduce((m, x) => Math.max(m, Number(String(x.r[col(M.id)]).replace(/\D/g, '')) || 0), 0);
  files.slice(fc + 1).forEach((r) => {
    const d = dadesPersona_(cap, r);
    if (!d.cognom1 && !d.nom) return;
    const x = (d.nif && perNif[d.nif]) || perNom[normNom_([d.nom, d.cognom1, d.cognom2].join(' '))] || perCog(d);
    if (!x) {
      if (!crea) { noTrobats.push([d.cognom1, d.cognom2].filter(Boolean).join(' ') + ', ' + d.nom); return; }
      const o = Object.assign({ estat: 'actiu' }, d); o[M.id] = codi_(M, seguent++); o.data = ara; o.desat_per = 'importació';
      noves.push(capA.map((k) => (k && o[k] !== undefined ? o[k] : ''))); return;
    }
    fets[x.i] = 1;
    camps.forEach((k) => { if (col(k) >= 0 && d[k] && !String(x.r[col(k)] || '').trim()) { x.r[col(k)] = d[k]; omplerts++; x.canvi = 1; } });
    if (x.canvi) { x.r[col('data')] = ara; x.r[col('desat_per')] = 'importació'; }
  });
  const canviades = persones.filter((x) => x.canvi);
  canviades.forEach((x) => sh.getRange(x.i + 1, 1, 1, capA.length).setValues([x.r]));
  if (noves.length) sh.getRange(sh.getLastRow() + 1, 1, noves.length, capA.length).setValues(noves);
  // Qui encara té dades personals buides (persones que no són de baixa)
  const faltes = vals.slice(1).concat(noves).filter((r) => !deBaixa_({ estat: r[col('estat')] }) && !esProva_({ prova: col('prova') >= 0 ? r[col('prova')] : '' }) && r[col('nom')]).map((r) => {
    const f = camps.filter((k) => col(k) >= 0 && !String(r[col(k)] || '').trim());
    return f.length ? [r[col('cognom1')], r[col('cognom2')]].filter(Boolean).join(' ') + ', ' + r[col('nom')] + ' (falta: ' + f.join(', ') + ')' : '';
  }).filter(Boolean);
  historial_('importació', 'dades_personals', M.full, '', JSON.stringify({ persones: canviades.length, camps: omplerts, noves: noves.length }));
  marcaVersio_(modul, 'importació');
  Logger.log(M.full + ': ' + canviades.length + ' persones completades (' + omplerts + ' dades)' + (noves.length ? ', ' + noves.length + ' persones noves' : '') + '.');
  if (noTrobats.length) Logger.log('Al llistat però no a GESTIO (' + noTrobats.length + '): ' + noTrobats.join('; '));
  if (faltes.length) Logger.log('Encara falten dades (' + faltes.length + '): ' + faltes.join('; '));
}
const DADES_PERSONALS = ['nif', 'data_naixement', 'nacionalitat', 'telefon', 'adreca', 'poblacio', 'codi_postal', 'provincia'];
function importaDadesProfessorat() { importaPersones_('professorat', llegeixConfig_().font_dades_professorat, DADES_PERSONALS, false); }
function importaPAS() { importaPersones_('pas', llegeixConfig_().font_pas, DADES_PERSONALS.concat(['data_arribada_centre']), true); }

// ------------------------------------------------------------------ versió de cada mòdul (PAS 29)
// Cada desada deixa «quan i qui» a les propietats de l'script. La pàgina ho pregunta cada minut (acció «versio»):
// si algú altre ha desat el mateix mòdul, ho avisa (els canvis propis sense desar no es perden).
function marcaVersio_(modul, email) {
  try { PropertiesService.getScriptProperties().setProperty('versio_' + modul, ara_() + '|' + email); } catch (e) { /* no és essencial */ }
}
function versio_(modul) {
  try { const v = String(PropertiesService.getScriptProperties().getProperty('versio_' + modul) || ''); const p = v.split('|'); return { data: p[0] || '', per: p[1] || '' }; }
  catch (e) { return { data: '', per: '' }; }
}

// ------------------------------------------------------------------ PAS 29 · camps d'un mòdul: afegeix els que falten
// Insereix els camps de «def» que no hi són (darrere del camp que els precedeix a la definició) i amplia els valors de
// les llistes indicades (afegeix els que falten, conserva els que hi ha). No toca noms, visibilitats ni camps propis.
function sincronitzaCamps_(modul, def, ampliar) {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.camps);
  const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_);
  const iC = (k) => cap.indexOf(k);
  const propis = vals.slice(1).filter((r) => String(r[iC('modul')]) === modul)
    .sort((a, b) => (Number(a[iC('ordre')]) || 0) - (Number(b[iC('ordre')]) || 0));
  if (!propis.length) return;
  const altres = vals.slice(1).filter((r) => String(r[iC('modul')]) !== modul && r.join('') !== '');
  const claus = propis.map((r) => String(r[iC('clau')]));
  const fila = (c) => { const r = cap.map(() => '');
    [['modul', modul], ['clau', c[0]], ['nom', c[1]], ['tipus', c[2]], ['valors', c[3]], ['obligatori', c[4]], ['unic', c[5]],
      ['visible_des_de', c[6]], ['origen', c[7]], ['actiu', 'si']].forEach((kv) => { if (iC(kv[0]) >= 0) r[iC(kv[0])] = kv[1]; });
    return r; };
  const nous = propis.slice(), afegits = [], ampliats = [];
  def.forEach((c, k) => {
    if (claus.indexOf(c[0]) >= 0) return;
    // darrere del camp de la definició més proper que ja hi sigui
    let pos = k === 0 ? 0 : nous.length;   // PAS 72: el primer camp de la definició va al principi
    for (let q = k - 1; q >= 0; q--) { const j = nous.findIndex((r) => String(r[iC('clau')]) === def[q][0]); if (j >= 0) { pos = j + 1; break; } }
    nous.splice(pos, 0, fila(c)); claus.push(c[0]); afegits.push(c[0]);
  });
  (ampliar || []).forEach((k) => {
    const d = def.filter((c) => c[0] === k)[0], r = nous.filter((x) => String(x[iC('clau')]) === k)[0];
    if (!d || !r) return;
    const ara = String(r[iC('valors')] || '').split('|').map((x) => x.trim()).filter(Boolean);
    const falten = d[3].split('|').filter((x) => ara.indexOf(x) < 0);
    if (falten.length) { r[iC('valors')] = ara.concat(falten).join('|'); ampliats.push(k); }
  });
  if (!afegits.length && !ampliats.length) return;
  nous.forEach((r, i) => { r[iC('ordre')] = i + 1; });
  const totes = altres.concat(nous);
  if (vals.length > 1) sh.getRange(2, 1, vals.length - 1, cap.length).clearContent();
  sh.getRange(2, 1, totes.length, cap.length).setValues(totes);
  historial_('configura', 'actualitzacio', FULL.camps, modul, 'afegits: ' + afegits.join(', ') + (ampliats.length ? ' · llistes ampliades: ' + ampliats.join(', ') : ''));
  Logger.log('Camps de ' + modul + ': afegits ' + (afegits.join(', ') || '—') + (ampliats.length ? '; llistes ampliades: ' + ampliats.join(', ') : '') + '.');
}
// PAS 69 · Categoria «Secretaria» (Nou professor/a i Nou alumne/a) i, a «Organització del curs», l'ordre Currículum,
// Desiderata, Ocupació, Horaris · planificador, Horaris · editor i Calendari (els dos mòduls d'horaris, junts)
function canviaModulsPAS69_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.mod);
  const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_), cO = cap.indexOf('ordre'), cG = cap.indexOf('grup');
  const def = {}; MODULS_PER_DEFECTE.forEach((m) => { def[m[0]] = m; });
  const canvi = ['nou_professor', 'nou_alumne', 'curriculum', 'desiderata', 'ocupacio', 'horaris', 'horaris_editor', 'calendari'];
  for (let i = 1; i < vals.length; i++) {
    const d = def[String(vals[i][cap.indexOf('id_modul')])]; if (!d || canvi.indexOf(d[0]) < 0) continue;
    if (cO >= 0) sh.getRange(i + 1, cO + 1).setValues([[d[3]]]);
    if (cG >= 0 && d[5] === 'Secretaria') sh.getRange(i + 1, cG + 1).setValues([[d[5]]]);
  }
  Logger.log('Mòduls: categoria Secretaria (Nou professor/a, Nou alumne/a) i horaris junts a Organització del curs.');
}

// =============================================================================================
// PAS 70 · MATRÍCULA (Secretaria). De moment, només la IMPORTACIÓ de l'exportació del Departament amb l'alumnat assignat
// al centre (fitxer «report_actual…csv»: una fila per alumne/a, separat per «;», en codificació de Windows). Cada fila va
// a ijm_alumnat_db › matricula (clau: identificador de l'alumne/a + curs acadèmic). Les dades de l'alumnat no surten
// d'ijm_alumnat_db; la importació és del navegador (el fitxer es llegeix allà) al servidor.
// =============================================================================================
const CAMPS_MATRICULA_ = [
  ['id_ralc', "Identificador de l\'alumne/a"],
  ['nom', "Nom alumne"],
  ['cognom1', "Primer cognom"],
  ['cognom2', "Segon cognom"],
  ['sexe', "Sexe"],
  ['nacionalitat', "Nacionalitat"],
  ['data_naixement', "Data Naixement"],
  ['pais_naixement', "País Naixement"],
  ['provincia_naixement', "Província Naixement"],
  ['municipi_naixement', "Municipi Naixement"],
  ['estat_alumne', "Estat Alumne"],
  ['emancipat', "Emancipat"],
  ['tutelat', "Tutelat"],
  ['custodia_compartida', "Custòdia Compartida"],
  ['dni', "DNI"],
  ['nie', "NIE"],
  ['pass', "PASS"],
  ['tis', "TIS"],
  ['tipus_via1', "Tipus Via1"],
  ['nom_via1', "Nom Via1"],
  ['numero_via1', "Número Via1"],
  ['bloc_via1', "Bloc Via1"],
  ['escala_via1', "Escala Via1"],
  ['planta_via1', "Planta Via1"],
  ['porta_via1', "Porta Via1"],
  ['resta_dades_adreca_via1', "Resta Dades Adreça Via1"],
  ['pais_residencia_via1', "País Residència Via1"],
  ['provincia_residencia_via1', "Província Residència Via1"],
  ['municipi_residencia_via1', "Municipi Residència Via1"],
  ['localitat_residencia_via1', "Localitat Residència Via1"],
  ['codi_postal_via1', "Codi Postal Via1"],
  ['telefon_via1', "Telèfon Via1"],
  ['email_via1', "Email Via1"],
  ['observacions_via1', "Observacions Via1"],
  ['tipus_via2', "Tipus Via2"],
  ['nom_via2', "Nom Via2"],
  ['numero_via2', "Número Via2"],
  ['bloc_via2', "Bloc Via2"],
  ['escala_via2', "Escala Via2"],
  ['planta_via2', "Planta Via2"],
  ['porta_via2', "Porta Via2"],
  ['resta_dades_adreca_via2', "Resta Dades Adreça Via2"],
  ['pais_residencia_via2', "País Residència Via2"],
  ['provincia_residencia_via2', "Província Residència Via2"],
  ['municipi_residencia_via2', "Municipi Residència Via2"],
  ['localitat_residencia_via2', "Localitat Residència Via2"],
  ['codi_postal_via2', "Codi Postal Via2"],
  ['telefon_via2', "Telèfon Via2"],
  ['email_via2', "Email Via2"],
  ['observacions_via2', "Observacions Via2"],
  ['persona_juridica', "Persona Jurídica"],
  ['tipus_document_tutor1', "Tipus Document Tutor1"],
  ['numero_document_tutor1', "Número Document Tutor1"],
  ['nom_tutor1', "Nom Tutor1"],
  ['primer_cognom_tutor1', "Primer Cognom Tutor1"],
  ['segon_cognom_tutor1', "Segon Cognom Tutor1"],
  ['tipus_document_tutor2', "Tipus Document Tutor2"],
  ['numero_document_tutor2', "Número Document Tutor2"],
  ['nom_tutor2', "Nom Tutor2"],
  ['primer_cognom_tutor2', "Primer Cognom Tutor2"],
  ['segon_cognom_tutor2', "Segon Cognom Tutor2"],
  ['curs_academic', "Curs Acadèmic"],
  ['periode', "Període"],
  ['codi_centre', "Codi Centre"],
  ['codi_ensenyament', "Codi Ensenyament"],
  ['especialitat_esportiva', "Especialitat esportiva"],
  ['nivell', "Nivell"],
  ['regim', "Règim"],
  ['bloc_batx_nocturn', "Bloc Batx Nocturn"],
  ['torn', "Torn"],
  ['modalitat', "Modalitat"],
  ['nese', "NESE"],
  ['motiu_nese', "Motiu NESE"],
  ['nese_validada_principal', "NESE validada Principal"],
  ['nese_validada_secundaria', "NESE validada Secundària"],
  ['ocupa_placa', "Ocupa Plaça"],
  ['escolaritzacio_compartida', "Escolarització Compartida"],
  ['codi_centre_comp', "Codi Centre Comp"],
  ['codi_centre_exped', "Codi Centre Exped"],
  ['data_ini_esc_comp', "Data Ini Esc Comp"],
  ['data_fi_esc_comp', "Data Fi Esc Comp"],
  ['data_matricula', "Data Matrícula"],
  ['data_registre_matricula', "Data Registre Matrícula"],
  ['data_baixa', "Data Baixa"],
  ['data_registre_baixa_mat', "Data Registre Baixa Mat"],
  ['motiu_baixa', "Motiu Baixa"],
  ['estat_matricula', "Estat Matrícula"],
  ['pendent_coordinar_esc_comp', "Pendent Coordinar Esc Comp"],
  ['pendent_pagament', "Pendent Pagament"],
  ['nota_qpre', "Nota QPRE"],
  ['nota_q34', "Nota Q34"],
  ['cessio_de_dades', "Cessió de dades"],
  ['data_darrera_actualitzacio', "Data darrera actualització"],
  ['data_caducitat_autoritzacio', "Data caducitat autorització"]
];
// PAS 71: «prova» (registre de prova), «origen» (importat / alta manual) i la convocatòria (data i qui; encara no s'envia res)
const CAP_MATRICULA_ = CAMPS_MATRICULA_.map((c) => c[0]).concat(['etapa', 'nivell_gestio', 'estat_gestio', 'importat', 'importat_per', 'actualitzat', 'prova', 'origen', 'convocada', 'convocada_per', 'actualitzat_per', 'formulari', 'formalitzada', 'formalitzada_per', 'via_formalitzacio']);   // PAS 72: formalització
// Columnes que es veuen a la llista del mòdul (la resta es desa però no es mostra)
const LLISTA_MATRICULA_ = ['id_ralc', 'nom', 'cognom1', 'cognom2', 'data_naixement', 'codi_ensenyament', 'nivell', 'etapa', 'nivell_gestio', 'curs_academic', 'estat_matricula', 'data_matricula',
  'data_baixa', 'motiu_baixa', 'email_via1', 'telefon_via1', 'nom_tutor1', 'primer_cognom_tutor1', 'nom_tutor2', 'primer_cognom_tutor2', 'estat_gestio', 'importat', 'actualitzat'];
function fullMatricula_() {
  const ss = ssAlumnat_(); let sh = ss.getSheetByName(FULL.mat);
  if (!sh) { sh = ss.insertSheet(FULL.mat); sh.getRange(1, 1, sh.getMaxRows(), Math.max(sh.getMaxColumns(), CAP_MATRICULA_.length)).setNumberFormat('@');
    sh.getRange(1, 1, 1, CAP_MATRICULA_.length).setValues([CAP_MATRICULA_]).setFontWeight('bold'); sh.setFrozenRows(1); return sh; }
  const act = sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0] : [], falten = CAP_MATRICULA_.filter((k) => act.indexOf(k) < 0);
  if (falten.length) sh.getRange(1, act.length + 1, 1, falten.length).setValues([falten]).setFontWeight('bold');
  return sh;
}
// «BATXLOE 2000» / «ESO LOE…» + nivell → etapa i nivell de GESTIO («1r BAT», «3r ESO»)
function nivellMatricula_(codi, nivell) {
  const n = Number(String(nivell || '').replace(/\D/g, '')) || 0, c = String(codi || '').toUpperCase();
  if (/BATX/.test(c)) return { etapa: 'Batxillerat', nivell: NIVELLS_BAT[n - 1] || '' };
  if (/ESO/.test(c)) return { etapa: 'ESO', nivell: NIVELLS_ESO[n - 1] || '' };
  return { etapa: '', nivell: '' };
}
const dataIsoMat_ = (x) => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(x || '').trim()); return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : String(x || '').trim(); };
const DATES_MATRICULA_ = { data_naixement: 1, data_matricula: 1, data_registre_matricula: 1, data_baixa: 1, data_registre_baixa_mat: 1, data_ini_esc_comp: 1, data_fi_esc_comp: 1, data_darrera_actualitzacio: 1, data_caducitat_autoritzacio: 1 };
function matriculaDades_(ctx) {
  if (!pot_(ctx, 'matricula', 'consulta')) return { ok: false, error: 'sense_permis' };
  const sh = ssAlumnat_().getSheetByName(FULL.mat);
  const files = sh && sh.getLastRow() > 1 ? llegeixFull_(sh) : [];
  const resum = {}; files.forEach((r) => { const k = (r.nivell_gestio || r.codi_ensenyament || '?') + ' · ' + (r.estat_matricula || '?'); resum[k] = (resum[k] || 0) + 1; });
  // PAS 71: totes les dades de cada fila (per editar-la) i el nom de cada camp
  return { ok: true, esquema: ESQUEMA, nivell: ctx.nivell('matricula'), obert: obert_(ctx), columnes: CAMPS_MATRICULA_.length, camps: CAMPS_MATRICULA_.map((c) => ({ clau: c[0], nom: c[1].trim() })),
    // PAS 72: el formulari (JSON) no s'envia a la llista: només si n'hi ha; es demana per a cada fitxa (matricula_formulari)
    files: files.map((r) => { const o = {}; CAP_MATRICULA_.forEach((k) => { o[k] = k === 'formulari' ? (r[k] ? 'sí' : '') : r[k] == null ? '' : String(r[k]); }); return o; }), resum: resum, plantilla: plantillaConvoca_(),
    formulari_cfg: ((c) => ({ direccio: String(c.matricula_direccio || ''), iban_afa: String(c.matricula_iban_afa || ''), iban_taquilles: String(c.matricula_iban_taquilles || ''), curs: String(c.curs || '') }))(ctx.cfg || llegeixConfig_()) };
}
// PAS 72 · Formulari de matrícula d'un registre (respostes desades)
function matriculaFormulari_(ctx, req) {
  if (!pot_(ctx, 'matricula', 'consulta')) return { ok: false, error: 'sense_permis' };
  const sh = ssAlumnat_().getSheetByName(FULL.mat); if (!sh) return { ok: false, error: 'no_trobat' };
  const f = llegeixFull_(sh).filter((r) => String(r.id_ralc) === String(req.id_ralc || '') && String(r.curs_academic) === String(req.curs_academic || ''))[0];
  if (!f) return { ok: false, error: 'no_trobat' };
  let resp = {}; try { resp = JSON.parse(String(f.formulari || '')) || {}; } catch (e) { resp = {}; }
  return { ok: true, respostes: resp, formalitzada: String(f.formalitzada || ''), formalitzada_per: String(f.formalitzada_per || ''), via: String(f.via_formalitzacio || '') };
}
// Desa les respostes del formulari (presencial, des de secretaria). Comprova els camps obligatoris i les respostes dels documents.
function matriculaFormulariDesa_(ctx, req) {
  if (!pot_(ctx, 'matricula', 'edicio')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const r = req.respostes && typeof req.respostes === 'object' ? req.respostes : null; if (!r) return { ok: false, error: 'dades_invalides' };
  const net = {}; Object.keys(r).slice(0, 200).forEach((k) => { if (!/^[a-z0-9_]{1,40}$/.test(k)) return; const v = r[k];
    net[k] = Array.isArray(v) ? v.slice(0, 10).map((x) => String(x).slice(0, 80)) : String(v == null ? '' : v).slice(0, 1500); });
  const err = [], falta = (k, nom) => { if (!String(net[k] || '').trim()) err.push('Falta: ' + nom + '.'); };
  if (req.complet) { [['nom', 'nom de l\'alumne/a'], ['cognom1', 'primer cognom de l\'alumne/a'], ['data_naixement', 'data de naixement'], ['r1_nom', 'nom del 1r responsable'], ['r1_cognom1', 'cognom del 1r responsable'], ['r1_document', 'document del 1r responsable'], ['r1_email', 'correu del 1r responsable'], ['r1_mobil', 'mòbil del 1r responsable']].forEach((x) => falta(x[0], x[1]));
    ['compromis', 'atencio_medica', 'mobil'].forEach((k) => { if (net[k] !== 'accepta') err.push('Cal acceptar: ' + { compromis: 'carta de compromís educatiu', atencio_medica: 'criteris d\'atenció mèdica', mobil: 'normativa de dispositius mòbils' }[k] + '.'); }); }
  if (net.r1_email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(net.r1_email)) err.push('El correu del 1r responsable no és vàlid.');
  if (err.length) return { ok: false, error: 'dades_invalides', errors: err.slice(0, 20) };
  const json = JSON.stringify(net); if (json.length > 45000) return { ok: false, error: 'dades_invalides', errors: ['Massa text.'] };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = fullMatricula_(), v = sh.getDataRange().getValues(), cap = v[0].map(String), ix = (k) => cap.indexOf(k);
    const i = v.findIndex((x, j) => j > 0 && String(x[ix('id_ralc')]) === String(req.id_ralc || '') && String(x[ix('curs_academic')]) === String(req.curs_academic || ''));
    if (i < 1) return { ok: false, error: 'no_trobat' };
    const fila = v[i].slice(), ara = ara_();
    fila[ix('formulari')] = json;
    if (req.complet) { fila[ix('formalitzada')] = ara; fila[ix('formalitzada_per')] = ctx.email; fila[ix('via_formalitzacio')] = 'presencial'; if (fila[ix('estat_gestio')] !== 'baixa') fila[ix('estat_gestio')] = 'formalitzada'; }
    fila[ix('actualitzat')] = ara; fila[ix('actualitzat_per')] = ctx.email;
    sh.getRange(i + 1, 1, 1, fila.length).setValues([fila.map((x) => String(x == null ? '' : x))]);
    historial_(ctx.email, req.complet ? 'matricula_formalitza' : 'matricula_formulari', FULL.mat, String(req.id_ralc), '');
    marcaVersio_('matricula', ctx.email);
    return { ok: true, desat: true, fila: filaMatObj_(cap, fila) };   // PAS 74: resposta lleugera
  } finally { lock.releaseLock(); }
}
// req.files = [[capçalera…], [fila…], …] tal com és al fitxer; req.prova = true només compta (no desa)
function matriculaImporta_(ctx, req) {
  if (!pot_(ctx, 'matricula', 'edicio')) return { ok: false, error: 'sense_permis' };
  const F = Array.isArray(req.files) ? req.files : [];
  if (F.length < 2 || F.length > 5001) return { ok: false, error: 'dades_invalides', errors: ['El fitxer no té files d\'alumnat (o en té més de 5.000).'] };
  const cap = (F[0] || []).map(normCap_), idx = {}, desconegudes = [];
  CAMPS_MATRICULA_.forEach((c) => { idx[c[0]] = cap.indexOf(normCap_(c[1])); });
  if (idx.id_ralc < 0 || idx.nom < 0 || idx.cognom1 < 0) return { ok: false, error: 'dades_invalides', errors: ['No és l\'exportació de l\'alumnat assignat: falten les columnes «Identificador de l\'alumne/a», «Nom alumne» o «Primer cognom».'] };
  (F[0] || []).forEach((h) => { const k = normCap_(h); if (k && !CAMPS_MATRICULA_.some((c) => normCap_(c[1]) === k)) desconegudes.push(String(h).trim()); });
  const ara = ara_(), noves = [], errors = [], vist = {};
  F.slice(1).forEach((r, i) => {
    if (!Array.isArray(r) || !r.some((x) => String(x || '').trim())) return;
    const o = {}; CAMPS_MATRICULA_.forEach((c) => { const j = idx[c[0]]; let v = j >= 0 ? String(r[j] == null ? '' : r[j]).trim().slice(0, 300) : ''; if (DATES_MATRICULA_[c[0]]) v = dataIsoMat_(v); o[c[0]] = v; });
    if (!o.id_ralc) { errors.push('Fila ' + (i + 2) + ': sense identificador de l\'alumne/a.'); return; }
    const clau = o.id_ralc + '|' + o.curs_academic; if (vist[clau]) { errors.push('Fila ' + (i + 2) + ': alumne/a repetit al fitxer (' + o.id_ralc + ').'); return; } vist[clau] = 1;
    const nv = nivellMatricula_(o.codi_ensenyament, o.nivell); o.etapa = nv.etapa; o.nivell_gestio = nv.nivell;
    noves.push(o);
  });
  if (!noves.length) return { ok: false, error: 'dades_invalides', errors: errors.length ? errors.slice(0, 10) : ['Cap fila amb dades.'] };
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const sh = fullMatricula_(), vals = sh.getDataRange().getValues(), capF = vals[0].map(String), ix = {}; capF.forEach((k, j) => { ix[k] = j; });
    const perClau = {}; for (let i = 1; i < vals.length; i++) perClau[vals[i][ix.id_ralc] + '|' + vals[i][ix.curs_academic]] = i;
    let nous = 0, actualitzats = 0, iguals = 0; const canvis = [];
    noves.forEach((o) => {
      const i = perClau[o.id_ralc + '|' + o.curs_academic];
      if (i === undefined) { nous++; o.estat_gestio = 'importada'; o.origen = 'importat'; o.importat = ara; o.importat_per = ctx.email; o.actualitzat = ''; canvis.push(['nova', o]); return; }
      const ant = vals[i], dif = CAMPS_MATRICULA_.some((c) => String(ant[ix[c[0]]] == null ? '' : ant[ix[c[0]]]) !== o[c[0]]);
      if (!dif) { iguals++; return; }
      actualitzats++;
      // PAS 71: es conserven les columnes pròpies de GESTIO (estat, prova, origen, convocatòria…)
      capF.forEach((k, j) => { if (o[k] === undefined) o[k] = ant[j] == null ? '' : String(ant[j]); });
      o.estat_gestio = String(ant[ix.estat_gestio] || 'importada'); o.actualitzat = ara; if (ix.actualitzat_per !== undefined) o.actualitzat_per = ctx.email; canvis.push(['fila', o, i]);
    });
    const res = { ok: true, prova: !!req.prova, files: noves.length, nous: nous, actualitzats: actualitzats, iguals: iguals, errors: errors.slice(0, 20), columnes_desconegudes: desconegudes.slice(0, 20),
      per_nivell: noves.reduce((t, o) => { const k = o.nivell_gestio || o.codi_ensenyament || '?'; t[k] = (t[k] || 0) + 1; return t; }, {}),
      baixes: noves.filter((o) => /baixa/i.test(o.estat_matricula)).length };
    if (req.prova) return res;
    const fila = (o) => capF.map((k) => (o[k] === undefined ? '' : o[k]));
    canvis.filter((c) => c[0] === 'fila').forEach((c) => { sh.getRange(c[2] + 1, 1, 1, capF.length).setValues([fila(c[1])]); });
    const nousF = canvis.filter((c) => c[0] === 'nova').map((c) => fila(c[1]));
    if (nousF.length) sh.getRange(sh.getLastRow() + 1, 1, nousF.length, capF.length).setNumberFormat('@').setValues(nousF);
    historial_(ctx.email, 'matricula_importa', FULL.mat, '', nous + ' noves · ' + actualitzats + ' actualitzades · ' + iguals + ' iguals');
    marcaVersio_('matricula', ctx.email);
    return Object.assign(res, { dades: matriculaDades_(ctx) });
  } finally { lock.releaseLock(); }
}

// PAS 71 · Alta, modificació, baixa (i esborrat) d'un registre de matrícula. Clau: identificador (RALC) + curs acadèmic.
// Una alta manual sense identificador rep «MAN-…»; un registre de prova, «PROVA-…» i prova = sí (no es convoca mai).
const EDITABLES_MATRICULA_ = CAMPS_MATRICULA_.map((c) => c[0]).filter((k) => k !== 'id_ralc');
// PAS 74 · Resposta lleugera de la matrícula: només la fila desada (el client la combina amb les que ja té)
function filaMatObj_(cap, fila) { const o = {}; CAP_MATRICULA_.forEach((k) => { const j = cap.indexOf(k); const v = j >= 0 && fila[j] != null ? String(fila[j]) : ''; o[k] = k === 'formulari' ? (v ? 'sí' : '') : v; }); return o; }
function matriculaDesa_(ctx, req) {
  if (!pot_(ctx, 'matricula', 'edicio')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const v = req.valors || {}, nou = !!req.nou, err = [];
  const o = {}; EDITABLES_MATRICULA_.forEach((k) => { if (v[k] !== undefined) { let x = String(v[k] == null ? '' : v[k]).trim().slice(0, 300); if (DATES_MATRICULA_[k]) x = dataIsoMat_(x); o[k] = x; } });
  if (nou && !String(v.nom || '').trim()) err.push('Cal el nom.');
  if (nou && !String(v.cognom1 || '').trim()) err.push('Cal el primer cognom.');
  if (o.data_naixement && !/^\d{4}-\d{2}-\d{2}$/.test(o.data_naixement)) err.push('La data de naixement ha de ser dd/mm/aaaa.');
  if (o.email_via1 && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(o.email_via1)) err.push('El correu no és vàlid.');
  if (err.length) return { ok: false, error: 'dades_invalides', errors: err };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  let resposta = null;
  try {
    const sh = fullMatricula_(), vals = sh.getDataRange().getValues(), cap = vals[0].map(String), ix = {}; cap.forEach((k, j) => { ix[k] = j; });
    const ara = ara_(), curs = String(nou ? (o.curs_academic || String(req.curs || '') || cursMatricula_(ctx)) : req.curs_academic || '');
    let id = String(req.id_ralc || v.id_ralc || '').trim();
    if (nou) {
      const prova = !!req.prova;
      if (!id) id = (prova ? 'PROVA-' : 'MAN-') + ara.replace(/\D/g, '').slice(2, 14);
      if (vals.some((r, i) => i > 0 && String(r[ix.id_ralc]) === id && String(r[ix.curs_academic]) === curs)) return { ok: false, error: 'dades_invalides', errors: ['Ja hi ha un registre amb l\'identificador ' + id + ' el curs ' + curs + '.'] };
      const nv = nivellMatricula_(o.codi_ensenyament, o.nivell);
      const f = Object.assign({}, o, { id_ralc: id, curs_academic: curs, etapa: nv.etapa, nivell_gestio: nv.nivell || o.nivell_gestio || '', estat_gestio: prova ? 'prova' : 'alta manual', prova: prova ? 'sí' : '', origen: prova ? 'prova' : 'manual',
        importat: ara, importat_per: ctx.email, estat_matricula: o.estat_matricula || 'ALTA' });
      const nova = cap.map((k) => (f[k] === undefined ? '' : f[k]));
      sh.getRange(sh.getLastRow() + 1, 1, 1, cap.length).setNumberFormat('@').setValues([nova]);
      historial_(ctx.email, 'matricula_alta', FULL.mat, id, prova ? 'registre de prova' : 'alta manual');
      resposta = filaMatObj_(cap, nova);
    } else {
      const i = vals.findIndex((r, j) => j > 0 && String(r[ix.id_ralc]) === id && String(r[ix.curs_academic]) === curs);
      if (i < 1) return { ok: false, error: 'no_trobat' };
      const fila = vals[i].map((x) => (x == null ? '' : String(x))), canvis = [];
      Object.keys(o).forEach((k) => { if (ix[k] !== undefined && fila[ix[k]] !== o[k]) { canvis.push(k); fila[ix[k]] = o[k]; } });
      if (req.estat_gestio !== undefined && ['baixa', 'importada', 'alta manual', 'prova', 'convocada', 'formalitzada'].indexOf(String(req.estat_gestio)) >= 0 && fila[ix.estat_gestio] !== req.estat_gestio) { canvis.push('estat_gestio'); fila[ix.estat_gestio] = String(req.estat_gestio); }
      if (!canvis.length) return { ok: true, sense_canvis: true, fila: filaMatObj_(cap, fila) };
      const nv = nivellMatricula_(fila[ix.codi_ensenyament], fila[ix.nivell]); if (nv.nivell) { fila[ix.etapa] = nv.etapa; fila[ix.nivell_gestio] = nv.nivell; }
      fila[ix.actualitzat] = ara; if (ix.actualitzat_per !== undefined) fila[ix.actualitzat_per] = ctx.email;
      sh.getRange(i + 1, 1, 1, cap.length).setValues([fila]);
      historial_(ctx.email, 'matricula_modifica', FULL.mat, id, canvis.join(', ').slice(0, 300));
      resposta = filaMatObj_(cap, fila);
    }
    marcaVersio_('matricula', ctx.email);
  } finally { lock.releaseLock(); }
  return { ok: true, desat: true, fila: resposta };
}
// Esborrat definitiu (només administració): pensat per als registres de prova i les altes fetes per error
function matriculaEsborra_(ctx, req) {
  if (!pot_(ctx, 'matricula', 'admin')) return { ok: false, error: 'sense_permis' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = fullMatricula_(), vals = sh.getDataRange().getValues(), cap = vals[0].map(String), iR = cap.indexOf('id_ralc'), iC = cap.indexOf('curs_academic');
    const i = vals.findIndex((r, j) => j > 0 && String(r[iR]) === String(req.id_ralc || '') && String(r[iC]) === String(req.curs_academic || ''));
    if (i < 1) return { ok: false, error: 'no_trobat' };
    sh.deleteRow(i + 1);
    historial_(ctx.email, 'matricula_esborra', FULL.mat, String(req.id_ralc), '');
    marcaVersio_('matricula', ctx.email);
  } finally { lock.releaseLock(); }
  return { ok: true, esborrat: true, id_ralc: String(req.id_ralc || ''), curs_academic: String(req.curs_academic || '') };
}
const cursMatricula_ = (ctx) => { const c = String((ctx.cfg || {}).curs || ''); return /^\d{4}-\d{4}$/.test(c) ? c.slice(0, 4) : String(new Date().getFullYear()); };
// PAS 71 · «Convoca la família» (DISSENY: de moment NO envia cap correu). Prepara, per als registres triats, el correu que
// rebria cada família (adreça de la preinscripció = correu de l'adreça 1) amb la plantilla de config › matricula_plantilla.
const PLANTILLA_CONVOCA_ = { assumpte: 'Matrícula {curs} · {alumne} · Institut Joan Miró',
  cos: 'Benvolguda família,\n\n{alumne} té plaça assignada a l\'Institut Joan Miró per cursar {nivell} el curs {curs}.\n\nPer formalitzar la matrícula en línia, entreu a l\'enllaç següent (és personal i caduca en 24 hores):\n{enllac}\n\nSi preferiu fer-la presencialment, truqueu a secretaria per demanar cita.\n\nCordialment,\nSecretaria · Institut Joan Miró' };
function plantillaConvoca_() { try { const p = JSON.parse(String(llegeixConfig_().matricula_plantilla || '')); if (p && p.assumpte && p.cos) return p; } catch (e) { /* per defecte */ } return PLANTILLA_CONVOCA_; }
function matriculaConvoca_(ctx, req) {
  if (!pot_(ctx, 'matricula', 'edicio')) return { ok: false, error: 'sense_permis' };
  if (req.plantilla) {   // desa la plantilla (assumpte i cos)
    const pl = { assumpte: String(req.plantilla.assumpte || '').slice(0, 200), cos: String(req.plantilla.cos || '').slice(0, 5000) };
    if (!pl.assumpte || !pl.cos) return { ok: false, error: 'dades_invalides', errors: ['Cal l\'assumpte i el text.'] };
    posaConfig_('matricula_plantilla', JSON.stringify(pl));
  }
  const pl = plantillaConvoca_(), ids = (req.ids || []).map(String), cfgCurs = ctx.cfg.curs || '';
  const sh = ssAlumnat_().getSheetByName(FULL.mat), files = sh && sh.getLastRow() > 1 ? llegeixFull_(sh) : [];
  const omple = (t, f) => String(t).replace(/\{alumne\}/g, [f.nom, f.cognom1, f.cognom2].filter(Boolean).join(' ')).replace(/\{nom\}/g, f.nom || '').replace(/\{nivell\}/g, f.nivell_gestio || f.nivell || '')
    .replace(/\{curs\}/g, cfgCurs || f.curs_academic || '').replace(/\{enllac\}/g, '[l\'enllaç personal es generarà quan l\'accés verificat estigui en marxa]').replace(/\{identificador\}/g, f.id_ralc || '');
  const triats = files.filter((f) => ids.indexOf(f.id_ralc + '|' + f.curs_academic) >= 0), correus = [], exclosos = [];
  triats.forEach((f) => {
    const nom = [f.cognom1, f.cognom2].filter(Boolean).join(' ') + ', ' + f.nom;
    if (f.prova === 'sí' && !req.inclou_proves) return exclosos.push({ nom: nom, motiu: 'registre de prova' });
    if (f.estat_gestio === 'baixa' || /baixa/i.test(f.estat_matricula)) return exclosos.push({ nom: nom, motiu: 'de baixa' });
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email_via1 || '')) return exclosos.push({ nom: nom, motiu: 'sense correu vàlid' });
    correus.push({ id: f.id_ralc + '|' + f.curs_academic, nom: nom, nivell: f.nivell_gestio || f.nivell, a: f.email_via1, assumpte: omple(pl.assumpte, f), cos: omple(pl.cos, f), ja_convocada: f.convocada || '' });
  });
  // NO s'envia res: l'enviament s'activarà quan hi hagi l'accés verificat al formulari (vegeu el disseny)
  return { ok: true, enviament_actiu: false, plantilla: pl, correus: correus, exclosos: exclosos, triats: triats.length };
}
// PAS 30 · ordre de les targetes: Professorat, PAS, Alumnat ESO, Alumnat Batxillerat, Nou professor/a, Control d'entrada
function canviaOrdreModulsPAS30_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.mod);
  const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_);
  const ordre = {}; MODULS_PER_DEFECTE.forEach((m) => { ordre[m[0]] = m[3]; });
  if (vals.slice(1).some((r) => String(r[cap.indexOf('id_modul')]) === 'pas' && Number(r[cap.indexOf('ordre')]) === 2)) return;   // ja fet
  for (let i = 1; i < vals.length; i++) { const id = String(vals[i][cap.indexOf('id_modul')]); if (ordre[id] !== undefined) sh.getRange(i + 1, cap.indexOf('ordre') + 1).setValues([[ordre[id]]]); }
  Logger.log('Mòduls reordenats: Professorat, PAS, Alumnat ESO, Alumnat Batxillerat…');
}
// PAS 30 · professorat: especialitat passa a desplegable (els valors d'ara s'hi adapten si són clars) i «Anys» → «Anys docència»
function canviaCampsProfessoratPAS30_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.camps);
  const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_);
  const iC = (k) => cap.indexOf(k);
  let canvi = false;
  for (let i = 1; i < vals.length; i++) {
    if (String(vals[i][iC('modul')]) !== 'professorat') continue;
    const k = String(vals[i][iC('clau')]);
    if (k === 'especialitat' && norm_(vals[i][iC('tipus')]) === 'text') { sh.getRange(i + 1, iC('tipus') + 1).setValues([['llista']]); sh.getRange(i + 1, iC('valors') + 1).setValues([[ESPECIALITATS.join('|')]]); canvi = true; }
    if (k === 'anys' && String(vals[i][iC('nom')]) === 'Anys') { sh.getRange(i + 1, iC('nom') + 1).setValues([['Anys docència']]); canvi = true; }
  }
  if (!canvi) return;
  // Dades: especialitat d'ara → valor de la llista (les que no s'entenen es conserven i surten al registre)
  const shP = SpreadsheetApp.getActive().getSheetByName(FULL.prof);
  if (shP && shP.getLastRow() > 1) {
    const c = shP.getRange(1, 1, 1, shP.getLastColumn()).getDisplayValues()[0].map(norm_), j = c.indexOf('especialitat');
    if (j >= 0) {
      const col = shP.getRange(2, j + 1, shP.getLastRow() - 1, 1).getDisplayValues(), dubtes = [];
      const nou = col.map((r) => { const v = String(r[0]).trim(); if (!v || ESPECIALITATS.indexOf(v) >= 0) return [v]; const k = normCap_(v);
        const e = ESPECIALITATS.filter((x) => normCap_(x) === k)[0] || ESPECIALITAT_ALIES[k]; if (!e) dubtes.push(v); return [e || v]; });
      shP.getRange(2, j + 1, nou.length, 1).setValues(nou);
      if (dubtes.length) Logger.log('Especialitats que no són a la llista (es conserven; corregiu-les des del web): ' + dubtes.join(', '));
    }
  }
  historial_('configura', 'actualitzacio', FULL.camps, 'professorat', 'especialitat → llista; Anys → Anys docència');
  Logger.log('Professorat: Especialitat és un desplegable i «Anys» passa a «Anys docència».');
}
// Arxiva camps (actiu = no, no obligatoris): les dades es conserven a la pestanya
function arxivaCamps_(modul, claus) {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.camps);
  const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_);
  const fets = [];
  for (let i = 1; i < vals.length; i++) {
    if (String(vals[i][cap.indexOf('modul')]) !== modul || claus.indexOf(String(vals[i][cap.indexOf('clau')])) < 0 || norm_(vals[i][cap.indexOf('actiu')]) === 'no') continue;
    sh.getRange(i + 1, cap.indexOf('actiu') + 1).setValues([['no']]); sh.getRange(i + 1, cap.indexOf('obligatori') + 1).setValues([['no']]);
    fets.push(String(vals[i][cap.indexOf('clau')]));
  }
  if (fets.length) { historial_('configura', 'actualitzacio', FULL.camps, modul, 'arxivats: ' + fets.join(', ')); Logger.log('Camps arxivats a ' + modul + ': ' + fets.join(', ') + ' (les dades es conserven).'); }
}

// PAS 29 · el mòdul «Alumnat» passa a dir-se «Alumnat ESO» (si encara té el nom i la descripció de sempre)
function canviaModulsPAS29_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.mod);
  const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_);
  const def = MODULS_PER_DEFECTE.filter((m) => m[0] === 'alumnat')[0];
  for (let i = 1; i < vals.length; i++) {
    if (String(vals[i][cap.indexOf('id_modul')]) !== 'alumnat') continue;
    if (String(vals[i][cap.indexOf('nom')]) === 'Alumnat') sh.getRange(i + 1, cap.indexOf('nom') + 1).setValues([[def[1]]]);
    if (/1r i 2n d'ESO/.test(String(vals[i][cap.indexOf('descripcio')]))) sh.getRange(i + 1, cap.indexOf('descripcio') + 1).setValues([[def[2]]]);
  }
}

// PAS 24: el nivell consulta del professorat només veu nom, cognoms, especialitat, correus i càrrec.
// Només s'aplica una vegada (config › esquema < 24): si després l'admin en torna a fer visible algun, es respecta.
function visibilitatConsultaPAS24_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.camps);
  const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_);
  const im = cap.indexOf('modul'), ik = cap.indexOf('clau'), iv = cap.indexOf('visible_des_de');
  const canviats = [];
  for (let i = 1; i < vals.length; i++) {
    if (String(vals[i][im]) !== 'professorat') continue;
    const k = String(vals[i][ik]);
    if (PROFESSORAT_CONSULTA.indexOf(k) < 0 && norm_(vals[i][iv]) === 'consulta') { sh.getRange(i + 1, iv + 1).setValues([['edicio']]); canviats.push(k); }
  }
  if (canviats.length) { historial_('configura', 'actualitzacio', FULL.camps, 'professorat', 'visibles des d\'edició: ' + canviats.join(', ')); Logger.log('Professorat · ara només des d\'edició: ' + canviats.join(', ')); }
}

// Execució manual: importa el professorat del full indicat a config › font_professorat (una vegada).
// Les capçaleres es reconeixen pel nom (vegeu IMPORTACIO_PROFESSORAT); les altres columnes no s'importen.
// No duplica: si el correu institutjoanmiro ja hi és, la persona se salta.
// Definitiu / Comissió serveis / Provisional / Interí (una X) → camp únic «situacio». Tothom entra amb estat «actiu».
function importaProfessorat() {
  const cfg = llegeixConfig_();
  const font = String(cfg.font_professorat || '').trim();
  if (!font) throw new Error('Cal posar l\'ID o l\'URL del full a config › font_professorat.');
  const idFont = (font.match(/[-\w]{25,}/) || [font])[0];
  const origen = SpreadsheetApp.openById(idFont);
  const pest = cfg.font_professorat_pestanya ? origen.getSheetByName(cfg.font_professorat_pestanya) : origen.getSheets()[0];
  if (!pest) throw new Error('No trobo la pestanya ' + cfg.font_professorat_pestanya);
  const vals = pest.getDataRange().getDisplayValues();
  // La capçalera pot no ser a la primera fila: es busca la fila que té «Nom» i «1r Cognom»
  const fc = vals.findIndex((r) => r.map(norm_).indexOf('nom') >= 0 && r.map(norm_).indexOf('1r cognom') >= 0);
  if (fc < 0) throw new Error('No trobo la fila de capçaleres (cal «Nom» i «1r Cognom»).');
  const cap = vals[fc].map(norm_);
  const mapa = cap.map((k) => IMPORTACIO_PROFESSORAT[k] || (SITUACIONS[k] ? 'situacio:' + SITUACIONS[k] : ''));
  Logger.log('Columnes reconegudes: ' + cap.filter((k, i) => mapa[i]).join(', '));
  Logger.log('Columnes que no s\'importen: ' + cap.filter((k, i) => k && !mapa[i]).join(', '));
  const M = MODULS.professorat;
  const camps = campsDe_('professorat', true);
  const sh = fullModul_(M, camps);
  const capP = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_);
  const existents = llegeixFull_(sh);
  const correus = existents.map((p) => norm_(p.email));
  let seguent = 1 + existents.reduce((m, p) => Math.max(m, Number(String(p[M.id]).replace(/\D/g, '')) || 0), 0);
  const ara = ara_(), noves = [];
  let saltades = 0;
  vals.slice(fc + 1).forEach((r) => {
    if (!r.join('').trim()) return;
    const o = { estat: 'actiu' };
    mapa.forEach((k, i) => {
      if (!k) return;
      if (k.indexOf('situacio:') === 0) { if (marcat_(r[i])) o.situacio = k.slice(9); return; }
      const c = camps.filter((x) => x.clau === k)[0]; o[k] = c ? net_(r[i], c) : String(r[i]).trim();
    });
    if (!o.nom && !o.cognom1) return;
    if (o.email && correus.indexOf(norm_(o.email)) >= 0) { saltades++; return; }
    o[M.id] = codi_(M, seguent++);
    o.data = ara; o.desat_per = 'importació';
    correus.push(norm_(o.email));
    noves.push(capP.map((k) => (o[k] !== undefined ? o[k] : '')));
  });
  if (noves.length) sh.getRange(sh.getLastRow() + 1, 1, noves.length, capP.length).setValues(noves);
  historial_('importació', 'importacio', M.full, '', noves.length + ' files');
  Logger.log('Importades: ' + noves.length + ' persones. Saltades (correu repetit): ' + saltades + '.');
}

// PAS 141 · El camp «Orientació mates» passa a dir-se «Mates 4t» (si encara té el nom d'abans) i els tres camps de 4t (Mates,
// Català i Castellà 4t) són llistes A | B | DIV actives. Les dades no es toquen.
function canviaCampsAlumnatPAS141_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.camps); if (!sh) return;
  const v = sh.getDataRange().getValues(), cap = v[0].map(norm_), iM = cap.indexOf('modul'), iC = cap.indexOf('clau'), iN = cap.indexOf('nom'), iV = cap.indexOf('valors'), iA = cap.indexOf('actiu');
  const NOMS = { mates_orientacio: ['Mates 4t', ['orientació mates', 'orientacio mates']], catala_4t: ['Català 4t', []], castella_4t: ['Castellà 4t', []] };
  for (let i = 1; i < v.length; i++) { const k = String(v[i][iC]); if (String(v[i][iM]) !== 'alumnat' || !NOMS[k]) continue;
    if (iN >= 0 && NOMS[k][1].indexOf(norm_(v[i][iN])) >= 0) sh.getRange(i + 1, iN + 1).setValue(NOMS[k][0]);
    if (iV >= 0 && String(v[i][iV]).replace(/\s/g, '') !== 'A|B|DIV') sh.getRange(i + 1, iV + 1).setValue('A|B|DIV');
    if (iA >= 0 && norm_(v[i][iA]) === 'no') sh.getRange(i + 1, iA + 1).setValue('si'); }
}
// PAS 141 · ALUMNAT ESO › Importa 4t ESO: Mates 4t («orientació Mates»), Català 4t i Castellà 4t (A, B o DIV) del full de
// registre de 4t (pestanya «Dades», capçalera a la fila de «Cognoms i nom»). Només l'alumnat de 4t ESO del mòdul; la resta de
// nivells no es toca. Es busca per nom i cognoms (sense accents ni ordre). prova = només l'informe (què canviaria i les incoherències).
function alumnatImporta4t_(ctx, req) {
  if (!pot_(ctx, 'alumnat', 'admin')) return { ok: false, error: 'sense_permis' };
  const id = (String(req.url || '').match(/[-\w]{25,}/) || [''])[0]; if (!id) return { ok: false, error: 'peticio_invalida' };
  let vals;
  try { const o = SpreadsheetApp.openById(id), pe = o.getSheetByName('Dades') || o.getSheets()[0]; vals = pe.getDataRange().getDisplayValues(); } catch (e) { return { ok: false, error: 'full_inaccessible' }; }
  const fc = vals.findIndex((r) => r.some((k) => ['cognoms i nom', 'cognoms nom'].indexOf(normCap_(k)) >= 0));
  if (fc < 0) return { ok: false, error: 'importa_sense_capcalera' };
  const cap = vals[fc].map(normCap_), col = (ll) => cap.findIndex((k) => ll.indexOf(k) >= 0);
  const iNom = col(['cognoms i nom', 'cognoms nom']), iGrup = cap.indexOf(cap.filter((x) => /^grup classe \d{2} \d{2}$/.test(x)).sort().slice(-1)[0] || '#');   // el grup del curs més alt (26-27)
  const CAMPS = [['mates_orientacio', 'Mates 4t', col(['orientacio mates', 'mates 4t'])], ['catala_4t', 'Català 4t', col(['catala 4t'])], ['castella_4t', 'Castellà 4t', col(['castella 4t'])]];
  const falten = CAMPS.filter((c) => c[2] < 0).map((c) => c[1]); if (falten.length) return { ok: false, error: 'importa_sense_columnes', detalls: falten };
  const M = MODULS.alumnat, camps = campsDe_('alumnat', true), sh = fullModul_(M, camps), dades = sh.getDataRange().getValues(), capA = dades[0].map(norm_);
  const ia = (k) => capA.indexOf(k), clau = (s) => clauNom_(String(s).replace(/,/g, ' '));
  const perNom = {}; dades.slice(1).forEach((r, i) => { const k = clauNom_([r[ia('nom')], r[ia('cognom1')], r[ia('cognom2')]].join(' ')); if (k) (perNom[k] = perNom[k] || []).push(i + 1); });
  const valor = (x) => { const t = String(x || '').trim().toUpperCase(); return t === '' ? '' : t === 'A' || t === 'B' ? t : /^DIV\.?$/.test(t) || t === 'DIVERSITAT' ? 'DIV' : null; };
  const inf = { files: 0, actualitzats: 0, canvis: {}, sense_canvis: 0, no_trobats: [], repetits: [], altre_nivell: [], grup_diferent: [], valors_no_valids: [], buits: [], minuscules: 0, sense_full: [] };
  CAMPS.forEach((c) => { inf.canvis[c[1]] = 0; });
  const vistos = {}, escriu = [];
  vals.slice(fc + 1).forEach((r) => {
    const nom = String(r[iNom] || '').trim(); if (!nom || !/[a-zà-ÿ]/i.test(nom) || (nom.indexOf(',') < 0 && /^[A-ZÀ-ÚÇ]{4,}(\s|$)/.test(nom))) return;
    inf.files++;
    const L = perNom[clau(nom)] || [];
    if (!L.length) return inf.no_trobats.push(nom);
    if (L.length > 1) return inf.repetits.push(nom);
    const fi = L[0], fila = dades[fi]; vistos[fi] = 1;
    const niv = String(fila[ia('nivell')] || '') || nivellDeGrup_(fila[ia('grup_actual')]) || '';
    if (niv !== '4t ESO') return inf.altre_nivell.push(nom + ' (' + (niv || 'sense nivell') + ')');
    const gF = iGrup >= 0 ? String(r[iGrup] || '').trim() : '', gM = String(fila[ia('grup_actual')] || '').trim();
    if (gF && gM && norm_(gF) !== norm_(gM)) inf.grup_diferent.push(nom + ': ' + gF + ' al full · ' + gM + ' al mòdul');
    let canvi = false;
    CAMPS.forEach((c) => { const brut = r[c[2]], v = valor(brut);
      if (v === null) { inf.valors_no_valids.push(nom + ' · ' + c[1] + ': «' + brut + '»'); return; }
      if (v === '') { inf.buits.push(nom + ' · ' + c[1]); return; }
      if (String(brut).trim() !== v && /^[ab]$/.test(String(brut).trim())) inf.minuscules++;
      const j = ia(c[0]); if (j < 0) return;
      if (String(fila[j] || '') !== v) { escriu.push([fi + 1, j + 1, v]); inf.canvis[c[1]]++; canvi = true; } });
    if (canvi) inf.actualitzats++; else inf.sense_canvis++;
  });
  dades.slice(1).forEach((f, i) => { const niv = String(f[ia('nivell')] || '') || nivellDeGrup_(f[ia('grup_actual')]); if (niv === '4t ESO' && !vistos[i + 1] && norm_(f[ia('estat')]) !== 'baixa') inf.sense_full.push([f[ia('cognom1')], f[ia('cognom2')]].filter(Boolean).join(' ') + ', ' + f[ia('nom')] + (f[ia('grup_actual')] ? ' (' + f[ia('grup_actual')] + ')' : '')); });
  if (!req.prova && escriu.length) {
    const ara = ara_(), iD = ia('data'), iP = ia('desat_per'), files = {};
    escriu.forEach((w) => { sh.getRange(w[0], w[1]).setValue(w[2]); files[w[0]] = 1; });
    Object.keys(files).forEach((f) => { if (iD >= 0) sh.getRange(Number(f), iD + 1).setValue(ara); if (iP >= 0) sh.getRange(Number(f), iP + 1).setValue(ctx.email); });
    historial_(ctx.email, 'alumnat_importa_4t', M.full, '', inf.actualitzats + ' alumnes · ' + escriu.length + ' camps');
    marcaVersio_('alumnat', ctx.email);
  }
  inf.escrits = req.prova ? 0 : escriu.length; inf.prova = !!req.prova;
  return { ok: true, informe: inf };
}
// Execució manual: importa l'alumnat dels fulls de registre de config › font_alumnat (un URL per nivell).
// - Pestanya config › font_alumnat_pestanya (per defecte «Dades»); la capçalera és la fila que té «Cognoms i nom».
// - «Cognoms i nom» («Cognom1 Cognom2, Nom») se separa amb la pestanya «Noms» del mateix full si hi és
//   (nom | 1r cognom | 2n cognom), i si no, per la coma i els espais (partícules com de, del, de la… van amb el cognom).
// - Observacions → estat; si és buit: 1r → repeteix 1r (columna Repetidor) o alumne extern;
//   2n → repeteix 2n (Repetidor), promociona (grup 25-26 de 1r) o alumne extern.
// - Al full de 1r, la columna «Optativa» és l'optativa de 1r.
// - No duplica: si ja hi ha un alumne amb el mateix nom i cognoms, se salta. Tot el que no s'entén queda al registre.
// PAS 24-29 · importa els fulls de registre de config › font_alumnat (1r a 4t d'ESO i 1r i 2n de batxillerat).
// Cada alumne va al mòdul del seu nivell (ESO → pestanya alumnes; batxillerat → alumnes_bat). Si es torna a executar,
// salta els alumnes que ja hi són (mateix nom i cognoms dins del mòdul). Valors que no són a les llistes: es conserven
// i surten a «Cal revisar». Observacions que no són un estat: es desen a «Observacions».
function importaAlumnat() {
  const cfg = llegeixConfig_();
  const fonts = String(cfg.font_alumnat || '').split(/[\s,;]+/).map((s) => (s.match(/[-\w]{25,}/) || [''])[0]).filter(Boolean);
  if (!fonts.length) throw new Error('Cal posar els URL dels fulls de registre a config › font_alumnat.');
  const ALIES = {}; Object.keys(IMPORTACIO_ALUMNAT).forEach((k) => { ALIES[normCap_(k)] = IMPORTACIO_ALUMNAT[k]; });
  const IGNORA = IMPORTACIO_IGNORA.map(normCap_);
  const ESTATS = {}; Object.keys(ESTAT_ALIES).forEach((k) => { ESTATS[normCap_(k)] = ESTAT_ALIES[k]; });
  const materies = (llista) => { const o = {}; llista.forEach((m) => m[2].forEach((a) => { o[normCap_(a)] = m[0]; })); return o; };
  const MAT = { '1r BAT': materies(MATERIES_1BAT), '2n BAT': materies(MATERIES_2BAT) };
  const clauNom = (o) => normNom_([o.cognom1, o.cognom2, o.nom].join(' '));
  const mods = {};
  const prepara = (modul) => {
    if (mods[modul]) return mods[modul];
    const M = MODULS[modul], camps = campsDe_(modul, true), perClau = {};
    camps.forEach((c) => { perClau[c.clau] = c; });
    const sh = fullModul_(M, camps);
    const capA = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_);
    return (mods[modul] = { M: M, camps: camps, perClau: perClau, sh: sh, capA: capA, vistos: llegeixFull_(sh).map(clauNom), noves: [], saltades: 0 });
  };
  let seguent = 1 + maxAlumne_();
  const ara = ara_(), avisos = [];
  fonts.forEach((id) => {
    const origen = SpreadsheetApp.openById(id);
    const pest = origen.getSheetByName(cfg.font_alumnat_pestanya || 'Dades') || origen.getSheets()[0];
    const vals = pest.getDataRange().getDisplayValues();
    // La capçalera és la fila amb «Cognoms i nom» (o «Cognoms, Nom»): pot ser la primera o la segona
    const fc = vals.findIndex((r) => r.some((k) => ['cognoms i nom', 'cognoms nom'].indexOf(normCap_(k)) >= 0));
    if (fc < 0) { Logger.log(origen.getName() + ': no trobo la fila «Cognoms i nom»; se salta.'); return; }
    const cap = vals[fc].map(normCap_);
    const iNom = cap.findIndex((k) => k === 'cognoms i nom' || k === 'cognoms nom');
    const nivellFull = ((/(1r|2n|3r|4t)\s*(ESO|BAT)/i.exec(origen.getName()) || [])[0] || '').replace(/\s+/, ' ').replace(/bat$/i, 'BAT').replace(/eso$/i, 'ESO');
    // Noms separats (pestanya «Noms»: A nom, B 1r cognom, C 2n cognom, H «Cognoms, nom»)
    const noms = {};
    const pn = origen.getSheetByName('Noms');
    if (pn) pn.getDataRange().getDisplayValues().forEach((r) => {
      if (r[0] && r[1]) noms[normNom_(r[7] || (r[1] + ' ' + r[2] + ', ' + r[0]))] = { nom: String(r[0]).trim(), cognom1: String(r[1]).trim(), cognom2: String(r[2] || '').trim() };
    });
    const ci = (k) => cap.indexOf(normCap_(k));
    const esPrimer = cap.indexOf('optativa 2n') < 0 && cap.indexOf('optativa 1r') < 0 && cap.indexOf('optativa 3r') < 0;
    // «Grup-Classe aa-bb»: la de l'any més alt és el grup actual; l'altra, l'anterior
    const anysGrup = cap.map((k) => { const m = /^grup classe (\d{2}) (\d{2})$/.exec(k); return m ? Number(m[1]) : -1; });
    const maxAny = Math.max.apply(null, anysGrup);
    const esBat = /BAT/.test(nivellFull) || vals.slice(fc + 1, fc + 30).some((r) => anysGrup.some((a, i) => a === maxAny && /bat/i.test(r[i])));
    const mapa = cap.map((k, i) => {
      if (anysGrup[i] >= 0) return anysGrup[i] === maxAny ? 'grup_actual' : 'grup_anterior';
      if (esBat && MAT[nivellFull] && MAT[nivellFull][k]) return MAT[nivellFull][k];
      if (esBat && MAT[nivellFull] && /^fisica g[12]/.test(k) && MAT[nivellFull][k.slice(0, 9)]) return MAT[nivellFull][k.slice(0, 9)];
      return ALIES[k] || (k === 'optativa' && esPrimer ? 'optativa_1r' : '');
    });
    Logger.log(origen.getName() + ' (' + (esBat ? 'batxillerat' : 'ESO') + (nivellFull ? ', ' + nivellFull : '') + ') · columnes reconegudes: ' +
      vals[fc].filter((k, i) => mapa[i]).join(', ') + ' · no s\'importen: ' + vals[fc].filter((k, i) => k && !mapa[i] && IGNORA.indexOf(cap[i]) < 0).join(', '));
    const comptes = {};
    let separats = 0;
    vals.slice(fc + 1).forEach((r) => {
      const complet = String(r[iNom] || '').trim();
      if (!complet || !/[a-zà-ÿ]/i.test(complet)) return;   // files buides i de totals
      // Files de títol dins del full (p. ex. «REPETIDORS DE 1r»): sense coma i començant per una paraula en majúscules
      if (complet.indexOf(',') < 0 && /^[A-ZÀ-ÚÇ]{4,}(\s|$)/.test(complet)) { avisos.push('Fila saltada (no sembla un alumne): «' + complet + '»'); return; }
      const brut = {};
      mapa.forEach((k, i) => { if (k) brut[k] = r[i]; });
      // Nivell i mòdul: el del grup actual; si no n'hi ha, el del nom del full
      const nivell = nivellDeGrup_(brut.grup_actual) || nivellFull;
      const modul = /BAT/.test(nivell) || (!nivell && esBat) ? 'batxillerat' : 'alumnat';
      const X = prepara(modul), E = ETAPES[modul];
      const trobat = noms[normNom_(complet)];
      if (!trobat) separats++;
      const o = Object.assign({}, trobat || separaNom_(complet));
      Object.keys(brut).forEach((k) => {
        const c = X.perClau[k]; if (!c) return;
        let x = brut[k];
        if (k.indexOf('aut_') === 0 && ['false', 'fals'].indexOf(norm_(x)) >= 0) x = 'no';   // casella desmarcada
        o[k] = net_(x, c);
      });
      // Imatge: «NO aut. imatge» marcat → no; si no, «Drets imatge»; si la casella «NO» és desmarcada → sí
      if (X.perClau.aut_imatge && (brut._no_imatge !== undefined || brut._drets_imatge !== undefined)) {
        if (marcat_(brut._no_imatge)) o.aut_imatge = 'no';
        else if (String(brut._drets_imatge || '').trim() && ['false', 'fals'].indexOf(norm_(brut._drets_imatge)) < 0) o.aut_imatge = net_(brut._drets_imatge, X.perClau.aut_imatge);
        else if (['false', 'fals'].indexOf(norm_(brut._no_imatge)) >= 0) o.aut_imatge = 'sí';
      }
      o.nivell = E.nivells.indexOf(nivell) >= 0 ? nivell : (nivellDeGrup_(o.grup_actual) || '');
      const n = nivellIdx_(modul, o);
      // Observacions → estat (o grup UEC); el que no és un estat del nivell es desa a «Observacions»
      const obsOri = ci('observacions') >= 0 ? String(r[ci('observacions')] || '').trim() : '';
      const obs = normCap_(obsOri), rep = ci('repetidor') >= 0 && marcat_(r[ci('repetidor')]);
      let estat = '';
      if (obs === 'uec' && modul === 'alumnat' && n >= 3) { o.grup_actual = o.nivell + ' UEC'; }
      else if (obs) {
        const e = ESTATS[obs] || ((modul === 'alumnat' ? ESTATS_ALUMNAT : ESTATS_BAT).filter((x) => normCap_(x) === obs)[0] || '');
        if (e && (!/^repeteix /.test(e) || e === E.repeteix(o.nivell))) estat = e;
        if (!estat || obs.indexOf('soltes') >= 0) o.observacions = obsOri;   // p. ex. «Repetidor 2n» a 3r (història), «Tecnològic», «Soltes»
      }
      if (!estat) {
        const nivAnt = nivellDeGrup_(o.grup_anterior), iAnt = TOTS_NIVELLS.indexOf(nivAnt), iAra = TOTS_NIVELLS.indexOf(o.nivell);
        if (E.primerSensePromocio && n === 1) estat = rep ? E.repeteix(o.nivell) : 'alumne extern';
        else if (rep || (iAnt >= 0 && iAnt === iAra)) estat = E.repeteix(o.nivell);
        else if (iAnt >= 0 && iAnt === iAra - 1) estat = 'promociona';
        else estat = 'alumne extern';
      }
      o.estat = estat;
      // A 1r d'ESO només hi ha grup anterior si repeteix; els camps que no són del nivell es buiden
      if (E.primerSensePromocio && n === 1 && estat !== E.repeteix(o.nivell)) o.grup_anterior = '';
      Object.keys(o).forEach((k) => { if (!aplica_(modul, k, n)) o[k] = ''; });
      // Valors que no són a les llistes: es conserven, però s'avisa
      X.camps.forEach((c) => { if (!o[c.clau]) return; const err = valida_([c], o); if (err) avisos.push(complet + ': ' + c.nom + ' «' + o[c.clau] + '» (' + err.error + ')'); });
      if (X.vistos.indexOf(clauNom(o)) >= 0) { X.saltades++; return; }
      X.vistos.push(clauNom(o));
      o[X.M.id] = codi_(X.M, seguent++); o.data = ara; o.desat_per = 'importació';
      X.noves.push(X.capA.map((k) => (o[k] !== undefined ? o[k] : '')));
      comptes[o.nivell || '?'] = (comptes[o.nivell || '?'] || 0) + 1;
    });
    Logger.log(origen.getName() + ': ' + (Object.keys(comptes).map((k) => comptes[k] + ' de ' + k).join(', ') || 'cap alumne nou') +
      (separats ? ' (' + separats + ' noms separats automàticament: reviseu els cognoms compostos)' : '') + '.');
  });
  Object.keys(mods).forEach((modul) => {
    const X = mods[modul];
    if (X.noves.length) X.sh.getRange(X.sh.getLastRow() + 1, 1, X.noves.length, X.capA.length).setValues(X.noves);
    historial_('importació', 'importacio', X.M.full, '', X.noves.length + ' files');
    marcaVersio_(modul, 'importació');
    Logger.log((modul === 'batxillerat' ? 'Batxillerat' : 'ESO') + ': importats ' + X.noves.length + ' alumnes. Saltats (ja hi eren): ' + X.saltades + '.');
  });
  if (avisos.length) Logger.log('Cal revisar (' + avisos.length + '):\n' + avisos.slice(0, 300).join('\n'));
}
const normNom_ = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s*,\s*/g, ', ').replace(/\s+/g, ' ').trim();
// «Cognom1 Cognom2, Nom» → { nom, cognom1, cognom2 }. Partícules (de, del, de la, de los, van, el…) van amb el cognom següent.
function separaNom_(s) {
  const p = String(s).split(',');
  const nom = (p.slice(1).join(',') || '').trim();
  const mots = p[0].trim().split(/\s+/).filter(Boolean);
  const particules = ['de', 'del', 'la', 'las', 'los', 'el', 'van', 'von', 'da', 'di', 'dos', 'das'];
  const cognoms = [];
  let actual = [];
  mots.forEach((m) => { actual.push(m); if (particules.indexOf(m.toLowerCase()) < 0) { cognoms.push(actual.join(' ')); actual = []; } });
  if (actual.length) cognoms.push(actual.join(' '));
  return { nom: nom, cognom1: cognoms[0] || '', cognom2: cognoms.slice(1).join(' ') };
}

function normalitzaJornada_(sh, cap) {
  const j = cap.indexOf('jornada');
  if (j < 0 || sh.getLastRow() < 2) return;
  const rg = sh.getRange(2, j + 1, sh.getLastRow() - 1, 1), vals = rg.getDisplayValues();
  let canvis = 0; const estranys = {};
  const nous = vals.map((r) => { const v = String(r[0]).trim(), n = JORNADA_ALIES[v.toLowerCase()];
    if (n && n !== v) { canvis++; return [n]; }
    if (v && !n) estranys[v] = 1;
    return [v]; });
  if (canvis) { rg.setValues(nous); historial_('configura', 'actualitzacio', FULL.prof, '', 'jornada: ' + canvis + ' valors adaptats'); }
  if (Object.keys(estranys).length) Logger.log('Jornada amb valors que no són a la llista (cal revisar-los a mà): ' + Object.keys(estranys).join(', '));
}
const marcat_ = (x) => ['x', 'si', 'sí', 'true', '1', 'verdadero', 'cert'].indexOf(norm_(x)) >= 0;

// ---------------------------------------------------------------------------------------------
// PAS 22-23 · s'executa sol amb «configura» (i es pot repetir sense perill):
//  1. Camps: treu Definitiu, Comissió de serveis, Provisional i Interí i hi posa «Situació laboral» (un sol camp);
//     afegeix «Estat» (obligatori) si no hi és; treu els tres calculats de nom; Jornada passa a llista
//     (Sencera | 1/2 | ⅔), NIF a tipus nif i Correu XTEC amb el domini @xtec.cat.
//  2. professorat: omple «situacio» a partir de les quatre columnes antigues i «estat» a partir de l'antiga «actiu»
//     (no → baixa; si → actiu); després treu les columnes antigues i les dels camps calculats. Les altres es conserven.
function actualitzaProfessorat_() {
  const ss = SpreadsheetApp.getActive();
  // 1) camps
  const shC = ss.getSheetByName(FULL.camps);
  const valsC = shC.getDataRange().getValues(), capC = valsC[0].map(norm_);
  const iC = (k) => capC.indexOf(k);
  const propis = valsC.slice(1).filter((r) => String(r[iC('modul')]) === 'professorat');
  const altres = valsC.slice(1).filter((r) => String(r[iC('modul')]) !== 'professorat' && r.join('') !== '');
  const def = (clau) => { const c = CAMPS_PROFESSORAT.filter((x) => x[0] === clau)[0]; const r = capC.map(() => '');
    [['modul', 'professorat'], ['clau', c[0]], ['nom', c[1]], ['tipus', c[2]], ['valors', c[3]], ['obligatori', c[4]], ['unic', c[5]],
      ['visible_des_de', c[6]], ['origen', c[7]], ['actiu', 'si']].forEach((kv) => { if (iC(kv[0]) >= 0) r[iC(kv[0])] = kv[1]; });
    return r; };
  const clausC = propis.map((r) => String(r[iC('clau')]));
  let canviCamps = false;
  const nous = [];
  propis.sort((a, b) => (Number(a[iC('ordre')]) || 0) - (Number(b[iC('ordre')]) || 0)).forEach((r) => {
    const k = String(r[iC('clau')]);
    if (CALCULATS_RETIRATS.indexOf(k) >= 0) {
      canviCamps = true;
      if (k === 'nom_cognoms' && clausC.indexOf('estat') < 0) nous.push(def('estat'));
      return;
    }
    const posa = (col, val) => { if (iC(col) >= 0 && String(r[iC(col)]) !== val) { r[iC(col)] = val; canviCamps = true; } };
    if (k === 'jornada' && norm_(r[iC('tipus')]) === 'text') { posa('tipus', 'llista'); posa('valors', 'Sencera|1/2|⅔'); }
    if (k === 'nif' && norm_(r[iC('tipus')]) === 'text') posa('tipus', 'nif');
    if (k === 'email_xtec' && !String(r[iC('valors')]).trim()) posa('valors', '@xtec.cat');
    if (CLAUS_SITUACIO_ANTIGUES.indexOf(k) >= 0) {
      if (clausC.indexOf('situacio') < 0 && !nous.some((x) => String(x[iC('clau')]) === 'situacio')) nous.push(def('situacio'));
      canviCamps = true; return;
    }
    nous.push(r);
  });
  if (propis.length && !nous.some((x) => String(x[iC('clau')]) === 'estat')) { nous.splice(Math.min(3, nous.length), 0, def('estat')); canviCamps = true; }
  if (canviCamps) {
    nous.forEach((r, i) => { r[iC('ordre')] = i + 1; });
    const totes = altres.concat(nous);
    if (valsC.length > 1) shC.getRange(2, 1, valsC.length - 1, capC.length).clearContent();
    if (totes.length) shC.getRange(2, 1, totes.length, capC.length).setValues(totes);
  }
  // 2) professorat
  const shP = ss.getSheetByName(FULL.prof);
  if (!shP || shP.getLastColumn() < 1) return;
  const vals = shP.getDataRange().getDisplayValues(), cap = vals[0].map(norm_);
  const camps = campsDe_('professorat', true);
  const calcs = camps.filter((c) => c.tipus === 'calculat').map((c) => c.clau).concat(CALCULATS_RETIRATS);
  const treure = CLAUS_SITUACIO_ANTIGUES.concat(calcs, ['actiu']).filter((k) => cap.indexOf(k) >= 0);
  const falten = ['estat', 'situacio'].filter((k) => cap.indexOf(k) < 0 && camps.some((c) => c.clau === k));
  if (!treure.length && !falten.length) { normalitzaJornada_(shP, cap); return; }
  const desats = desats_(camps);
  const extres = cap.filter((k) => k && treure.indexOf(k) < 0 && desats.indexOf(k) < 0 && ['id_professor', 'data', 'desat_per'].indexOf(k) < 0);
  const nouCap = ['id_professor'].concat(desats, extres, ['data', 'desat_per']);
  const files = vals.slice(1).filter((r) => r.join('') !== '').map((r) => {
    const o = {}; cap.forEach((k, j) => { if (k) o[k] = r[j]; });
    if (!o.situacio) {
      const n = { definitiu: 'Definitiu', comissio_serveis: 'Comissió de serveis', provisional: 'Provisional', interi: 'Interí' };
      CLAUS_SITUACIO_ANTIGUES.forEach((k) => { if (!o.situacio && marcat_(o[k])) o.situacio = n[k]; });
    }
    if (!o.estat) o.estat = norm_(o.actiu) === 'no' ? 'baixa' : 'actiu';
    return nouCap.map((k) => (o[k] == null ? '' : o[k]));
  });
  shP.clearContents();
  shP.getRange(1, 1, shP.getMaxRows(), shP.getMaxColumns()).setNumberFormat('@');
  shP.getRange(1, 1, 1, nouCap.length).setValues([nouCap]).setFontWeight('bold');
  if (files.length) shP.getRange(2, 1, files.length, nouCap.length).setValues(files);
  if (shP.getMaxColumns() > nouCap.length) shP.deleteColumns(nouCap.length + 1, shP.getMaxColumns() - nouCap.length);
  normalitzaJornada_(shP, nouCap);
  historial_('configura', 'actualitzacio', FULL.prof, '', 'treu ' + treure.join(', ') + (falten.length ? ' · afegeix ' + falten.join(', ') : ''));
  Logger.log('professorat actualitzat: treu ' + treure.join(', ') + '; columnes: ' + nouCap.join(', '));
}

// ------------------------------------------------------------------ PAS 38 · CONSELL ORIENTADOR 4t ESO
// Una fila per alumne de 4t d'ESO i curs (pestanya «consell_orientador» d'ijm_alumnat_db). La llista del curs actual es
// completa sola amb l'alumnat de 4t (sense baixes). L'orientació inicial només es guarda durant el curs; la final, sempre.
// Ho omple el tutor/a (equip amb el grup) o la coordinació de nivell (equip sense grups); el PDF es fa per grup.
function sincronitzaConsell_(cfg) {
  const M = MODULS.consell_orientador, curs = String(cfg.curs || '').trim();
  if (!curs) return;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = fullModul_(M, campsDe_('consell_orientador', true));
    const vals = sh.getLastRow() > 0 ? sh.getDataRange().getDisplayValues() : [[]];
    const cap = vals[0].map(norm_), c = (k) => cap.indexOf(k);
    const files = vals.slice(1);
    const alumnes = alumnesTots_().filter((a) => a.nivell === '4t ESO');
    const perAlumne = {};
    files.forEach((r, i) => { if (String(r[c('curs')]) === curs) perAlumne[String(r[c('id_alumne')])] = i + 2; });
    let n = 1 + files.reduce((m, r) => Math.max(m, Number(String(r[c(M.id)]).replace(/\D/g, '')) || 0), 0);
    const ara = ara_(), noves = [];
    alumnes.forEach((a) => {
      const fila = perAlumne[a.id];
      if (!fila) {
        const o = { alumne: a.nom, grup: a.grup, curs: curs, id_alumne: a.id, data: ara, desat_per: 'sincronització' };
        o[M.id] = codi_(M, n++);
        noves.push(cap.map((k) => (o[k] !== undefined ? o[k] : '')));
        return;
      }
      // Canvi de grup o de nom a l'alumnat: es corregeix aquí (sense tocar la data de la fila)
      const r = files[fila - 2];
      if (a.grup && r[c('grup')] !== a.grup) sh.getRange(fila, c('grup') + 1).setValues([[a.grup]]);
      if (a.nom && r[c('alumne')] !== a.nom) sh.getRange(fila, c('alumne') + 1).setValues([[a.nom]]);
    });
    if (noves.length) sh.getRange(sh.getLastRow() + 1, 1, noves.length, cap.length).setValues(noves);
    // L'orientació inicial dels cursos anteriors no es guarda
    files.forEach((r, i) => {
      if (String(r[c('curs')]) !== curs && (r[c('orientacio_inicial')] || r[c('pdf_inicial')])) {
        if (c('orientacio_inicial') >= 0) sh.getRange(i + 2, c('orientacio_inicial') + 1).setValues([['']]);
        if (c('pdf_inicial') >= 0) sh.getRange(i + 2, c('pdf_inicial') + 1).setValues([['']]);
      }
    });
    if (noves.length) marcaVersio_('consell_orientador', 'sincronització');
  } finally { lock.releaseLock(); }
}
// Opció de llista equivalent (sense accents, majúscules, espais dobles ni «les»): per a la importació
function opcioLlista_(v, opcions) {
  const k = (x) => normNom_(String(x || '')).replace(/\bles\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  const t = k(v);
  return opcions.filter((o) => k(o) === t)[0] || String(v || '').trim();
}
const cursAnterior_ = (c) => { const m = /^(\d{4})-(\d{4})$/.exec(String(c || '')); return m ? (Number(m[1]) - 1) + '-' + (Number(m[2]) - 1) : ''; };
// PDF per lliurar a l'alumnat d'un grup (una pàgina per alumne): orientació inicial o final
function consellPdf_(ctx, req) {
  const modul = 'consell_orientador';
  if (!pot_(ctx, modul, 'edicio')) return { ok: false, error: 'sense_permis' };
  const fase = req.fase === 'final' ? 'final' : 'inicial', grup = String(req.grup || '').trim();
  if (!grup) return { ok: false, error: 'peticio_invalida' };
  if (!dinsAbast_(ctx.abast ? ctx.abast(modul) : null, grup)) return { ok: false, error: 'fora_abast' };
  const data = /^\d{4}-\d{2}-\d{2}$/.test(String(req.data || '')) ? String(req.data) : ara_().slice(0, 10);
  const M = MODULS[modul], curs = String(ctx.cfg.curs || '');
  const sh = fullModul_(M, campsDe_(modul, true));
  const files = llegeixFull_(sh).filter((r) => r.curs === curs && r.grup === grup)
    .sort((a, b) => normNom_(a.alumne).localeCompare(normNom_(b.alumne), 'ca'));
  const complet = (r) => (fase === 'inicial' ? !!r.orientacio_inicial : !!(r.resultat_final && r.orientacio_final));
  const falten = files.filter((r) => !complet(r)).map((r) => r.alumne);
  if (!files.length) return { ok: false, error: 'sense_alumnes' };
  if (falten.length && !req.igualment) return { ok: false, error: 'falten_dades', falten: falten };
  const fets = files.filter(complet);
  if (!fets.length) return { ok: false, error: 'falten_dades', falten: falten };
  let carpeta;
  const idC = (String(ctx.cfg.carpeta_consell || '').match(/[-\w]{25,}/) || [''])[0];
  try {
    if (idC) carpeta = DriveApp.getFolderById(idC);
    else { const it = DriveApp.getFoldersByName('GESTIO · Consell orientador'); carpeta = it.hasNext() ? it.next() : DriveApp.createFolder('GESTIO · Consell orientador'); }
    // PAS 39: dins de la carpeta, una subcarpeta per a cada document (Inicial i Final)
    carpeta = subcarpeta_(carpeta, fase === 'inicial' ? 'Inicial' : 'Final');
  } catch (e) { return { ok: false, error: 'carpeta_sense_acces' }; }
  const nom = ('Consell orientador ' + fase + ' · ' + grup + ' · ' + curs).replace(/[\/\\:*?"<>|]/g, '-') + '.pdf';
  let url;
  try {
    url = carpeta.createFile(Utilities.newBlob(htmlConsell_(fets, fase, curs, data, ctx.cfg), 'text/html', 'consell.html').getAs('application/pdf').setName(nom)).getUrl();
  } catch (e) { return { ok: false, error: 'pdf_error', detall: String(e && e.message || e).slice(0, 200) }; }
  // El PDF anterior del mateix grup i fase va a la paperera
  try { const it = carpeta.getFilesByName(nom); while (it.hasNext()) { const f = it.next(); if (f.getUrl() !== url) f.setTrashed(true); } } catch (e) { /* res */ }
  const camp = fase === 'inicial' ? 'pdf_inicial' : 'pdf_final';
  const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_), ci = cap.indexOf(M.id), cj = cap.indexOf(camp);
  const ids = {}; fets.forEach((r) => { ids[String(r[M.id])] = 1; });
  for (let i = 1; i < vals.length; i++) if (ids[String(vals[i][ci])]) sh.getRange(i + 1, cj + 1).setValues([[url]]);
  historial_(ctx.email, 'pdf_consell_' + fase, M.full, grup, fets.length + ' alumnes');
  marcaVersio_(modul, ctx.email);
  return { ok: true, pdf: url, alumnes: fets.length, ids: Object.keys(ids), camp: camp, falten: falten };
}
function subcarpeta_(pare, nom) { const it = pare.getFoldersByName(nom); return it.hasNext() ? it.next() : pare.createFolder(nom); }
// PAS 39 · Configuració del consell orientador (administració del mòdul): carpeta de Drive dels PDF (s'hi creen Inicial i Final)
function consellConfig_(ctx, req) {
  if (!pot_(ctx, 'consell_orientador', 'admin')) return { ok: false, error: 'sense_permis' };
  const url = String(req.carpeta || '').trim(), id = (url.match(/[-\w]{25,}/) || [''])[0];
  if (url && !id) return { ok: false, error: 'carpeta_invalida' };
  if (id) { try { const f = DriveApp.getFolderById(id); f.getName(); subcarpeta_(f, 'Inicial'); subcarpeta_(f, 'Final'); } catch (e) { return { ok: false, error: 'carpeta_sense_acces' }; } }
  posaConfig_('carpeta_consell', url);
  historial_(ctx.email, 'config', FULL.conf, 'carpeta_consell', url || '(per defecte)');
  return { ok: true, carpeta: url };
}
function htmlConsell_(files, fase, curs, data, cfg) {
  const logo = logoPdf_(cfg);
  const mesos = ['gener', 'febrer', 'març', 'abril', 'maig', 'juny', 'juliol', 'agost', 'setembre', 'octubre', 'novembre', 'desembre'];
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data);
  const mes = mesos[Number(m[2]) - 1], dataTxt = Number(m[3]) + (/^[aeiouàèéíòóú]/.test(mes) ? ' d\'' : ' de ') + mes + ' de ' + m[1];
  const poblacio = escH_(cfg.consell_poblacio || 'Cornellà');
  const nomNatural = (a) => { const p = String(a || '').split(','); return p.length > 1 ? (p.slice(1).join(',').trim() + ' ' + p[0].trim()) : String(a || ''); };
  const intro = 'Tenint en compte el procés de maduresa personal i social de l’alumne, el grau d’assoliment de les competències dels àmbits i les opinions de l’equip docent, com a Consell orientador fem la següent orientació ' + fase + ':';
  const pagina = (r, ultima) => '<div class="pag"' + (ultima ? '' : ' style="page-break-after:always"') + '>' +
    '<div class="cap"><div>' + (logo ? '<img src="' + logo + '" style="height:46px">' : '<b>Institut Joan Miró</b>') + '</div>' +
    '<div class="adr">c. Verge de Montserrat, 53 · 08940 Cornellà de Llobregat<br>Tel. 93 377 51 66 · 93 377 52 62<br>www.institutjoanmiro.cat · a8033900@xtec.cat</div></div>' +
    '<h1>ORIENTACIÓ ' + fase.toUpperCase() + ' · ' + escH_(curs) + '</h1>' +
    '<p>Benvolguda família de l’alumne/a <b>' + escH_(nomNatural(r.alumne)) + '</b>' + (fase === 'final' ? ' · ' + escH_(r.grup) : '') + ',</p>' +
    (fase === 'final' ? '<p>Els informem que l’equip docent, tenint en compte les competències generals que cal assolir en finalitzar l’etapa, valora que l’alumne/a:</p><div class="caixa">' + escH_(r.resultat_final) + '</div>' : '') +
    '<p>' + intro + '</p><div class="caixa forta">' + escH_(fase === 'final' ? r.orientacio_final : r.orientacio_inicial) + '</div>' +
    '<p class="data">' + poblacio + ', ' + dataTxt + '</p><p class="signa">Signatura del tutor/a:</p>' +
    (fase === 'inicial' ? '<div class="retorn"><p class="tit">Retorn signat per la família</p><p>En/na ______________________________________, com a mare/pare/representant legal de l’alumne/a <b>' +
      escH_(nomNatural(r.alumne)) + '</b>, del grup <b>' + escH_(r.grup) + '</b>, signo aquest document assegurant que he rebut i he estat informat/ada de l’orientació inicial proposada per l’equip docent.</p>' +
      '<p>Signatura: ' + poblacio + ', ____ de ________________ de ' + m[1] + '</p></div>' : '') + '</div>';
  return '<html><head><meta charset="utf-8"><style>' +
    'body{font-family:Arial,Helvetica,sans-serif;font-size:11.5pt;color:#1e1e2a;margin:0 10mm;line-height:1.45}' +
    '.cap{display:table;width:100%;border-bottom:2px solid #1c0cbc;padding-bottom:6px;margin-bottom:22px}.cap div{display:table-cell;vertical-align:middle}' +
    '.adr{text-align:right;font-size:8pt;color:#5a6070;line-height:1.4}h1{font-size:16pt;color:#1c0cbc;font-weight:normal;margin:4px 0 18px;letter-spacing:.5px}' +
    '.caixa{border:1px solid #d6dae6;border-radius:6px;padding:10px 14px;margin:8px 0 18px;background:#f6f7fc}.forta{font-weight:bold;color:#1c0cbc;font-size:12.5pt}' +
    '.data{margin-top:28px}.signa{margin-top:10px;height:70px}.retorn{border-top:1px dashed #9aa0b4;margin-top:26px;padding-top:12px;font-size:10.5pt}.tit{font-weight:bold;color:#1c0cbc;margin:0 0 6px}' +
    '</style></head><body>' + files.map((r, i) => pagina(r, i === files.length - 1)).join('') + '</body></html>';
}
// Execució manual: importa el consell orientador FINAL del curs anterior (config › font_consell_final). Salta els que ja hi són.
function importaConsellFinal() {
  const cfg = llegeixConfig_();
  const id = (String(cfg.font_consell_final || '').match(/[-\w]{25,}/) || [''])[0];
  if (!id) throw new Error('Cal posar l\'URL del full a config › font_consell_final.');
  const M = MODULS.consell_orientador, sh = fullModul_(M, campsDe_('consell_orientador', true));
  const capA = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_);
  const curs = String(cfg.curs_consell_importat || cursAnterior_(cfg.curs) || '').trim();
  const existents = llegeixFull_(sh), vistes = {};
  existents.forEach((r) => { vistes[normNom_(r.alumne) + '|' + r.curs] = 1; });
  const perNom = {}; alumnesTots_().forEach((a) => { perNom[normNom_(a.nom)] = a; });
  let seguent = 1 + existents.reduce((m, r) => Math.max(m, Number(String(r[M.id]).replace(/\D/g, '')) || 0), 0);
  const noves = [], ara = ara_();
  let llegides = 0, saltades = 0, dolentes = 0;
  SpreadsheetApp.openById(id).getSheets().forEach((pest) => {
    const vals = pest.getDataRange().getDisplayValues();
    const fc = vals.findIndex((r) => r.some((k) => /^resultat$/.test(normCap_(k))) && r.some((k) => /^orientacio$/.test(normCap_(k))));
    if (fc < 0) return;
    const cap = vals[fc].map(normCap_), ci = (re) => cap.findIndex((k) => re.test(k));
    const cC = ci(/^cognoms$/), cN = ci(/^nom$/), cG = ci(/^grup/), cR = ci(/^resultat$/), cO = ci(/^orientacio$/), cU = ci(/^merged doc url/);
    vals.slice(fc + 1).forEach((r) => {
      const cog = String(r[cC] || '').trim(), nom = String(r[cN] || '').trim();
      if (!cog && !nom) return;
      llegides++;
      const alumne = cog + ', ' + nom, k = normNom_(alumne) + '|' + curs;
      if (!r[cO]) { dolentes++; return; }
      if (vistes[k]) { saltades++; return; }
      vistes[k] = 1;
      const a = perNom[normNom_(alumne)];
      const o = { alumne: alumne, grup: String(r[cG] || '').trim(), curs: curs, resultat_final: opcioLlista_(r[cR], RESULTATS_CONSELL), orientacio_final: opcioLlista_(r[cO], ORIENTACIONS_CONSELL),
        pdf_final: cU >= 0 ? String(r[cU] || '') : '', id_alumne: a ? a.id : '', data: ara, desat_per: 'importació' };
      o[M.id] = codi_(M, seguent++);
      noves.push(capA.map((c) => (o[c] !== undefined ? o[c] : '')));
    });
  });
  if (noves.length) sh.getRange(sh.getLastRow() + 1, 1, noves.length, capA.length).setValues(noves);
  historial_('importació', 'importacio', M.full, '', noves.length + ' consells orientadors finals (' + curs + ')');
  marcaVersio_('consell_orientador', 'importació');
  Logger.log('Consell orientador final ' + curs + ': ' + llegides + ' files llegides · ' + noves.length + ' importades · ' + saltades + ' ja hi eren · ' + dolentes + ' sense orientació.');
}

// ------------------------------------------------------------------ PAS 89 · PENDENTS DE 2n D'ESO (importació d'un sol cop)
// Copia el camp «Pendents» del full config › font_pendents_2eso a l'alumnat de 2n d'ESO (ijm_alumnat_db). Els altres nivells
// no es toquen. L'alumne/a es busca pel nom (columnes «Cognoms» + «Nom», o 1r/2n cognom + nom, o una sola columna «Alumne/a»
// «Cognoms, Nom» o «Nom Cognoms»). provaPendents2ESO() només informa (registre d'execució); importaPendents2ESO() desa.
function provaPendents2ESO() { pendents2ESO_(true); }
function importaPendents2ESO() { pendents2ESO_(false); }
function pendents2ESO_(prova) {
  const id = (String(llegeixConfig_().font_pendents_2eso || '').match(/[-\w]{25,}/) || [''])[0];
  if (!id) throw new Error('Cal posar l\'URL del full a config › font_pendents_2eso.');
  const signa = (t) => normNom_(t).replace(/,/g, ' ').split(' ').filter(Boolean).sort().join(' ');   // l'ordre de les paraules no compta
  // 1) Font: totes les pestanyes amb una columna «Pendents»
  const font = []; let pestanyes = 0;
  SpreadsheetApp.openById(id).getSheets().forEach((pest) => {
    const vals = pest.getDataRange().getDisplayValues();
    const fc = vals.findIndex((r) => r.some((k) => /^pendent/.test(normCap_(k))));
    if (fc < 0) return; pestanyes++;
    const cap = vals[fc].map(normCap_), ci = (re) => cap.findIndex((k) => re.test(k));
    const cP = cap.map((k, j) => (/^pendent/.test(k) ? j : -1)).filter((j) => j >= 0);
    const cC = ci(/^cognoms$/), c1 = ci(/^(1r |primer )?cognom ?1?$/), c2 = ci(/^(2n |segon )?cognom ?2$/), cN = ci(/^nom$/), cA = ci(/^(alumne|alumna|alumne a|alumne\/a|nom i cognoms|nom complet|cognoms i nom|cognoms, nom)$/);
    const cNiv = ci(/^(nivell|curs)$/), cG = ci(/^grup/);
    vals.slice(fc + 1).forEach((r, i) => {
      let nom = '';
      if (cC >= 0 && cN >= 0) nom = String(r[cC]).trim() + ', ' + String(r[cN]).trim();
      else if (c1 >= 0 && cN >= 0) nom = [r[c1], c2 >= 0 ? r[c2] : ''].map((x) => String(x).trim()).filter(Boolean).join(' ') + ', ' + String(r[cN]).trim();
      else if (cA >= 0) nom = String(r[cA]).trim();
      if (!nom.replace(/[\s,]/g, '')) return;
      const nivell = cNiv >= 0 ? String(r[cNiv]) : '', grup = cG >= 0 ? String(r[cG]) : '';
      font.push({ nom: nom, pendents: cP.map((j) => String(r[j] || '').trim()).filter(Boolean).join(', '), on: pest.getName() + ' fila ' + (fc + i + 2), ref: nivell + ' ' + grup });
    });
  });
  if (!pestanyes) throw new Error('No he trobat cap pestanya amb una columna «Pendents» al full de config › font_pendents_2eso.');
  // 2) Alumnat de 2n d'ESO
  const M = MODULS.alumnat, sh = fullModul_(M, campsDe_('alumnat', true)), vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_), col = (k) => cap.indexOf(k);
  if (col('pendents') < 0) throw new Error('L\'alumnat no té la columna «pendents».');
  const alumnes = []; vals.forEach((r, i) => { if (!i || String(r[col('nivell')]).trim() !== '2n ESO') return;
    const nom = [r[col('cognom1')], r[col('cognom2')]].map((x) => String(x || '').trim()).filter(Boolean).join(' ') + ', ' + String(r[col('nom')] || '').trim();
    alumnes.push({ fila: i + 1, nom: nom, k: normNom_(nom), s: signa(nom), abans: String(r[col('pendents')] || '').trim() }); });
  const perK = {}, perS = {}; alumnes.forEach((a) => { (perK[a.k] = perK[a.k] || []).push(a); (perS[a.s] = perS[a.s] || []).push(a); });
  // 3) Aparellament
  const canvis = [], iguals = [], noTrobats = [], dubtes = [], usats = {};
  font.forEach((f) => {
    let c = perK[normNom_(f.nom)] || perS[signa(f.nom)] || [];
    if (c.length !== 1) { if (c.length > 1) dubtes.push(f.nom + ' (' + f.on + '): ' + c.length + ' alumnes de 2n d\'ESO amb aquest nom'); else noTrobats.push(f.nom + ' (' + f.on + (f.ref.trim() ? ', ' + f.ref.trim() : '') + ')'); return; }
    const a = c[0]; if (usats[a.fila]) { dubtes.push(f.nom + ' (' + f.on + '): surt més d\'un cop al full'); return; } usats[a.fila] = 1;
    if (a.abans === f.pendents) iguals.push(a.nom); else canvis.push({ a: a, nou: f.pendents });
  });
  const senseFont = alumnes.filter((a) => !usats[a.fila]).map((a) => a.nom + (a.abans ? ' (ara: ' + a.abans + ')' : ''));
  const L = [(prova ? 'PROVA (no s\'ha desat res)' : 'IMPORTACIÓ') + ' · Pendents de 2n d\'ESO',
    'Full: ' + font.length + ' files amb nom (' + pestanyes + ' pestanyes) · Alumnat de 2n d\'ESO: ' + alumnes.length,
    'Canvis: ' + canvis.length + ' · Ja iguals: ' + iguals.length + ' · No trobats a l\'alumnat de 2n d\'ESO: ' + noTrobats.length + ' · Dubtes: ' + dubtes.length + ' · Alumnes de 2n d\'ESO que no surten al full: ' + senseFont.length];
  if (canvis.length) L.push('— Canvis:', ...canvis.map((x) => '  ' + x.a.nom + ': «' + x.a.abans + '» → «' + x.nou + '»'));
  if (noTrobats.length) L.push('— No trobats (reviseu el nom o el nivell):', ...noTrobats.map((x) => '  ' + x));
  if (dubtes.length) L.push('— Dubtes (no s\'hi ha tocat res):', ...dubtes.map((x) => '  ' + x));
  if (senseFont.length) L.push('— De 2n d\'ESO però no surten al full (no es toquen):', ...senseFont.map((x) => '  ' + x));
  if (!prova && canvis.length) {
    const lock = LockService.getScriptLock(); lock.waitLock(20000);
    try { const ara = ara_(); canvis.forEach((x) => { sh.getRange(x.a.fila, col('pendents') + 1).setValue(x.nou); if (col('data') >= 0) sh.getRange(x.a.fila, col('data') + 1).setValue(ara); if (col('desat_per') >= 0) sh.getRange(x.a.fila, col('desat_per') + 1).setValue('importació pendents'); }); }
    finally { lock.releaseLock(); }
    historial_('importació', 'importacio_pendents_2eso', M.full, '', canvis.length + ' alumnes de 2n d\'ESO');
    marcaVersio_('alumnat', 'importació');
  }
  Logger.log(L.join('\n'));
  return { canvis: canvis.length, iguals: iguals.length, no_trobats: noTrobats.length, dubtes: dubtes.length, sense_font: senseFont.length };
}

// ------------------------------------------------------------------ PAS 39 · CURRÍCULUM (matèries i grups)
// Matèries de cada nivell (1r ESO a 2n BAT) amb hores A (grup sencer) i B (mig grup), especialitat i nombre de grups.
// «Genera els grups» crea una fila per matèria i grup (pestanya «curriculum_grups») amb l'especialitat que la impartirà
// (per defecte, la de la matèria) i, si es vol, el professor/a: d'aquí surt el document dels equips docents.
const GRUPS_NIVELL_ = { '1r ESO': GRUPS_1R, '2n ESO': GRUPS_2N, '3r ESO': GRUPS_3R, '4t ESO': GRUPS_4T, '1r BAT': GRUPS_1BAT, '2n BAT': GRUPS_2BAT };
// PAS 43: grups-classe d'una matèria («A, B» o «1r ESO A; 1r ESO B»); buit = tots els del nivell (sense GR ni UEC)
// PAS 44: els grups-classe de cada nivell es poden canviar cada curs (Currículum › Grups-classe): config › curriculum_grups_classe
// = JSON {"1r ESO": "A, B, C, D", …}. Sense valor, els de sempre (sense GR ni UEC).
function grupsNivell_(cfg) {
  const def = {}; Object.keys(GRUPS_NIVELL_).forEach((k) => { def[k] = GRUPS_NIVELL_[k].filter((g) => !/ (GR|UEC)$/.test(g)); });
  let o = {}; try { o = JSON.parse(String((cfg || llegeixConfig_()).curriculum_grups_classe || '{}')) || {}; } catch (e) { o = {}; }
  Object.keys(def).forEach((k) => { if (typeof o[k] === 'string' && o[k].trim()) def[k] = lletresClasse_(o[k]).map((x) => k + ' ' + x); });
  return def;
}
const lletresClasse_ = (t) => String(t || '').toUpperCase().split(/[\s,;\/+]+/).map((x) => x.trim()).filter((x) => /^[A-Z0-9]{1,4}$/.test(x)).filter((x, i, a) => a.indexOf(x) === i);
// PAS 45: grups d'una matèria segons «Grups-classe»: «A, B» → [[A], [B]]; «A+B, C+D» → [[A, B], [C, D]]; buit → un per grup-classe.
// Es pot repetir (p. ex. «A+B+C+D, A+B+C+D» = dues optatives barrejades). Retorna [{lletres, nom}].
// PAS 59 · Grup «X»: un sol grup sense grup-classe (multinivell, p. ex. atenció individual). Nivell «ESO-BAT» = sempre X.
const NIVELL_MULTI = 'ESO-BAT';
function grupsX_(m) {
  const xs = String(m.grups_classe || '').split(/[,;]+/).map((x) => x.trim().toUpperCase()).filter(Boolean);
  if (m.nivell !== NIVELL_MULTI && !(xs.length && xs.every((x) => x === 'X'))) return null;
  const n = Math.max(1, xs.filter((x) => x === 'X').length);
  return Array.from({ length: n }, (_, i) => ({ lletres: ['X'], nom: m.nivell + ' X' + (n > 1 ? ' ' + (i + 1) : '') }));
}
// PAS 112 · Fase 2 del catàleg únic: un element de «Grups-classe/Subgrup» pot ser el NOM d'un subgrup del nivell (p. ex.
// «1BATC-G1, 1BATC-G2»). Aquell grup es diu com el subgrup, ocupa els grups-classe d'on surt l'alumnat del subgrup i, al
// planificador, «La fa» és el subgrup. Retorna [{lletres, nom, subgrup?}] (subgrup = id S1, S2… del catàleg).
const normSg_ = (t) => String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
const sgPerNom_ = (SGL, t) => { const k = normSg_(t); return k ? (SGL || []).filter((x) => normSg_(x.nom) === k)[0] || null : null; };
function subgrupsNivell_() {
  if (!SGN_) { SGN_ = {}; subgrupsHoraris_().subgrups.forEach((x) => { (SGN_[x.nivell] = SGN_[x.nivell] || []).push(x); }); }
  return SGN_;
}
function grupsMateria_(m, GN) {
  const gx = grupsX_(m); if (gx) return gx;
  const L = ((GN || grupsNivell_())[m.nivell] || []).map((g) => g.slice(m.nivell.length).trim()), SGL = subgrupsNivell_()[m.nivell] || [];
  const gs = [];
  String(m.grups_classe || '').split(/[,;]+/).map((x) => x.trim()).filter(Boolean).forEach((it) => {
    const sg = sgPerNom_(SGL, it); if (sg) { gs.push({ lletres: (sg.grups || []).slice(), sg: sg }); return; }
    const x = it.toUpperCase().split(m.nivell.toUpperCase()).join(' ').trim().split(/[+\s]+/).map((y) => y.trim()).filter((y) => L.indexOf(y) >= 0);
    if (x.length) gs.push({ lletres: x }); });
  if (!gs.length) L.forEach((x) => gs.push({ lletres: [x] }));
  const noms = gs.map((x) => x.sg ? x.sg.nom : m.nivell + ' ' + (x.lletres.length === 1 ? x.lletres[0] : x.lletres.join('')));
  const vegades = {}; noms.forEach((n) => { vegades[n] = (vegades[n] || 0) + 1; });
  const vist = {};
  return gs.map((x, i) => { const n = noms[i]; vist[n] = (vist[n] || 0) + 1; const o = { lletres: x.lletres, nom: vegades[n] > 1 ? n + ' ' + vist[n] : n };
    if (x.sg) { o.subgrup = x.sg.id; o.nom_subgrup = x.sg.nom; } return o; });
}
const textGrups_ = (gs) => gs.map((g) => g.subgrup ? g.nom_subgrup : g.lletres.join('+')).join(', ');
function grupsClasse_(m, GN) {
  const tots = (GN || grupsNivell_())[m.nivell] || [];
  const t = String(m.grups_classe || '').trim();
  if (!t) return tots;
  const sufixos = t.toUpperCase().replace(new RegExp(m.nivell.toUpperCase(), 'g'), ' ').split(/[\s,;\/+]+/).filter(Boolean);
  const tria = tots.filter((g) => sufixos.indexOf(g.slice(m.nivell.length).trim().toUpperCase()) >= 0);
  return tria.length ? tria : tots;
}
const numCur_ = (x) => { const n = Number(String(x == null ? '' : x).replace(',', '.')); return isNaN(n) ? 0 : n; };
function curriculumGenera_(ctx, req) {
  if (!pot_(ctx, 'curriculum', 'edicio')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const MM = MODULS.curriculum, MG = MODULS.curriculum_grups;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const materies = llegeixFull_(fullModul_(MM, campsDe_('curriculum', true)));
    const GN = grupsNivell_(ctx.cfg);
    const sh = fullModul_(MG, campsDe_('curriculum_grups', true));
    const vals = sh.getLastRow() > 1 ? sh.getDataRange().getDisplayValues() : [sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0]];
    const cap = vals[0].map(norm_);
    const files = vals.slice(1).filter((r) => r.join('') !== '').map((r) => { const o = {}; cap.forEach((k, j) => { if (k) o[k] = r[j]; }); return o; });
    let seguent = 1 + files.reduce((m, r) => Math.max(m, Number(String(r[MG.id]).replace(/\D/g, '')) || 0), 0);
    const ara = ara_(), perMat = {};
    files.forEach((r) => { (perMat[r.id_materia] = perMat[r.id_materia] || []).push(r); });
    const resultat = [], resum = { afegides: 0, tretes: 0, actualitzades: 0, tretes_amb_professor: [], desquadrats: [] };
    files.filter((r) => !r.id_materia).forEach((r) => resultat.push(r));   // files fetes a mà
    const toca = (r, nou) => { if (['nivell', 'materia', 'grup', 'hores', 'especialitat', 'num_grup'].some((k) => String(nou[k] || '') !== String(r[k] || ''))) { resum.actualitzades++; nou.data = ara; nou.desat_per = ctx.email; } return nou; };
    materies.forEach((m) => {
      const id = m[MM.id], total = numCur_(m.hores_a) + numCur_(m.hores_b);
      // PAS 43: grups-classe on s'imparteix (buit = tots) i docents a l'aula (codocència)
      const GM = grupsMateria_(m, GN), d = Math.max(1, Math.round(numCur_(m.docents)) || 1);
      const n = GM.length, nomGrup = (g) => GM[g - 1].nom;
      // PAS 41: cada fila sap de quin grup és (num_grup); les antigues sense número s'enumeren per ordre
      const propis = perMat[id] || [];
      let k = 0; propis.forEach((r) => { if (!Number(r.num_grup)) { k++; while (propis.some((x) => Number(x.num_grup) === k && x !== r)) k++; r.num_grup = String(k); } });
      for (let g = 1; g <= Math.max(n, ...propis.map((r) => Number(r.num_grup) || 0)); g++) {
        const totes = propis.filter((r) => Number(r.num_grup) === g);
        if (g > n) { totes.forEach((r) => { resum.tretes++; if (r.professor) resum.tretes_amb_professor.push(m.materia + ' · ' + r.grup + ' (' + r.professor + ')'); }); continue; }
        // PAS 92: les files de suport a l'aula es conserven tal com són (només s'actualitza el nom del grup) i no compten a la suma
        const parts = totes.filter((r) => norm_(r.suport) !== 'si');
        totes.filter((r) => norm_(r.suport) === 'si').forEach((r) => resultat.push(toca(r, Object.assign({}, r, { nivell: m.nivell, materia: m.materia, grup: nomGrup(g) }))));
        const nou = () => { const o = { id_materia: id, num_grup: String(g), nivell: m.nivell, materia: m.materia, grup: nomGrup(g), hores: String(total), especialitat: m.especialitat || '', professor: '', data: ara, desat_per: ctx.email };
          o[MG.id] = codi_(MG, seguent++); resultat.push(o); resum.afegides++; };
        if (!parts.length) { for (let x = 0; x < d; x++) nou(); continue; }
        // PAS 46: el nom del grup surt sempre dels grups-classe de la matèria (abans es conservava el de la fila i, si els
        // grups-classe havien canviat, quedava un nom antic: p. ex. «1r ESO A» per a «C+D»)
        if (parts.length === 1 && d === 1) { resultat.push(toca(parts[0], Object.assign({}, parts[0], { nivell: m.nivell, materia: m.materia, grup: nomGrup(g), hores: String(total), especialitat: parts[0].especialitat || m.especialitat || '' }))); continue; }
        // Codocència: cada docent té totes les hores; si en falten (s'ha posat la codocència després), s'afegeixen
        if (d > 1 && parts.length < d && parts.every((r) => Math.abs(numCur_(r.hores) - total) < 0.01)) {
          parts.forEach((r) => resultat.push(toca(r, Object.assign({}, r, { nivell: m.nivell, materia: m.materia, grup: nomGrup(g) }))));
          for (let x = parts.length; x < d; x++) nou();
          continue;
        }
        // Grup repartit entre especialitats: es conserven les hores de cada part; s'avisa si no sumen les de la matèria
        parts.forEach((r) => resultat.push(toca(r, Object.assign({}, r, { nivell: m.nivell, materia: m.materia, grup: nomGrup(g) }))));
        const suma = parts.reduce((t, r) => t + numCur_(r.hores), 0);
        if (Math.abs(suma - total * d) > 0.01) resum.desquadrats.push(m.nivell + ' · ' + m.materia + ' · ' + nomGrup(g) + ': ' + suma + ' h de ' + total * d);
      }
    });
    const ids = {}; materies.forEach((m) => { ids[m[MM.id]] = 1; });
    files.filter((r) => r.id_materia && !ids[r.id_materia]).forEach((r) => { resum.tretes++; if (r.professor) resum.tretes_amb_professor.push(r.materia + ' · ' + r.grup + ' (' + r.professor + ')'); });
    if (req.prova) return Object.assign({ ok: true, prova: true }, resum);
    const ordre = (r) => (NIVELLS_ESO.concat(NIVELLS_BAT).indexOf(r.nivell) + 1) * 100000 + (Number(String(r.id_materia).replace(/\D/g, '')) || 99999);
    resultat.sort((a, b) => ordre(a) - ordre(b) || (Number(a.num_grup) || 0) - (Number(b.num_grup) || 0) || String(a[MG.id]).localeCompare(String(b[MG.id])));
    if (vals.length > 1) sh.getRange(2, 1, vals.length - 1, cap.length).clearContent();
    if (resultat.length) sh.getRange(2, 1, resultat.length, cap.length).setValues(resultat.map((r) => cap.map((k) => (k && r[k] !== undefined ? r[k] : ''))));
    historial_(ctx.email, 'genera_grups', MG.full, '', JSON.stringify({ afegides: resum.afegides, tretes: resum.tretes, actualitzades: resum.actualitzades }));
    marcaVersio_('curriculum_grups', ctx.email);
    return Object.assign({ ok: true }, resum);
  } finally { lock.releaseLock(); }
}
// ================================================================== PAS 47 · DESIDERATA
// El cap de departament (edició al mòdul) proposa, per a cada assignació de la seva especialitat (Currículum › Assignacions),
// quins docents la imparteixen i quants grups fa cadascun. Els grups concrets els assigna després la direcció.
// Assignacions agrupades per matèria i hores per grup (clau = id_materia|hores). Admin: qualsevol especialitat i «Anàlisi».
// PAS 91b: esp_materia = l'especialitat de la matèria (Currículum › Matèries); la Tutoria no en té (compta a la del docent)
function espMateries_() { const o = {}; llegeix_(FULL.cur).forEach((m) => { const e = /^tutoria/i.test(String(m.materia || '').trim()) ? '' : String(m.especialitat || ''); if (m.id_materia) o[m.id_materia] = e; o[m.nivell + '·' + m.materia] = e; }); return o; }
function assignacionsEsp_(esp, EM) {
  const per = {}; EM = EM || espMateries_();
  llegeix_(FULL.curg).filter((r) => String(r.especialitat || '') === esp).forEach((r) => {
    const h = numCur_(r.hores), k = (r.id_materia || (r.nivell + '·' + r.materia)) + '|' + h;
    const em = /^tutoria/i.test(String(r.materia || '').trim()) ? '' : (EM[r.id_materia] !== undefined ? EM[r.id_materia] : (EM[r.nivell + '·' + r.materia] || ''));
    const x = per[k] = per[k] || { clau: k, nivell: r.nivell, materia: r.materia, hores: h, grups: 0, noms: [], esp_materia: em };
    x.grups++; if (r.grup && x.noms.indexOf(r.grup) < 0) x.noms.push(r.grup);
  });
  const o = NIVELLS_ESO.concat(NIVELLS_BAT);
  return Object.keys(per).map((k) => per[k]).sort((a, b) => (o.indexOf(a.nivell) - o.indexOf(b.nivell)) || String(a.materia).localeCompare(String(b.materia), 'ca') || b.hores - a.hores);
}
function especialitatDe_(ctx) {
  const id = ctx.persona && String(ctx.persona.id || '');
  if (!/^PRO-/.test(id)) return '';
  const p = llegeix_(FULL.prof).filter((x) => String(x.id_professor) === id)[0];
  return p ? String(p.especialitat || '') : '';
}
function desiderataEsps_(ctx) {
  if (pot_(ctx, 'desiderata', 'admin')) { const s = {}; ESPECIALITATS.forEach((e) => { s[e] = 1; }); llegeix_(FULL.curg).forEach((r) => { if (r.especialitat) s[r.especialitat] = 1; }); return Object.keys(s).sort((a, b) => a.localeCompare(b, 'ca')); }
  // PAS 48: el cap gestiona totes les especialitats dels departaments/àmbits dels quals és cap
  const id = ctx.persona && String(ctx.persona.id || ''), s = {};
  departaments_().filter((d) => d.cap && d.cap === id).forEach((d) => d.especialitats.forEach((e) => { s[e] = 1; }));
  const ll = Object.keys(s).sort((a, b) => a.localeCompare(b, 'ca'));
  if (ll.length) return ll;
  const e = especialitatDe_(ctx); return e ? [e] : [];   // encara sense departaments/àmbits definits: la de la seva fitxa
}
function departaments_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.dep);
  if (!sh || sh.getLastRow() < 2) return [];
  return llegeix_(FULL.dep).filter((d) => d.nom).map((d) => ({ id: d.id_departament, nom: d.nom, especialitats: String(d.especialitats || '').split('|').map((x) => x.trim()).filter(Boolean), cap: String(d.cap || '') }));
}
// Proposta inicial (es pot canviar del tot des del web)
const DEPARTAMENTS_PROPOSTA = [['Llengua catalana i literatura', ['Català']], ['Llengua castellana i literatura', ['Castellà']], ['Llengües estrangeres', ['Anglès', 'Francès', 'Alemany', 'Italià']],
  ['Matemàtiques', ['Matemàtiques']], ['Ciències experimentals', ['Biologia', 'Física i Química']], ['Ciències socials', ['Història', 'Economia', 'Filosofia', 'Religió', 'Clàssiques']],
  ['Tecnologia', ['Tecnologia']], ['Educació física', ['Educació Física']], ['Expressió artística', ['Dibuix', 'Música']], ['Orientació', ['Orientació']]];
// PAS 78 · Qui pot ser cap d'un departament/àmbit: el professorat de la planificació i, a més, les fitxes de prova
// actives (p. ex. «Test, Profe»), perquè la direcció pugui provar què veu i què pot fer un cap. Les fitxes de prova no
// surten enlloc més de la planificació (hores, desiderata, horaris).
function capsPossibles_() {
  const ll = professoratHores_().map((p) => ({ id: p.id, nom: p.nom, especialitat: p.especialitat }));
  llegeix_(FULL.prof).filter((p) => p.nom && esProva_(p) && !deBaixa_(p)).forEach((p) => {
    ll.push({ id: p.id_professor, nom: [p.cognom1, p.cognom2].filter(Boolean).join(' ') + ', ' + p.nom + ' (fitxa de prova)', especialitat: p.especialitat || '', prova: true });
  });
  return ll;
}
function departamentsDades_(ctx) {
  if (!pot_(ctx, 'desiderata', 'admin') && !pot_(ctx, 'departaments', 'admin') && !pot_(ctx, 'curriculum', 'admin')) return { ok: false, error: 'sense_permis' };   // PAS 80: es gestionen des de Currículum › Assignacions
  const esps = {}; ESPECIALITATS.forEach((e) => { esps[e] = 1; }); llegeix_(FULL.curg).forEach((r) => { if (r.especialitat) esps[r.especialitat] = 1; });
  return { ok: true, departaments: departaments_(), especialitats: Object.keys(esps).sort((a, b) => a.localeCompare(b, 'ca')),
    professorat: capsPossibles_(), proposta: DEPARTAMENTS_PROPOSTA.map((x) => ({ nom: x[0], especialitats: x[1], cap: '' })) };
}
// Desa els departaments/àmbits i posa com a membres d'EQ-CAPS exactament els caps (així tenen accés a Desiderata)
function departamentsDesa_(ctx, req) {
  if (!pot_(ctx, 'desiderata', 'admin') && !pot_(ctx, 'departaments', 'admin') && !pot_(ctx, 'curriculum', 'admin')) return { ok: false, error: 'sense_permis' };
  const ll = Array.isArray(req.departaments) ? req.departaments : [], profs = {}; capsPossibles_().forEach((p) => { profs[p.id] = 1; });   // PAS 78: també les fitxes de prova
  const vistes = {}, errors = [];
  const nets = ll.map((d) => ({ nom: String(d.nom || '').trim(), especialitats: (Array.isArray(d.especialitats) ? d.especialitats : []).map(String).filter(Boolean), cap: String(d.cap || '') })).filter((d) => d.nom);
  nets.forEach((d) => { d.especialitats.forEach((e) => { if (vistes[e]) errors.push(e + ' (' + vistes[e] + ' i ' + d.nom + ')'); vistes[e] = d.nom; }); if (d.cap && !profs[d.cap]) d.cap = ''; });
  if (errors.length) return { ok: false, error: 'especialitat_repetida', detall: errors };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = assegura_(FULL.dep), ara = ara_(), cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(norm_);
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, cap.length).clearContent();
    const files = nets.map((d, i) => cap.map((k) => ({ id_departament: 'DEP-' + String(i + 1).padStart(2, '0'), nom: d.nom, especialitats: d.especialitats.join('|'), cap: d.cap, data: ara, desat_per: ctx.email })[k] || ''));
    if (files.length) sh.getRange(2, 1, files.length, cap.length).setValues(files);
    // Membres d'EQ-CAPS = els caps
    const caps = {}; nets.forEach((d) => { if (d.cap) caps[d.cap] = 1; });
    const shM = SpreadsheetApp.getActive().getSheetByName(FULL.memb), vm = shM.getDataRange().getValues(), cm = vm[0].map(norm_);
    const ie = cm.indexOf('id_equip'), im = cm.indexOf('id_membre'), ic = cm.indexOf('carrec');
    for (let i = vm.length - 1; i >= 1; i--) if (vm[i][ie] === 'EQ-CAPS' && !caps[vm[i][im]]) shM.deleteRow(i + 1);
    const ja = {}; shM.getDataRange().getValues().slice(1).forEach((r) => { if (r[ie] === 'EQ-CAPS') ja[r[im]] = 1; });
    Object.keys(caps).filter((c) => !ja[c]).forEach((c) => { const r = cm.map(() => ''); r[ie] = 'EQ-CAPS'; r[im] = c; if (ic >= 0) r[ic] = 'Cap de departament/àmbit'; shM.appendRow(r); });
    invalidaCtx_();
    historial_(ctx.email, 'departaments', FULL.dep, '', nets.length + ' departaments/àmbits · ' + Object.keys(caps).length + ' caps');
    return { ok: true, departaments: departaments_() };
  } finally { lock.releaseLock(); }
}
// PAS 48 · La direcció passa la desiderata a Currículum › Assignacions: a cada grup de l'assignació, el professor/a
// (per ordre de grup, tants grups com n'hi ha posats a cada docent). Només omple els grups sense professor/a, si no
// es demana «sobreescriu». {prova: true} = només compta.
function aplicaDesiderata_(ctx, req) {
  if (!pot_(ctx, 'curriculum', 'edicio')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const noms = {}; professoratHores_().forEach((p) => { noms[p.id] = p.nom; });
  const AL = aliesSubstitucio_(); Object.keys(AL).forEach((k) => { if (!/, /.test(k) && !noms[k]) noms[k] = AL[k].nom; });   // PAS 56
  const des = {}; llegeix_(FULL.des).forEach((r) => { try { des[r.especialitat] = JSON.parse(r.dades || '{}'); } catch (e) { /* buida */ } });
  // PAS 74: la prova no bloqueja ni revisa les columnes del full (abans hi havia dues proves seguides i semblava penjat)
  const lock = req.prova ? null : LockService.getScriptLock();
  if (lock) lock.waitLock(20000);
  try {
    const MG = MODULS.curriculum_grups, sh = req.prova ? (MG.ss ? MG.ss() : SpreadsheetApp.getActive()).getSheetByName(MG.full) || fullModul_(MG, campsDe_('curriculum_grups', true)) : fullModul_(MG, campsDe_('curriculum_grups', true));
    if (sh.getLastRow() < 2) return { ok: true, posats: 0, canviats: 0, buits: 0, altres: 0, sobren: [] };
    const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_), col = (k) => cap.indexOf(k);
    const per = {};
    vals.slice(1).forEach((r, i) => { const k = String(r[col('especialitat')]) + '¦' + (r[col('id_materia')] || (r[col('nivell')] + '·' + r[col('materia')])) + '|' + numCur_(r[col('hores')]); (per[k] = per[k] || []).push(i + 1); });
    let posats = 0, canviats = 0, buits = 0, altres = 0; const sobren = [], ara = ara_();
    Object.keys(des).forEach((esp) => Object.keys(des[esp]).forEach((clau) => {
      const files = (per[esp + '¦' + clau] || []).sort((a, b) => (Number(vals[a][col('num_grup')]) || 0) - (Number(vals[b][col('num_grup')]) || 0) || String(vals[a][col('grup')]).localeCompare(String(vals[b][col('grup')])));
      const llista = []; des[esp][clau].forEach((x) => { for (let g = 0; g < (Number(x.grups) || 0); g++) llista.push(noms[x.prof] || ''); });
      if (llista.length > files.length) sobren.push(esp + ' ' + clau);
      files.forEach((f, j) => {
        const nou = llista[j]; if (!nou) return;
        const ara0 = String(vals[f][col('professor')] || '');
        if (ara0 === nou) return;
        if (ara0) altres++; else buits++;   // PAS 74: tots dos recomptes en una sola crida
        if (ara0 && !req.sobreescriu) return;
        if (ara0) canviats++; else posats++;
        vals[f][col('professor')] = nou; vals[f][col('data')] = ara; vals[f][col('desat_per')] = ctx.email;
      });
    }));
    if (!req.prova && posats + canviats) {
      ['professor', 'data', 'desat_per'].forEach((k) => { const c = col(k); if (c >= 0) sh.getRange(2, c + 1, vals.length - 1, 1).setValues(vals.slice(1).map((r) => [r[c]])); });
      historial_(ctx.email, 'aplica_desiderata', MG.full, '', posats + ' posats, ' + canviats + ' canviats');
      marcaVersio_('curriculum_grups', ctx.email);
    }
    return { ok: true, prova: !!req.prova, posats: posats, canviats: canviats, buits: buits, altres: altres, sobren: sobren, bloqueig: bloqueigDesiderata_(ctx.cfg) };
  } finally { if (lock) lock.releaseLock(); }
}
// PAS 53 · Data de tancament i bloqueig de la desiderata (config). Bloquejada: els caps només consulten; l'administració pot editar.
const bloqueigDesiderata_ = (cfg) => ({ bloquejada: ['si', 'sí'].indexOf(norm_((cfg || llegeixConfig_()).desiderata_bloquejada)) >= 0, tancament: String((cfg || llegeixConfig_()).desiderata_tancament || '').slice(0, 10) });
function desiderataConfig_(ctx, req) {
  if (!pot_(ctx, 'desiderata', 'admin')) return { ok: false, error: 'sense_permis' };
  const t = String(req.tancament || '').trim();
  if (t && !/^\d{4}-\d{2}-\d{2}$/.test(t)) return { ok: false, error: 'data_invalida' };
  posaConfig_('desiderata_tancament', t);
  posaConfig_('desiderata_bloquejada', req.bloquejada ? 'si' : 'no');
  historial_(ctx.email, 'desiderata_config', 'config', 'desiderata', (req.bloquejada ? 'bloquejada' : 'oberta') + (t ? ' · tancament ' + t : ''));
  return { ok: true, bloqueig: { bloquejada: !!req.bloquejada, tancament: t } };
}
// PAS 53 · Comprova les assignacions (Currículum › Assignacions) amb la desiderata: per a cada assignació i docent, els grups
// que demana la desiderata i els que té assignats; també grups amb docents que no són a la desiderata o que no són en actiu.
function comprovaDesiderata_(ctx) {
  if (!pot_(ctx, 'curriculum', 'consulta')) return { ok: false, error: 'sense_permis' };
  const noms = {}; professoratHores_().forEach((p) => { noms[p.id] = p.nom; });
  const AL = aliesSubstitucio_(); Object.keys(AL).forEach((k) => { if (!/, /.test(k) && !noms[k]) noms[k] = AL[k].nom; });   // PAS 56: la desiderata de la persona substituïda és del substitut
  const actius = {}; Object.keys(noms).forEach((k) => { actius[noms[k]] = 1; });
  const des = {}; llegeix_(FULL.des).forEach((r) => { try { des[r.especialitat] = JSON.parse(r.dades || '{}'); } catch (e) { /* buida */ } });
  // PAS 73c: es compara per matèria (nivell + nom + hores), no per fila del Currículum: si una matèria s'ha separat amb les
  // tisores (p. ex. la diversitat AB amb codocència en una fila nova), la desiderata desada abans (a la fila original) i la
  // de la fila nova es sumen; abans sortien incoherències «Falten grups» encara que l'assignació fos correcta.
  const per = {}, fam = {}, nf = {};
  llegeix_(FULL.curg).forEach((r) => { const kf = String(r.especialitat || '') + '¦' + (r.id_materia || (r.nivell + '·' + r.materia)) + '|' + numCur_(r.hores);
    const k = String(r.especialitat || '') + '¦' + r.nivell + '·' + r.materia + '|' + numCur_(r.hores); fam[kf] = k; nf[kf] = (nf[kf] || 0) + 1;
    const x = per[k] = per[k] || { nivell: r.nivell, materia: r.materia, hores: numCur_(r.hores), especialitat: r.especialitat || '', grups: 0, profs: {} };
    const pr = r.professor && AL[r.professor] ? AL[r.professor].nom : r.professor;
    x.grups++; if (pr) { x.profs[pr] = (x.profs[pr] || 0) + 1; ((x.grupsDe = x.grupsDe || {})[pr] = x.grupsDe[pr] || []).push(r.grup); } });
  // desiderata de cada matèria = la de totes les seves files (claus id_materia|hores)
  const desK = {}; Object.keys(fam).forEach((kf) => { const esp = kf.split('¦')[0], d = (des[esp] || {})[kf.split('¦')[1]]; if (d) desK[kf] = d.map((y) => ({ prof: y.prof, grups: Number(y.grups) || 0 })); });
  // PAS 74b: desiderata desada abans de separar amb les tisores i tornada a desar després: la fila original encara porta el
  // docent que ara és a la fila nova (més grups dels que té). Aquest excés no es compta si el docent ja és a la desiderata
  // d'una fila germana (mateixa matèria); abans sortia «Grups diferents» (2 a la desiderata, 1 assignat).
  Object.keys(desK).forEach((kf) => {
    let sobra = desK[kf].reduce((t, y) => t + y.grups, 0) - (nf[kf] || 0);
    if (sobra <= 0) return;
    const germans = Object.keys(desK).filter((k2) => k2 !== kf && fam[k2] === fam[kf]);
    desK[kf].forEach((y) => { if (sobra > 0 && y.grups > 0 && germans.some((k2) => desK[k2].some((z) => z.prof === y.prof && z.grups > 0))) { const t = Math.min(sobra, y.grups); y.grups -= t; sobra -= t; } });
  });
  const desF = {}; Object.keys(desK).forEach((kf) => { desF[fam[kf]] = (desF[fam[kf]] || []).concat(desK[kf]); });
  const inc = [], ok = { assignacions: 0 };
  Object.keys(per).forEach((k) => {
    const x = per[k], esp = x.especialitat, d = desF[k];
    if (!d) return;
    const vol = {}; d.forEach((y) => { const n = noms[y.prof] || ('(docent que ja no és en actiu: ' + y.prof + ')'); vol[n] = (vol[n] || 0) + (Number(y.grups) || 0); });
    const nom = x.nivell + ' ' + x.materia + ' (' + x.hores + ' h)';
    let be = true;
    Object.keys(vol).concat(Object.keys(x.profs)).filter((n, i, a) => a.indexOf(n) === i).forEach((n) => {
      const v = vol[n] || 0, t = x.profs[n] || 0;
      // Una sola línia per docent: si ja no és en actiu, es diu (amb els grups on surt, per trobar-lo a la graella)
      const g = (x.grupsDe || {})[n] || [];
      if (t && !actius[n]) { be = false; inc.push({ tipus: v ? 'no_actiu' : 'fora_no_actiu', especialitat: esp, assignacio: nom, docent: n, desiderata: v, assignats: t, grups: g }); return; }
      if (v !== t) { be = false; inc.push({ tipus: v && !t ? 'falta' : !v ? 'fora' : 'diferent', especialitat: esp, assignacio: nom, docent: n, desiderata: v, assignats: t, grups: g }); }
    });
    if (be) ok.assignacions++;
  });
  const sense = Object.keys(per).filter((k) => !desF[k]).length;
  return { ok: true, incoherencies: inc, correctes: ok.assignacions, sense_desiderata: sense, bloqueig: bloqueigDesiderata_(ctx.cfg) };
}
function desiderataDades_(ctx, req) {
  if (!pot_(ctx, 'desiderata', 'edicio')) return { ok: false, error: 'sense_permis' };
  const esps = desiderataEsps_(ctx);
  if (!esps.length) return { ok: false, error: 'sense_especialitat' };
  const esp = esps.indexOf(String(req.especialitat || '')) >= 0 ? String(req.especialitat) : esps[0];
  const fet = llegeix_(FULL.des).filter((r) => r.especialitat === esp)[0] || {};
  let dades = {}; try { dades = JSON.parse(fet.dades || '{}') || {}; } catch (e) { dades = {}; }
  const dep = departaments_().filter((d) => d.especialitats.indexOf(esp) >= 0)[0] || null;
  // PAS 71: en canviar d'especialitat («lleuger»), el professorat no es torna a llegir (el navegador ja el té)
  return { ok: true, especialitat: esp, especialitats: esps, admin: pot_(ctx, 'desiderata', 'admin'), obert: obert_(ctx), bloqueig: bloqueigDesiderata_(ctx.cfg), departament: dep ? { nom: dep.nom, especialitats: dep.especialitats, cap: dep.cap } : null,
    assignacions: assignacionsEsp_(esp), professorat: req.lleuger ? undefined : professoratHores_().map((p) => ({ id: p.id, nom: p.nom, especialitat: p.especialitat, hores_lectives: p.hores_lectives, jornada: p.jornada })),
    dades: dades, observacions: fet.observacions || '', data: fet.data || '', desat_per: fet.desat_per || '', altres: horesAltresEsps_(esp), tutories: horesTutoria_(), claus_tutoria: Object.keys(clausTutoria_()) };
}
// PAS 91 · Tutoria: claus de desiderata (id_matèria|hores) de les files de Tutoria del Currículum, i hores de tutoria de cada
// docent segons Currículum › Assignacions (el tutor/a de cada grup, que es posa a Càrrecs › Tutories). Compten com a hores
// de l'especialitat del docent, sigui quina sigui l'especialitat de la fila.
function clausTutoria_() {
  const o = {}; llegeix_(FULL.curg).forEach((r) => { if (/^tutoria/i.test(String(r.materia || '').trim())) o[(r.id_materia || (r.nivell + '·' + r.materia)) + '|' + numCur_(r.hores)] = 1; });
  return o;
}
function horesTutoria_() {
  const AL = aliesSubstitucio_(), perNom = {}, o = {}; professoratHores_().forEach((p) => { perNom[normNom_(p.nom)] = p.id; });
  llegeix_(FULL.curg).forEach((r) => { if (!r.professor || !/^tutoria/i.test(String(r.materia || '').trim())) return; const n = AL[r.professor] ? AL[r.professor].nom : r.professor, id = perNom[normNom_(n)], h = numCur_(r.hores);
    if (id && h) o[id] = Math.round(((o[id] || 0) + h) * 100) / 100; });
  return o;
}
// PAS 90 · Hores que cada docent té a la desiderata desada de les ALTRES especialitats: {id_professor: [{especialitat, hores}]}
// PAS 91: la Tutoria no compta com a «altres especialitats» (compta a l'especialitat del docent: vegeu horesTutoria_)
// PAS 91b: només les assignacions que encara són d'aquella especialitat (no les desades que ja no hi són) i agrupades per
// l'especialitat de la MATÈRIA (una matèria de Tecnologia cedida a Física i Química és «Tecnologia»). especialitat '' = la del docent.
function horesAltresEsps_(esp) {
  const o = {}, tut = clausTutoria_(), EM = espMateries_();
  llegeix_(FULL.des).forEach((r) => { if (!r.especialitat || r.especialitat === esp) return; let d = {}; try { d = JSON.parse(r.dades || '{}') || {}; } catch (e) { d = {}; }
    const valides = {}; assignacionsEsp_(r.especialitat, EM).forEach((a) => { valides[a.clau] = a; });
    Object.keys(d).forEach((clau) => { const a = valides[clau]; if (tut[clau] || !a) return; const h = a.hores; (Array.isArray(d[clau]) ? d[clau] : []).forEach((x) => { const g = Number(x.grups) || 0; if (!x.prof || !g || !h) return;
      const em = a.esp_materia, l = o[x.prof] = o[x.prof] || [], e = l.filter((y) => y.especialitat === em)[0]; if (e) e.hores += g * h; else l.push({ especialitat: em, hores: g * h }); }); }); });
  Object.keys(o).forEach((k) => o[k].forEach((x) => { x.hores = Math.round(x.hores * 100) / 100; }));
  return o;
}
function desiderataDesa_(ctx, req) {
  if (!pot_(ctx, 'desiderata', 'edicio')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  if (bloqueigDesiderata_(ctx.cfg).bloquejada && !pot_(ctx, 'desiderata', 'admin')) return { ok: false, error: 'desiderata_bloquejada' };
  const esp = String(req.especialitat || '');
  if (desiderataEsps_(ctx).indexOf(esp) < 0) return { ok: false, error: 'sense_permis' };
  const valides = {}; assignacionsEsp_(esp).forEach((a) => { valides[a.clau] = a; });
  const profs = {}; professoratHores_().forEach((p) => { profs[p.id] = 1; });
  const net = {}, d = req.dades || {};
  Object.keys(d).forEach((k) => {
    if (!valides[k] || !Array.isArray(d[k])) return;
    const ll = d[k].map((x) => ({ prof: String(x.prof || ''), grups: Math.max(0, Math.round(Number(x.grups) || 0)) })).filter((x) => profs[x.prof] && x.grups > 0);
    if (ll.length) net[k] = ll;
  });
  const obs = String(req.observacions || '').slice(0, 5000), ara = ara_();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = assegura_(FULL.des), vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_);
    const fila = [esp, JSON.stringify(net), obs, ara, ctx.email];
    let i = vals.findIndex((r, j) => j > 0 && String(r[cap.indexOf('especialitat')]) === esp);
    if (i > 0) sh.getRange(i + 1, 1, 1, fila.length).setValues([fila]); else sh.appendRow(fila);
    historial_(ctx.email, 'desiderata', FULL.des, esp, Object.keys(net).length + ' assignacions');
    return { ok: true, data: ara, desat_per: ctx.email, dades: net };
  } finally { lock.releaseLock(); }
}
// Resum de totes les especialitats (admin): hores a assignar, assignades, pendents i docents amb hores que no quadren
function desiderataAnalisi_(ctx) {
  if (!pot_(ctx, 'desiderata', 'admin')) return { ok: false, error: 'sense_permis' };
  const desats = {}; llegeix_(FULL.des).forEach((r) => { let d = {}; try { d = JSON.parse(r.dades || '{}'); } catch (e) { d = {}; } desats[r.especialitat] = { d: d, data: r.data, per: r.desat_per, obs: r.observacions || '' }; });
  const profs = professoratHores_(), perProf = {}, deps = departaments_();
  const files = desiderataEsps_(ctx).map((e) => {
    const as = assignacionsEsp_(e), D = desats[e] || { d: {} };
    const total = as.reduce((t, a) => t + a.grups * a.hores, 0);
    let fetes = 0, sobre = [];
    as.forEach((a) => { const ll = D.d[a.clau] || []; const g = ll.reduce((t, x) => t + x.grups, 0); fetes += Math.min(g, a.grups) * a.hores; if (g > a.grups) sobre.push(a.nivell + ' ' + a.materia); ll.forEach((x) => { perProf[x.prof] = (perProf[x.prof] || 0) + x.grups * a.hores; }); });
    const dep = deps.filter((d) => d.especialitats.indexOf(e) >= 0)[0];
    return { especialitat: e, departament: dep ? dep.nom : '', a_assignar: total, assignades: fetes, pendents: Math.round((total - fetes) * 100) / 100, sobreassignades: sobre, data: D.data || '', desat_per: D.per || '', te_obs: !!D.obs, docents: profs.filter((p) => p.especialitat === e).length };
  }).filter((f) => f.a_assignar > 0 || f.data);
  // Docents de les especialitats amb desiderata desada (o amb grups assignats) amb hores que no quadren amb les lectives amb alumnat
  const incoherents = profs.filter((p) => desats[p.especialitat] || perProf[p.id] !== undefined)
    .map((p) => ({ nom: p.nom, especialitat: p.especialitat, lectives: p.hores_lectives === '' ? 0 : Number(p.hores_lectives), assignades: Math.round((perProf[p.id] || 0) * 100) / 100 }))
    .filter((p) => Math.abs(p.lectives - p.assignades) > 0.01);
  return { ok: true, especialitats: files, docents: incoherents };
}
// ================================================================== PAS 47 · GENERADOR D'HORARIS (fase 0)
// Execució manual: exporta en un JSON (format «horaris-dades» v1) el que el generador d'horaris necessita de GESTIO:
// grups-classe de cada nivell, docents (codi, nom, especialitat, jornada, hores lectives), assignacions (Currículum ›
// Assignacions, amb els grups-classe de cada grup i la codocència) i la desiderata desada. El desa a config › carpeta_horaris.
// PAS 48 · Marc horari (PLANIFICADOR): el mateix format que generador-horaris/dades/marc_horari.json
const DIES_SETMANA = ['dilluns', 'dimarts', 'dimecres', 'dijous', 'divendres'];
const MARC_PER_DEFECTE = { dies: DIES_SETMANA.slice(), franges: [
  { id: 'F1', inici: '08:00', fi: '09:00' }, { id: 'F2', inici: '09:00', fi: '10:00' }, { id: 'F3', inici: '10:00', fi: '11:00' },
  { id: 'E1', inici: '11:00', fi: '11:30', esbarjo: true }, { id: 'F4', inici: '11:30', fi: '12:30' }, { id: 'F5', inici: '12:30', fi: '13:30' },
  { id: 'E2', inici: '13:30', fi: '13:45', esbarjo: true }, { id: 'F6', inici: '13:45', fi: '14:45' }], no_lectives: {}, reunions: [] };
function marcHorari_(cfg) {
  try { const m = JSON.parse(String((cfg || llegeixConfig_()).horaris_marc || '')); if (m && Array.isArray(m.franges)) return Object.assign(m, { no_lectives: {}, reunions: [] }); } catch (e) { /* per defecte */ }
  return JSON.parse(JSON.stringify(MARC_PER_DEFECTE));
}
// Comprova el marc: dies, franges (HH:MM, ordenades i sense encavalcar-se, identificadors únics), no lectives i reunions
function validaMarc_(m) {
  const err = [], hm = (t) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(t)) ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) : null);
  if (!m || !Array.isArray(m.dies) || !m.dies.length || m.dies.some((d) => DIES_SETMANA.indexOf(d) < 0)) err.push('Cal triar almenys un dia (de dilluns a divendres).');
  const fr = Array.isArray(m && m.franges) ? m.franges : [], ids = {};
  if (!fr.some((f) => !f.esbarjo)) err.push('Cal almenys una franja lectiva.');
  let ant = -1;
  fr.forEach((f, i) => {
    const a = hm(f.inici), b = hm(f.fi);
    if (!/^[A-Z][A-Z0-9]{0,3}$/.test(String(f.id || ''))) err.push('Franja ' + (i + 1) + ': identificador no vàlid.');
    if (ids[f.id]) err.push('Franja ' + f.id + ' repetida.'); ids[f.id] = 1;
    if (a === null || b === null) err.push('Franja ' + (f.id || i + 1) + ': hores no vàlides (HH:MM).');
    else { if (a >= b) err.push('Franja ' + f.id + ': l\'hora d\'inici ha de ser abans de la de final.'); if (a < ant) err.push('Franja ' + f.id + ': comença abans que acabi l\'anterior.'); ant = b; }
  });
  const nivells = NIVELLS_ESO.concat(NIVELLS_BAT);
  Object.keys((m && m.no_lectives) || {}).forEach((n) => {
    if (n.charAt(0) === '_') return;
    if (nivells.indexOf(n) < 0) err.push('Franges no lectives: nivell desconegut «' + n + '».');
    (m.no_lectives[n] || []).forEach((x) => { const p = String(x).split(' '); if (DIES_SETMANA.indexOf(p[0]) < 0 || !ids[p[1]]) err.push('Franja no lectiva no vàlida: ' + n + ' · ' + x + '.'); });
  });
  ((m && m.reunions) || []).forEach((r) => { if (!String(r.nom || '').trim() || DIES_SETMANA.indexOf(r.dia) < 0 || !ids[r.franja]) err.push('Reunió no vàlida: ' + (r.nom || '(sense nom)') + '.'); });
  return err;
}
// PAS 49 · Aules i Regles i blocs (PLANIFICADOR). Mateix format que generador-horaris/dades/aules.json i regles.json
const TIPUS_AULA = ['ordinaria', 'laboratori', 'informatica', 'idiomes', 'musica', 'gimnas', 'taller', 'dibuix', 'desdoblament', 'altres'];   // PAS 50: + idiomes; plàstica → dibuix
// PAS 69: pati lliure (guàrdia d'esbarjo sense ocupació al costat), màxim d'ocupació diària i de permanència setmanal (0 = sense)
const REGLES_PER_DEFECTE = { blocs_parallels: [], toves: { max_hores_seguides_materia: 2, repartir_en_dies_diferents: true, minimitzar_forats_docents: true, respectar_desiderata: true,
  pati_lliure: true, max_ocupacio_diaria: 6, max_permanencia_setmanal: 30, mates_pati: false, mates_pati_ultima: false,   // PAS 94
  max_forats_actiu: false, max_forats: 2, max_permanencia_actiu: false, max_permanencia: 25,   // PAS 102: obligatòries opcionals
  mitja_hora_descans_actiu: false,   // PAS 176: mitja hora de descans (obligatòria si està activa)
  classe_cada_dia_sencera: true, classe_cada_dia_tots: true,   // PAS 177: classe amb alumnat cada dia (obligatòries si estan actives)
  evitar_no_preferents: true,   // PAS 104: caselles no preferents del professorat (regla tova)
  pesos: { forats: 3, seguides: 5, dies: 4, desiderata: 2, aula_alternativa: 2, aula_qualsevol: 4, pati: 3, max_diaria: 3, permanencia: 2, no_preferent: 3 } } };
const baseMateria_ = (m) => String(m || '').replace(/^Optativa:\s*/, '').split(' (')[0].trim();
// PAS 50: aules + conjunts d'aules alternatives ({id: 'C1', nom, aules: [codis]}); l'aula de cada matèria va a Sessions lectives
function aulesHoraris_(cfg) {
  try {
    const a = JSON.parse(String((cfg || llegeixConfig_()).horaris_aules || ''));
    if (a && Array.isArray(a.aules)) return { aules: a.aules.map((x) => Object.assign({}, x, { tipus: x.tipus === 'plastica' ? 'dibuix' : x.tipus })), conjunts: Array.isArray(a.conjunts) ? a.conjunts : [] };
  } catch (e) { /* buides */ }
  return { aules: [], conjunts: [] };
}
function reglesHoraris_(cfg) {
  try { const r = JSON.parse(String((cfg || llegeixConfig_()).horaris_regles || '')); if (r && Array.isArray(r.blocs_parallels)) return { blocs_parallels: r.blocs_parallels, toves: Object.assign({}, REGLES_PER_DEFECTE.toves, r.toves || {}, { pesos: Object.assign({}, REGLES_PER_DEFECTE.toves.pesos, (r.toves || {}).pesos || {}) }) }; } catch (e) { /* per defecte */ }
  return JSON.parse(JSON.stringify(REGLES_PER_DEFECTE));
}
// Matèries del currículum amb el que cal per planificar: hores per grup, grups (segons els grups-classe) i si són grups units
function materiesHoraris_(cfg) {
  const GN = grupsNivell_(cfg);
  return llegeix_(FULL.cur).filter((m) => m.materia && m.nivell).map((m) => {
    const GM = grupsMateria_(m, GN), d = Math.max(1, Math.round(numCur_(m.docents)) || 1), h = numCur_(m.hores_a) + numCur_(m.hores_b);
    return { nivell: m.nivell, materia: m.materia, base: baseMateria_(m.materia), hores: h, hores_a: numCur_(m.hores_a), hores_b: numCur_(m.hores_b), grups: GM.length, grups_classe: GM.map((g) => g.lletres),  docents: d, units: GM.some((g) => g.lletres.length > 1), hores_setmana: h * GM.length };
  });
}
// PAS 50 · Sessions lectives (una per assignació: matèria, grup, professor/a, hores) i restriccions del professorat
const posicionsValides_ = (marc) => { const o = {}; (marc.franges || []).filter((f) => !f.esbarjo).forEach((f) => (marc.dies || []).forEach((d) => { o[d + ' ' + f.id] = 1; })); return o; };
const llistaPos_ = (x) => (Array.isArray(x) ? x : String(x || '').split('|')).map((p) => String(p).trim()).filter(Boolean);
// PAS 54 · Cada assignació (matèria × grup) es pot partir en PARTS: cada part la fa un grup-classe o un subgrup, amb les
// seves hores, distribució, aula preferent, alternatives i graella. Exemple: Anglès 1r ESO A (4 h) = 2 h amb 1r ESO A +
// 1 h amb 1ESOA-G1 + 1 h amb 1ESOA-G2. Les parts que s'han de fer alhora (en aules diferents) són als BLOCS SIMULTANIS.
function partsPerDefecte_(r, h, d) {
  return [{ id: 'P1', grup: '', hores: h, distribucio: h > 0 && h === Math.round(h) ? '1'.repeat(h) : '', aula: String(d.aula || ''), conjunt: String(d.conjunt || ''), fixes: llistaPos_(d.fixes), prohibides: llistaPos_(d.prohibides) }];
}
function sessionsHoraris_(cfg) {
  cfg = cfg || llegeixConfig_();
  const desat = {}; const sh = SpreadsheetApp.getActive().getSheetByName(FULL.hses);
  if (sh && sh.getLastRow() > 1) llegeix_(FULL.hses).forEach((r) => { desat[r.id_assignacio] = r; });
  const GN = grupsNivell_(cfg), mats = {}; llegeix_(FULL.cur).forEach((m) => { mats[m.id_materia] = m; });
  const ss = llegeix_(FULL.curg).filter((r) => r.id_assignacio).map((r) => {
    const d = desat[r.id_assignacio] || {}, h = numCur_(r.hores), m = mats[r.id_materia] || {};
    const multi = esMultinivell_(r.materia, r.nivell, r.grup);   // PAS 57/59: atenció individual, ESO-BAT o grup X
    const GM = m.nivell && !multi ? grupsMateria_(m, GN) : [], g = GM[(Number(r.num_grup) || 1) - 1], classes = g ? g.lletres.map((x) => r.nivell + ' ' + x) : [];
    let parts = null; try { parts = JSON.parse(String(d.parts || '')); } catch (e) { parts = null; }
    if (!Array.isArray(parts) || !parts.length) {
      parts = partsPerDefecte_(r, h, d);
      if (d.distribucio && String(d.distribucio).split('').reduce((t, x) => t + (Number(x) || 0), 0) === h) parts[0].distribucio = String(d.distribucio);
      if (g && g.subgrup) parts[0].grup = g.subgrup;   // PAS 112: el Currículum diu el subgrup → «La fa» és el subgrup
      else if (classes.length === 1) parts[0].grup = classes[0];   // una matèria d'un sol grup-classe: la fa el grup-classe
    } else if (g && g.subgrup && parts.length === 1 && !String(parts[0].grup || '')) parts[0].grup = g.subgrup;   // PAS 112
    parts = parts.map((p, i) => ({ id: String(p.id || 'P' + (i + 1)), grup: String(p.grup || ''), hores: numCur_(p.hores), distribucio: String(p.distribucio || ''), aula: String(p.aula || ''), conjunt: String(p.conjunt || ''), fixes: llistaPos_(p.fixes), prohibides: llistaPos_(p.prohibides) }));
    if (multi) parts = parts.map((x) => Object.assign(x, { grup: '' }));
    return { id: r.id_assignacio, nivell: r.nivell, materia: r.materia, grup: r.grup, classes: classes, multinivell: multi, subgrup_curriculum: g && g.subgrup ? g.subgrup : '', id_materia: r.id_materia || '', num_grup: Number(r.num_grup) || 1, hores: h, especialitat: r.especialitat || '', professor: r.professor || '', parts: parts, suport: norm_(r.suport) === 'si' };
  });
  const o = NIVELLS_ESO.concat(NIVELLS_BAT);
  ss.sort((a, b) => (o.indexOf(a.nivell) - o.indexOf(b.nivell)) || String(a.id_materia).localeCompare(String(b.id_materia)) || a.num_grup - b.num_grup || String(a.id).localeCompare(String(b.id)));
  // PAS 69 · Codocència (Docents a l'aula ≥ 2 i cada docent fa totes les hores): una sola sessió amb una sola configuració
  // (parts, distribució, aules…). La primera assignació la porta; les altres hi són «codo_de» (el motor les fa alhora).
  const perG = {}; ss.forEach((x) => { const m = mats[x.id_materia] || {}, tot = numCur_(m.hores_a) + numCur_(m.hores_b);
    if (x.id_materia && Math.round(numCur_(m.docents)) > 1 && Math.abs(x.hores - tot) < 0.01) (perG[x.id_materia + '#' + x.num_grup] = perG[x.id_materia + '#' + x.num_grup] || []).push(x); });
  Object.keys(perG).forEach((k) => { const ll = perG[k]; if (ll.length < 2) return;
    ll[0].codocents = ll.slice(1).map((x) => ({ id: x.id, professor: x.professor }));
    ll.slice(1).forEach((x) => { x.codo_de = ll[0].id; x.parts = JSON.parse(JSON.stringify(ll[0].parts)); }); });
  // PAS 73 · Codocència de suport (trossejada): les assignacions amb una part de les hores d'un grup amb docents a l'aula ≥ 2
  // acompanyen la principal (la que té totes les hores): el motor les fa coincidir amb sessions de la principal
  const totsG = {}; ss.forEach((x) => { const m = mats[x.id_materia] || {}; if (x.id_materia && Math.round(numCur_(m.docents)) > 1) (totsG[x.id_materia + '#' + x.num_grup] = totsG[x.id_materia + '#' + x.num_grup] || []).push(x); });
  Object.keys(totsG).forEach((k) => { const ll = totsG[k], m = mats[ll[0].id_materia] || {}, tot = numCur_(m.hores_a) + numCur_(m.hores_b);
    const pl = ll.filter((x) => Math.abs(x.hores - tot) < 0.01), pa = ll.filter((x) => Math.abs(x.hores - tot) >= 0.01);
    if (pl.length && pa.length) pa.forEach((x) => { x.acompanya = pl[0].id; x.acompanya_prof = pl[0].professor || ''; }); });
  // PAS 92 · Suport a l'aula d'un sol grup (fila del Currículum amb «Suport a l'aula» = sí): va amb la part principal del grup
  // (la fila sense suport amb més hores), a la mateixa hora; no ocupa el grup-classe
  const perGS = {}; ss.forEach((x) => { if (x.id_materia) (perGS[x.id_materia + '#' + x.num_grup] = perGS[x.id_materia + '#' + x.num_grup] || []).push(x); });
  Object.keys(perGS).forEach((k) => { const ll = perGS[k], sup = ll.filter((x) => x.suport), pr = ll.filter((x) => !x.suport).sort((a, b) => b.hores - a.hores)[0];
    if (!sup.length || !pr) return;
    sup.forEach((x) => { x.acompanya = pr.id; x.acompanya_prof = pr.professor || ''; x.parts = x.parts.map((p) => Object.assign(p, { grup: '' })); }); });
  return ss;
}
// PAS 54 · Subgrups: tot conjunt d'alumnes d'un nivell que no coincideix amb cap grup-classe. Tipus: diversitat (Català,
// Castellà, Matemàtiques fora del grup-classe), hores_b (meitat d'un grup-classe), optativa (alumnat de tots els grups-classe
// del nivell) o altres. Cada subgrup té el nom i la clau de Clickedu i els grups-classe d'on surt l'alumnat.
// config › horaris_subgrups = {classes: {"1r ESO A": {nom, clau}}, subgrups: [{id S1, nivell, nom, clau, tipus, grups: [lletra]}],
//   blocs: [{id B1, nivell, nom, tipus, parts: ["ASG-00039#P2"], mateix_dia: "etiqueta"}]}
// PAS 76 · «itinerari»: part d'un grup-classe amb alumnat d'una modalitat (p. ex. 1r BAT B · Científic i · Humanístic). Les
// classes d'un itinerari no ocupen els altres itineraris del grup: el motor les pot posar alhora, lliurement. Els altres subgrups
// poden dir de quins itineraris surt l'alumnat («itineraris»: ids); sense, de tots.
const TIPUS_SUBGRUP = ['diversitat', 'hores_b', 'optativa', 'altres', 'itinerari'];
// PAS 111 · Fase 1 del catàleg únic: els subgrups són al full «subgrups» (una fila per subgrup, ids S1, S2… iguals que abans,
// de manera que les parts de les sessions i els blocs no canvien). Els grups-classe (nom i clau de Clickedu), els blocs i
// «en dies diferents» continuen a config › horaris_subgrups. Si el full encara no té cap subgrup, es llegeixen de la
// configuració antiga (sense migrar): el primer «Desa» del planificador (o configuraSubgrups_) els passa al full.
const separa_ = (v) => String(v == null ? '' : v).split(/[|,]/).map((x) => x.trim()).filter(Boolean);
function subgrupsCatalegFull_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.subg);
  if (!sh || sh.getLastRow() < 2) return null;
  return llegeixFull_(sh).filter((x) => String(x.id_subgrup || '').trim()).map((x) => ({ id: String(x.id_subgrup).trim(), nivell: String(x.nivell || ''), nom: String(x.nom || ''),
    clau: String(x.clau_clickedu || ''), tipus: TIPUS_SUBGRUP.indexOf(String(x.tipus)) >= 0 ? String(x.tipus) : 'altres', grups: separa_(x.grups_classe), itineraris: separa_(x.itineraris) }));
}
function subgrupsHoraris_(cfg) {
  let r = {}; try { r = JSON.parse(String((cfg || llegeixConfig_()).horaris_subgrups || '')) || {}; } catch (e) { r = {}; }
  const ful = subgrupsCatalegFull_();
  return { classes: r.classes && typeof r.classes === 'object' ? r.classes : {}, subgrups: ful || (Array.isArray(r.subgrups) ? r.subgrups : []), blocs: Array.isArray(r.blocs) ? r.blocs : [],
    dies_diferents: Array.isArray(r.dies_diferents) ? r.dies_diferents : [],   // PAS 69
    font_subgrups: ful ? 'full' : (Array.isArray(r.subgrups) && r.subgrups.length ? 'config' : 'buit') };   // PAS 111
}
// PAS 111 · Escriu tot el catàleg (els que no hi són s'esborren): el full sempre és la llista sencera, en l'ordre del planificador
function escriuSubgrups_(llista, email) {
  const sh = assegura_(FULL.subg), cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(norm_), ara = ara_();
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, cap.length).clearContent();
  const files = llista.map((x) => cap.map((k) => k === 'id_subgrup' ? x.id : k === 'nivell' ? x.nivell : k === 'nom' ? x.nom : k === 'clau_clickedu' ? x.clau : k === 'tipus' ? x.tipus
    : k === 'grups_classe' ? (x.grups || []).join('|') : k === 'itineraris' ? (x.itineraris || []).join('|') : k === 'data' ? ara : k === 'desat_per' ? email : ''));
  if (files.length) sh.getRange(2, 1, files.length, cap.length).setValues(files);
  SGN_ = null;   // PAS 112
}
// PAS 111 · Migració (s'executa sola amb el primer «Desa» o des de l'editor d'Apps Script): config → full «subgrups»
function configuraSubgrups_() {
  const cfg = llegeixConfig_(); let r = {}; try { r = JSON.parse(String(cfg.horaris_subgrups || '')) || {}; } catch (e) { r = {}; }
  if (subgrupsCatalegFull_()) return 'El full «subgrups» ja té el catàleg: no cal migrar.';
  const ll = Array.isArray(r.subgrups) ? r.subgrups : [];
  escriuSubgrups_(ll, 'migracio');
  delete r.subgrups; posaConfig_('horaris_subgrups', JSON.stringify(r));
  historial_('migracio', 'subgrups_migra', FULL.subg, '', ll.length + ' subgrups de config › horaris_subgrups al full «subgrups»');
  return ll.length + ' subgrups migrats al full «subgrups».';
}
function migraSubgrups() { invalidaCtx_(); const t = configuraSubgrups_(); Logger.log(t); return t; }   // per executar des de l'editor
const codiSeg_ = (ll, pre) => { let mx = 0; ll.forEach((x) => { const m = new RegExp('^' + pre + '(\\d+)$').exec(String(x.id || '')); if (m) mx = Math.max(mx, Number(m[1])); }); const vist = {};
  return (x) => { let id = String(x.id || ''); if (!new RegExp('^' + pre + '\\d+$').test(id) || vist[id]) id = pre + (++mx); vist[id] = 1; return id; }; };
// PAS 67 · Diversitat i hores B: cada grup-classe del bloc ha de tenir alguna sessió només seva (el grup-classe sencer o un
// subgrup que només surt d'ell); si no, part de l'alumnat es quedaria sense classe durant el bloc. És un error.
function cobertura_(b, ses, sg) {
  if (b.tipus !== 'diversitat' && b.tipus !== 'hores_b') return [];
  const totes = {}, propies = {};
  b.parts.forEach((k) => { const x = ses[k]; if (!x) return; const g = x.p.grup, s = sg[g];
    const cls = s ? (s.grups || []).map((l) => s.nivell + ' ' + l) : (g ? [g] : (x.a.classes || []));
    cls.forEach((c) => { totes[c] = 1; }); if (cls.length === 1) propies[cls[0]] = 1; });
  return Object.keys(totes).filter((c) => !propies[c]).map((c) => 'l\'alumnat de ' + c + ' que no és a cap subgrup es quedaria sense classe (cal una sessió només de ' + c + ').');
}
// PAS 112 · Subgrups que fa servir el Currículum: {id: ['1r BAT · Matemàtiques CCSS', …]}
function usosSubgrupsCurriculum_() {
  const o = {}, SG = subgrupsNivell_();
  llegeix_(FULL.cur).forEach((m) => { const SGL = SG[m.nivell] || [];
    String(m.grups_classe || '').split(/[,;]+/).forEach((it) => { const sg = sgPerNom_(SGL, it); if (!sg) return; const t = m.nivell + ' · ' + m.materia;
      o[sg.id] = o[sg.id] || []; if (o[sg.id].indexOf(t) < 0) o[sg.id].push(t); }); });
  return o;
}
// Subgrups per nivell per al client del Currículum (nom i grups-classe)
function subgrupsClient_() { const o = {}, SG = subgrupsNivell_(); Object.keys(SG).forEach((n) => { o[n] = SG[n].map((x) => ({ id: x.id, nom: x.nom, tipus: x.tipus, grups: x.grups || [] })); }); return o; }
// PAS 112 · Canvi de nom d'un subgrup: al Currículum (element de «Grups-classe/Subgrup») i al nom del grup de les assignacions
function renomenaSubgrupsCurriculum_(renoms, email) {
  const MM = MODULS.curriculum, sh = fullModul_(MM, campsDe_('curriculum', true));
  if (sh.getLastRow() < 2) return;
  const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_), cc = cap.indexOf('grups_classe'), cn = cap.indexOf('nivell');
  if (cc < 0 || cn < 0) return;
  let n = 0;
  for (let i = 1; i < vals.length; i++) {
    const its = String(vals[i][cc] == null ? '' : vals[i][cc]).split(/[,;]+/).map((x) => x.trim()).filter(Boolean); let canvi = false;
    const nous = its.map((it) => { const r = renoms.filter((x) => x.nivell === String(vals[i][cn]) && normSg_(x.vell) === normSg_(it))[0]; if (r) { canvi = true; return r.nou; } return it; });
    if (canvi) { vals[i][cc] = nous.join(', '); n++; }
  }
  if (n) sh.getRange(2, cc + 1, vals.length - 1, 1).setValues(vals.slice(1).map((r) => [r[cc]]));
  const MG = MODULS.curriculum_grups, sg = fullModul_(MG, campsDe_('curriculum_grups', true));
  if (sg.getLastRow() > 1) {
    const vg = sg.getDataRange().getValues(), cg = vg[0].map(norm_), kg = cg.indexOf('grup'), kn = cg.indexOf('nivell'); let m = 0;
    if (kg >= 0 && kn >= 0) {
      for (let i = 1; i < vg.length; i++) { const g = String(vg[i][kg] || ''), r = renoms.filter((x) => x.nivell === String(vg[i][kn]) && (g === x.vell || g.indexOf(x.vell + ' ') === 0))[0];
        if (r) { vg[i][kg] = r.nou + g.slice(r.vell.length); m++; } }
      if (m) sg.getRange(2, kg + 1, vg.length - 1, 1).setValues(vg.slice(1).map((r) => [r[kg]]));
    }
  }
  historial_(email, 'subgrups_renom', MM.full, '', renoms.map((x) => x.nivell + ' ' + x.vell + ' → ' + x.nou).join('; '));
}
// PAS 112 · Migració (Currículum › Grups i distribució › «Subgrups del planificador»): cada grup d'una matèria que al
// planificador fa SENCER un subgrup (una sola part i el mateix subgrup a totes les seves assignacions) i que surt dels
// mateixos grups-classe que el subgrup passa a dir el nom del subgrup a «Grups-classe/Subgrup». Les assignacions conserven
// el número de grup (i el professor/a) i prenen el nom del subgrup. Amb «prova» només diu què canviaria. És idempotent.
function curriculumSubgrupsMigra_(ctx, req) {
  if (!pot_(ctx, 'curriculum', 'edicio') || !pot_(ctx, 'horaris', 'edicio')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const cfg = ctx.cfg || llegeixConfig_(), GN = grupsNivell_(cfg), sgId = {}; subgrupsHoraris_(cfg).subgrups.forEach((x) => { sgId[x.id] = x; });
    const perGrup = {}; sessionsHoraris_(cfg).forEach((a) => { if (!a.id_materia || a.multinivell || a.suport || a.codo_de || a.acompanya) return; (perGrup[a.id_materia + '#' + a.num_grup] = perGrup[a.id_materia + '#' + a.num_grup] || []).push(a); });
    const MM = MODULS.curriculum, sh = fullModul_(MM, campsDe_('curriculum', true));
    if (sh.getLastRow() < 2) return { ok: true, prova: !!req.prova, canvis: [], avisos: [] };
    const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_), cc = cap.indexOf('grups_classe');
    if (cc < 0) return { ok: false, error: 'falta_configura' };
    const canvis = [], avisos = [];
    for (let i = 1; i < vals.length; i++) {
      const m = {}; cap.forEach((k, j) => { if (k) m[k] = vals[i][j]; });
      if (!m.nivell || !m.materia || m.nivell === NIVELL_MULTI || grupsX_(m)) continue;
      const GM = grupsMateria_(m, GN); let toca = false;
      const items = GM.map((g, j) => { if (g.subgrup) return g.nom_subgrup;
        const ll = perGrup[m[MM.id] + '#' + (j + 1)] || [], qui = ll.map((a) => (a.parts.length === 1 ? String(a.parts[0].grup || '') : '#'));
        const s = ll.length && qui.every((x) => x === qui[0]) ? sgId[qui[0]] : null;
        if (s && s.nivell === m.nivell) {
          if ((s.grups || []).slice().sort().join('|') === g.lletres.slice().sort().join('|')) { toca = true; return s.nom; }
          avisos.push(m.nivell + ' · ' + m.materia + ' · ' + g.nom + ': la fa el subgrup «' + s.nom + '» (' + (s.grups || []).join('+') + '), però el Currículum diu ' + g.lletres.join('+') + '. No es canvia.');
        }
        return g.lletres.join('+'); });
      if (toca) canvis.push({ fila: i, m: m, abans: String(m.grups_classe || ''), despres: items.join(', ') });
    }
    const resum = canvis.map((c) => c.m.nivell + ' · ' + c.m.materia + ': «' + (c.abans || 'tots, separats') + '» → «' + c.despres + '»');
    if (req.prova || !canvis.length) return { ok: true, prova: !!req.prova, canvis: resum, avisos: avisos };
    canvis.forEach((c) => { vals[c.fila][cc] = c.despres; });
    sh.getRange(2, cc + 1, vals.length - 1, 1).setValues(vals.slice(1).map((r) => [r[cc]]));
    // Nom dels grups de les assignacions (el mateix que faria «Genera els grups»)
    const nomDe = {}; canvis.forEach((c) => { grupsMateria_(Object.assign({}, c.m, { grups_classe: c.despres }), GN).forEach((g, j) => { nomDe[c.m[MM.id] + '#' + (j + 1)] = g.nom; }); });
    const MG = MODULS.curriculum_grups, sg = fullModul_(MG, campsDe_('curriculum_grups', true));
    let n = 0;
    if (sg.getLastRow() > 1) {
      const vg = sg.getDataRange().getValues(), cg = vg[0].map(norm_), ki = cg.indexOf('id_materia'), kn = cg.indexOf('num_grup'), kg = cg.indexOf('grup');
      if (ki >= 0 && kn >= 0 && kg >= 0) {
        for (let i = 1; i < vg.length; i++) { const nom = nomDe[vg[i][ki] + '#' + (Number(vg[i][kn]) || 1)]; if (nom && String(vg[i][kg]) !== nom) { vg[i][kg] = nom; n++; } }
        if (n) sg.getRange(2, kg + 1, vg.length - 1, 1).setValues(vg.slice(1).map((r) => [r[kg]]));
      }
    }
    historial_(ctx.email, 'subgrups_curriculum', MM.full, '', resum.join('; ').slice(0, 45000));
    marcaVersio_('curriculum', ctx.email); if (n) marcaVersio_('curriculum_grups', ctx.email);
    return { ok: true, canvis: resum, avisos: avisos, grups_renomenats: n };
  } finally { lock.releaseLock(); }
}
// PAS 113 · Catàleg (Currículum › Subgrups): valida els grups-classe (nom i clau de Clickedu) i els subgrups que arriben del client
function validaCatalegSubgrups_(q, cfg, err) {
  const GN = grupsNivell_(cfg), nivells = NIVELLS_ESO.concat(NIVELLS_BAT);
  const totesClasses = {}; Object.keys(GN).forEach((n) => GN[n].forEach((g) => { totesClasses[g] = n; }));
  const claus = {}, clau = (k, qui) => { if (!k) return; if (claus[k]) err.push('Clau de Clickedu ' + k + ' repetida (' + claus[k] + ' i ' + qui + ').'); claus[k] = qui; };
  const classes = {}; Object.keys(q.classes || {}).forEach((g) => { if (!totesClasses[g]) return; const x = q.classes[g] || {}; const o = { nom: String(x.nom || '').trim().slice(0, 40), clau: String(x.clau || '').trim().slice(0, 20) }; if (o.nom || o.clau) { classes[g] = o; clau(o.clau, g); } });
  const nouS = codiSeg_(q.subgrups || [], 'S'), noms = {};
  const subgrups = (q.subgrups || []).map((x) => { const niv = String(x.nivell || ''), L = (GN[niv] || []).map((g) => g.slice(niv.length).trim());
    return { id: nouS(x), _id: String(x.id || ''), nivell: niv, nom: String(x.nom || '').trim().slice(0, 40), clau: String(x.clau || '').trim().slice(0, 20), tipus: TIPUS_SUBGRUP.indexOf(x.tipus) >= 0 ? x.tipus : 'altres', grups: (x.grups || []).map(String).filter((g, i, a) => L.indexOf(g) >= 0 && a.indexOf(g) === i),
      itineraris: (Array.isArray(x.itineraris) ? x.itineraris : []).map(String).slice(0, 10) }; });
  // PAS 76 · Itineraris: d'un sol grup-classe; als altres subgrups, «itineraris» = ids d'itineraris del mateix nivell
  const nouId = {}; subgrups.forEach((x) => { if (x._id) nouId[x._id] = x.id; });
  const itin = {}; subgrups.forEach((x) => { if (x.tipus === 'itinerari') itin[x.id] = x; });
  subgrups.forEach((x) => { const nom = 'Subgrup ' + (x.nom || x.id);
    if (x.tipus === 'itinerari') { if (x.grups.length !== 1) err.push(nom + ': un itinerari és d\'un sol grup-classe.'); x.itineraris = []; }
    else x.itineraris = x.itineraris.map((i) => nouId[i] || i).filter((i, k, a) => itin[i] && itin[i].nivell === x.nivell && a.indexOf(i) === k);
    delete x._id; });
  Object.keys(itin).forEach((i) => { const x = itin[i], g = x.grups[0], germans = Object.keys(itin).filter((j) => itin[j].nivell === x.nivell && itin[j].grups[0] === g);
    if (germans.length < 2) err.push('Itinerari ' + (x.nom || x.id) + ': el grup-classe ' + x.nivell + ' ' + g + ' necessita almenys dos itineraris (p. ex. Científic i Humanístic).'); });
  subgrups.forEach((x) => { const nom = 'Subgrup ' + (x.nom || x.id);
    if (nivells.indexOf(x.nivell) < 0) err.push(nom + ': nivell no vàlid.');
    if (!x.nom) err.push('Subgrup ' + x.id + ': cal un nom (el de Clickedu).');
    if (noms[x.nivell + '|' + x.nom]) err.push(nom + ' repetit a ' + x.nivell + '.'); noms[x.nivell + '|' + x.nom] = 1;
    if (!x.grups.length) err.push(nom + ': cal marcar de quins grups-classe surt l\'alumnat.');
    clau(x.clau, x.nom); });
  return { classes: classes, subgrups: subgrups };
}
// PAS 113 · Els subgrups (qui) es defineixen al Currículum: Currículum › Subgrups desa el catàleg (full «subgrups») i el nom i la
// clau de Clickedu dels grups-classe. Els blocs simultanis i «en dies diferents» (quan) es queden al planificador.
// Un subgrup que fa servir el Currículum no es pot esborrar; si el feia servir alguna sessió del planificador («La fa»), la
// sessió es queda sense grup (cal tornar-lo a triar) i es diu quantes.
function curriculumSubgrupsDesa_(ctx, req) {
  if (!pot_(ctx, 'curriculum', 'edicio')) return { ok: false, error: 'sense_permis' };
  const cfg = ctx.cfg || llegeixConfig_(), err = [], q = req.subgrups || {};
  if (subgrupsHoraris_(cfg).font_subgrups === 'config') configuraSubgrups_();
  const SGv = subgrupsHoraris_(), V = validaCatalegSubgrups_(q, cfg, err), subgrups = V.subgrups, classes = V.classes;
  // PAS 112 · El Currículum fa servir els subgrups pel nom: no es poden esborrar (ni canviar de nivell) si el Currículum els fa
  // servir; si es canvia el nom, es canvia també al Currículum (Grups-classe/Subgrup i nom dels grups de les assignacions)
  const vells = {}; (SGv.subgrups || []).forEach((x) => { vells[x.id] = x; });
  const usos = usosSubgrupsCurriculum_(), nousSg = {}; subgrups.forEach((x) => { nousSg[x.id] = x; });
  const renoms = [];
  Object.keys(usos).forEach((id) => { const v = vells[id], n = nousSg[id]; if (!v) return;
    if (!n || n.nivell !== v.nivell) err.push('Subgrup ' + v.nom + ': el fa servir el Currículum (' + usos[id].slice(0, 3).join('; ') + (usos[id].length > 3 ? '…' : '') + '). Primer canvieu-ho a Currículum › Grups i distribució.');
    else if (normSg_(n.nom) !== normSg_(v.nom)) renoms.push({ nivell: v.nivell, vell: v.nom, nou: n.nom }); });
  if (err.length) return { ok: false, error: 'subgrups_invalids', errors: err.slice(0, 25) };
  escriuSubgrups_(subgrups, ctx.email);
  if (renoms.length) renomenaSubgrupsCurriculum_(renoms, ctx.email);   // PAS 112
  posaConfig_('horaris_subgrups', JSON.stringify({ classes: classes, blocs: SGv.blocs, dies_diferents: SGv.dies_diferents }));
  const fora = {}; (SGv.subgrups || []).forEach((x) => { if (!nousSg[x.id]) fora[x.id] = 1; });
  const netes = Object.keys(fora).length ? netejaPartsSubgrups_(fora, ctx.email) : 0;
  historial_(ctx.email, 'subgrups', FULL.subg, '', subgrups.length + ' subgrups' + (netes ? ' · ' + netes + ' sessions sense grup' : ''));
  return { ok: true, subgrups: { classes: classes, subgrups: subgrups, blocs: SGv.blocs, dies_diferents: SGv.dies_diferents }, sessions_sense_grup: netes };
}
// Sessions del planificador que feia un subgrup esborrat: la part es queda sense grup («La fa» buit)
function netejaPartsSubgrups_(fora, email) {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.hses); if (!sh || sh.getLastRow() < 2) return 0;
  const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_), cp = cap.indexOf('parts'); if (cp < 0) return 0;
  let n = 0;
  for (let i = 1; i < vals.length; i++) { let ps = null; try { ps = JSON.parse(String(vals[i][cp] || '')); } catch (e) { ps = null; } if (!Array.isArray(ps)) continue;
    let canvi = false; ps.forEach((p) => { if (p && fora[String(p.grup || '')]) { p.grup = ''; canvi = true; } }); if (canvi) { vals[i][cp] = JSON.stringify(ps); n++; } }
  if (n) sh.getRange(2, cp + 1, vals.length - 1, 1).setValues(vals.slice(1).map((r) => [r[cp]]));
  return n;
}
// Dades de Currículum › Subgrups (sessions només per comptar quantes en fa cada grup-classe i subgrup)
function curriculumSubgrupsDades_(ctx) {
  if (!pot_(ctx, 'curriculum', 'consulta')) return { ok: false, error: 'sense_permis' };
  const cfg = ctx.cfg || llegeixConfig_();
  return { ok: true, esquema: ESQUEMA, pot_desar: pot_(ctx, 'curriculum', 'edicio'), nivells: NIVELLS_ESO.concat(NIVELLS_BAT), grups_nivell: grupsNivell_(cfg),
    subgrups: subgrupsHoraris_(cfg), tipus_subgrup: TIPUS_SUBGRUP, usos_curriculum: usosSubgrupsCurriculum_(),
    sessions: sessionsHoraris_(cfg).map((a) => ({ id: a.id, nivell: a.nivell, materia: a.materia, grup: a.grup, codo_de: a.codo_de || '', parts: a.parts.map((p) => ({ id: p.id, grup: p.grup, hores: p.hores })) })) };
}
function horarisSubgrupsDesa_(ctx, req) {
  if (!pot_(ctx, 'horaris', 'edicio')) return { ok: false, error: 'sense_permis' };
  const cfg = ctx.cfg || llegeixConfig_(), err = [], q = req.subgrups || {};
  // PAS 113: els grups-classe (nom i clau) i els subgrups es desen a Currículum › Subgrups; aquí, només els blocs i «en dies diferents»
  if (subgrupsHoraris_(cfg).font_subgrups === 'config') configuraSubgrups_();
  const SGa = subgrupsHoraris_(), classes = SGa.classes, subgrups = SGa.subgrups;
  const sg = {}; subgrups.forEach((x) => { sg[x.id] = x; });
  // PAS 69b: les parts que encara no s'han desat (p. ex. una sessió partida amb ✂ i posada en un bloc en el mateix «Desa»)
  // es validen tal com són a la pantalla: el client les envia a «parts»
  const ses = {}; sessionsHoraris_(cfg).forEach((a) => { const nou = req.parts && Array.isArray(req.parts[a.id]) ? req.parts[a.id] : null;
    (nou ? nou.map((p, i) => ({ id: String(p.id || 'P' + (i + 1)), grup: String(p.grup || ''), hores: numCur_(p.hores) })) : a.parts).forEach((p) => { ses[a.id + '#' + p.id] = { a: a, p: p }; }); });
  const nouB = codiSeg_(q.blocs || [], 'B');
  const blocs = (q.blocs || []).map((b) => ({ id: nouB(b), nivell: String(b.nivell || ''), nom: String(b.nom || '').trim().slice(0, 60), tipus: TIPUS_SUBGRUP.indexOf(b.tipus) >= 0 ? b.tipus : 'altres',
    parts: (b.parts || []).map(String).filter((k, i, a) => a.indexOf(k) === i), mateix_dia: String(b.mateix_dia || '').trim().slice(0, 40),
    // PAS 67: hores que coincideixen (en blanc = totes les de les sessions, que han de ser iguals) i la seva distribució
    hores: Number(b.hores) > 0 ? Math.round(Number(b.hores)) : '', distribucio: /^[1-9]+$/.test(String(b.distribucio || '')) ? String(b.distribucio) : '' }));
  const usada = {};
  blocs.forEach((b) => { const nom = 'Bloc ' + (b.nom || b.id);
    if (b.parts.length < 2) err.push(nom + ': calen almenys dues sessions.');
    // PAS 102: una sessió que ja no existeix (s'han refet les parts de la matèria) s'ha de treure del bloc
    b.parts.filter((k) => !ses[k]).forEach((k) => err.push(nom + ': la sessió ' + k + ' ja no existeix; traieu-la del bloc (surt en vermell).'));
    if (b.distribucio && b.hores && b.distribucio.split('').reduce((t, c) => t + Number(c), 0) !== b.hores) err.push(nom + ': la distribució ha de sumar ' + b.hores + ' h.');
    const hs = {};
    b.parts.forEach((k) => { const x = ses[k]; if (!x) return; hs[x.p.hores] = 1;
      if (usada[k]) err.push(nom + ': ' + x.a.materia + ' · ' + (x.a.grup) + ' ja és al bloc ' + usada[k] + '.'); usada[k] = b.nom || b.id;
      if (b.hores && Number(x.p.hores) < b.hores) err.push(nom + ': ' + x.a.materia + ' · ' + x.a.grup + ' només té ' + x.p.hores + ' h i el bloc en fa coincidir ' + b.hores + '.'); });
    // PAS 67: el mateix docent en dues sessions del bloc = grup combinat (una sola classe amb l'alumnat de totes dues): es permet
    if (!b.hores && Object.keys(hs).length > 1) err.push(nom + ': totes les sessions han de tenir les mateixes hores (ara ' + Object.keys(hs).join(', ') + '); si només en coincideixen unes quantes, indiqueu-les a «Hores que coincideixen».');
    cobertura_(b, ses, sg).forEach((e) => err.push(nom + ': ' + e)); });
  // PAS 69 · «En dies diferents»: cada regla, dues o més sessions (matèria + grup-classe o subgrup) que no poden anar el mateix dia
  const nouD = codiSeg_(q.dies_diferents || [], 'D'), blocDe = {}; blocs.forEach((b) => b.parts.forEach((k) => { blocDe[k] = b; }));
  const dd = (q.dies_diferents || []).map((r) => ({ id: nouD(r), nivell: String(r.nivell || ''), nom: String(r.nom || '').trim().slice(0, 80), parts: (r.parts || []).map(String).filter((k, i, a) => a.indexOf(k) === i && ses[k]) }));
  dd.forEach((r) => { const nom = 'En dies diferents «' + (r.nom || r.id) + '»';
    if (r.parts.length < 2) err.push(nom + ': calen almenys dues sessions.');
    if (r.parts.length > 5) err.push(nom + ': com a molt cinc sessions (una per dia).');
    const bl = r.parts.map((k) => blocDe[k]).filter(Boolean), ids = bl.map((b) => b.id), et = bl.map((b) => b.mateix_dia).filter(Boolean);
    if (ids.some((x, i) => ids.indexOf(x) !== i)) err.push(nom + ': hi ha dues sessions del mateix bloc simultani (es fan alhora).');
    if (et.some((x, i) => et.indexOf(x) !== i)) err.push(nom + ': hi ha dues sessions de blocs «mateix dia».'); });
  if (err.length) return { ok: false, error: 'subgrups_invalids', errors: err.slice(0, 25) };
  const net = { classes: classes, subgrups: subgrups, blocs: blocs, dies_diferents: dd.filter((r) => r.parts.length >= 2) };
  // PAS 111: els subgrups, al catàleg (full «subgrups»); la resta, a la configuració (sense els subgrups)
  posaConfig_('horaris_subgrups', JSON.stringify({ classes: classes, blocs: net.blocs, dies_diferents: net.dies_diferents }));
  historial_(ctx.email, 'horaris_subgrups', 'config', 'horaris_subgrups', blocs.length + ' blocs · ' + net.dies_diferents.length + ' en dies diferents');
  return { ok: true, subgrups: net };
}
function professoratHorarisH_() {
  const desat = {}; const sh = SpreadsheetApp.getActive().getSheetByName(FULL.hprof);
  if (sh && sh.getLastRow() > 1) llegeix_(FULL.hprof).forEach((r) => { desat[r.id_professor] = r; });
  const AL = aliesSubstitucio_(), hores = {}; llegeix_(FULL.curg).forEach((r) => { const n = r.professor && AL[r.professor] ? AL[r.professor].nom : r.professor; if (n) hores[n] = (hores[n] || 0) + numCur_(r.hores); });
  return professoratHores_().map((p) => { const d = desat[p.id] || {};
    return { id: p.id, nom: p.nom, especialitat: p.especialitat, jornada: p.jornada, hores_lectives: p.hores_lectives, hores_assignades: Math.round((hores[p.nom] || 0) * 100) / 100,
      fixes: llistaPos_(d.fixes), prohibides: llistaPos_(d.prohibides), no_preferents: llistaPos_(d.no_preferents), observacions: String(d.observacions || ''),
      clau_clickedu: String(d.clau_clickedu || ''), guardies: { o: Number(d.guardies_o) || 0, b: Number(d.guardies_b) || 0, p: Number(d.guardies_p) || 0 } }; });
}
// PAS 55 · Guàrdies: ordinàries (o) a les franges lectives; biblioteca (b) i pati (p) als esbarjos.
// config › horaris_guardies = {demanda: {"dilluns F1": {o: 2}, "dilluns E1": {b: 1, p: 3}}}
const TIPUS_GUARDIA = { o: 'Ordinàries', b: 'Biblioteca', p: 'Pati' };
function guardiesHoraris_(cfg) {
  let r = {}; try { r = JSON.parse(String((cfg || llegeixConfig_()).horaris_guardies || '')) || {}; } catch (e) { r = {}; }
  return { demanda: r.demanda && typeof r.demanda === 'object' ? r.demanda : {} };
}
function horarisGuardiesDesa_(ctx, req) {
  if (!pot_(ctx, 'horaris', 'edicio')) return { ok: false, error: 'sense_permis' };
  const M = marcHorari_(ctx.cfg || llegeixConfig_()), tipusPos = {};
  (M.franges || []).forEach((f) => (M.dies || []).forEach((d) => { tipusPos[d + ' ' + f.id] = f.esbarjo ? 'esbarjo' : 'lectiva'; }));
  const err = [], demanda = {}, q = (req.guardies || {}).demanda || {};
  Object.keys(q).forEach((k) => { const t = tipusPos[k]; if (!t) return; const x = q[k] || {}, o = {};
    ['o', 'b', 'p'].forEach((g) => { const n = Math.round(Number(x[g]) || 0); if (n < 0 || n > 30) err.push(k + ': nombre de guàrdies no vàlid.'); else if (n) {
      if (g === 'o' && t !== 'lectiva') err.push(k + ': les guàrdies ordinàries són a les franges lectives.'); else if (g !== 'o' && t !== 'esbarjo') err.push(k + ': les guàrdies de biblioteca i de pati són a l\'esbarjo.'); else o[g] = n; } });
    if (Object.keys(o).length) demanda[k] = o; });
  if (err.length) return { ok: false, error: 'guardies_invalides', errors: err.slice(0, 20) };
  const net = { demanda: demanda };
  posaConfig_('horaris_guardies', JSON.stringify(net));
  historial_(ctx.email, 'horaris_guardies', 'config', 'horaris_guardies', Object.keys(demanda).length + ' franges');
  return { ok: true, guardies: net };
}
// PAS 55 · Professorat: hores lectives i càrrec de tutor/a a partir de Currículum › Assignacions (professor/a de cada grup).
// lectives_eso / lectives_bat (sense tutoria ni atenció individual), atencio_individual, tutoria_eso12 / eso34 / bat i càrrec.
function carregaCurriculumProfessorat_(ctx, req) {
  if (!pot_(ctx, 'professorat', 'edicio') && !pot_(ctx, 'ocupacio', 'edicio')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const camps = ['lectives_eso', 'lectives_bat', 'atencio_individual', 'tutoria_eso12', 'tutoria_eso34', 'tutoria_bat'], calc = {};
  llegeix_(FULL.curg).forEach((r) => { if (!r.professor) return; const h = numCur_(r.hores), m = String(r.materia || ''), niv = String(r.nivell || ''), bat = /BAT/i.test(niv);
    const x = calc[r.professor] = calc[r.professor] || { lectives_eso: 0, lectives_bat: 0, atencio_individual: 0, tutoria_eso12: 0, tutoria_eso34: 0, tutoria_bat: 0, tutor: [] };
    if (/^tutoria/i.test(m)) { x[bat ? 'tutoria_bat' : /^[12]/.test(niv) ? 'tutoria_eso12' : 'tutoria_eso34'] += h; x.tutor.push(r.grup); }
    else if (esMultinivell_(m, niv, r.grup)) x.atencio_individual += h;   // PAS 59: multinivell = atenció individual
    else x[bat ? 'lectives_bat' : 'lectives_eso'] += h; });
  const caps = {}; departaments_().forEach((d) => { if (d.cap) (caps[d.cap] = caps[d.cap] || []).push(d.nom); });
  const MP = MODULS.professorat, sh = fullModul_(MP, campsDe_('professorat', true)), vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_), col = (k) => cap.indexOf(k);
  const canvis = [], ara = ara_();
  vals.slice(1).forEach((r, i) => {
    const o = {}; cap.forEach((k, j) => { o[k] = r[j]; });
    if (deBaixa_(o) || esProva_(o) || !o.nom) return;
    // Els docents sense cap grup assignat al Currículum no es toquen (no se'ls posa tot a 0)
    const nom = [o.cognom1, o.cognom2].filter(Boolean).join(' ') + ', ' + o.nom, x = calc[nom];
    if (!x) return;
    const nou = {}; camps.forEach((k) => { nou[k] = Math.round(x[k] * 100) / 100; });
    // Càrrec: només si és buit o ja era de tutoria / cap de departament (no es toquen els altres càrrecs)
    const c0 = String(o.carrec || '').trim(), parts = x.tutor.map((g) => 'Tutor/a ' + g).concat((caps[o.id_professor] || []).map((d) => 'Cap de ' + d));
    // PAS 57: una persona pot tenir diversos càrrecs (separats per « · »): només es canvien els de tutoria i de cap de departament
    void c0; void parts;   // PAS 89: el càrrec (tutories i caps) el posa sincronitzaCarrecs_ (Currículum › Assignacions › Càrrecs)
    const dif = Object.keys(nou).filter((k) => col(k) >= 0 && String(o[k] == null ? '' : o[k]) !== String(nou[k] === 0 && (o[k] === '' || o[k] == null) ? '' : nou[k]));
    if (dif.length) canvis.push({ fila: i + 2, id: o.id_professor, nom: nom, camps: dif.map((k) => ({ camp: k, abans: o[k] == null ? '' : String(o[k]), despres: String(nou[k]) })), nou: nou });
  });
  if (!req.prova && canvis.length) {
    const lock = LockService.getScriptLock(); lock.waitLock(20000);
    try {
      canvis.forEach((c) => c.camps.forEach((x) => { sh.getRange(c.fila, col(x.camp) + 1).setValues([[x.camp === 'carrec' ? x.despres : Number(x.despres)]]); }));
      if (col('data') >= 0) canvis.forEach((c) => sh.getRange(c.fila, col('data') + 1).setValues([[ara]]));
    } finally { lock.releaseLock(); }
    historial_(ctx.email, 'carrega_curriculum', MP.full, '', canvis.length + ' docents');
    try { sincronitzaCarrecs_(); } catch (e) { /* no és essencial */ }
    marcaVersio_('professorat', ctx.email);
  }
  return { ok: true, prova: !!req.prova, canvis: canvis.map((c) => ({ nom: c.nom, camps: c.camps })) };
}
// Desa files (upsert per codi) d'un full del planificador
function desaFilesHoraris_(nomFull, clau, files, email) {
  const sh = assegura_(nomFull), ara = ara_(), vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_), ci = cap.indexOf(clau), fila = {};
  for (let i = 1; i < vals.length; i++) fila[String(vals[i][ci])] = i + 1;
  const noves = [];
  files.forEach((f) => { const r = cap.map((k) => (k === 'data' ? ara : k === 'desat_per' ? email : (f[k] == null ? '' : f[k]))); if (fila[f[clau]]) sh.getRange(fila[f[clau]], 1, 1, cap.length).setValues([r]); else noves.push(r); });
  if (noves.length) sh.getRange(sh.getLastRow() + 1, 1, noves.length, cap.length).setValues(noves);
}
function horarisSessionsDesa_(ctx, req) {
  if (!pot_(ctx, 'horaris', 'edicio')) return { ok: false, error: 'sense_permis' };
  const cfg = ctx.cfg || llegeixConfig_(), pos = posicionsValides_(marcHorari_(cfg)), A = aulesHoraris_(cfg), aules = {}, conj = {}, GN = grupsNivell_(cfg), SG = subgrupsHoraris_(cfg);
  A.aules.forEach((a) => { aules[a.id] = 1; }); A.conjunts.forEach((c) => { conj[c.id] = 1; });
  const ses = {}; sessionsHoraris_(cfg).forEach((x) => { ses[x.id] = x; });
  const err = [], files = [];
  (req.canvis || []).forEach((c) => {
    const s0 = ses[c.id]; if (!s0) return;
    const nom = s0.nivell + ' ' + s0.materia + ' ' + s0.grup, grupsOk = {};
    (GN[s0.nivell] || []).forEach((g) => { grupsOk[g] = 1; }); SG.subgrups.forEach((x) => { if (x.nivell === s0.nivell) grupsOk[x.id] = 1; });
    const parts = (Array.isArray(c.parts) ? c.parts : []).map((p, i) => ({ id: String(p.id || 'P' + (i + 1)), grup: String(p.grup || ''), hores: numCur_(p.hores), distribucio: String(p.distribucio || '').trim(), aula: String(p.aula || ''), conjunt: String(p.conjunt || ''), fixes: llistaPos_(p.fixes), prohibides: llistaPos_(p.prohibides) }));
    if (!parts.length) return err.push(nom + ': cal almenys una part.');
    const total = parts.reduce((t, p) => t + p.hores, 0);
    if (Math.abs(total - s0.hores) > 0.01) err.push(nom + ': les parts sumen ' + total + ' h i la matèria en té ' + s0.hores + '.');
    const ids = {};
    parts.forEach((p) => { const np = nom + (parts.length > 1 ? ' (part ' + p.id + ')' : '');
      if (ids[p.id]) err.push(np + ': part repetida.'); ids[p.id] = 1;
      if (p.grup && !grupsOk[p.grup]) err.push(np + ': grup o subgrup desconegut.');
      if (!(p.hores > 0)) err.push(np + ': cal posar les hores.');
      if (p.distribucio && (!/^[1-9]+$/.test(p.distribucio) || p.distribucio.split('').reduce((t, x) => t + Number(x), 0) !== p.hores)) err.push(np + ': la distribució ha de sumar ' + p.hores + ' h.');
      if (p.aula && !aules[p.aula]) err.push(np + ': aula desconeguda.');
      if (p.conjunt && !conj[p.conjunt]) err.push(np + ': conjunt d\'aules desconegut.');
      p.fixes.concat(p.prohibides).forEach((x) => { if (!pos[x]) err.push(np + ': posició no vàlida «' + x + '».'); });
      if (p.fixes.some((x) => p.prohibides.indexOf(x) >= 0)) err.push(np + ': una posició no pot ser fixa i prohibida alhora.');
      if (p.fixes.length > (p.distribucio ? p.distribucio.length : p.hores)) err.push(np + ': més posicions fixes que sessions.'); });
    const p0 = parts[0];
    files.push({ id_assignacio: c.id, distribucio: p0.distribucio, aula: p0.aula, conjunt: p0.conjunt, fixes: p0.fixes.join('|'), prohibides: p0.prohibides.join('|'), parts: JSON.stringify(parts) });
    // PAS 69: la configuració de la codocència es copia a les assignacions dels altres docents
    (s0.codocents || []).forEach((x) => { files.push({ id_assignacio: x.id, distribucio: p0.distribucio, aula: p0.aula, conjunt: p0.conjunt, fixes: p0.fixes.join('|'), prohibides: p0.prohibides.join('|'), parts: JSON.stringify(parts) }); });
  });
  if (err.length) return { ok: false, error: 'sessions_invalides', errors: err.slice(0, 20) };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { desaFilesHoraris_(FULL.hses, 'id_assignacio', files, ctx.email); } finally { lock.releaseLock(); }
  historial_(ctx.email, 'horaris_sessions', FULL.hses, '', files.length + ' assignacions');
  return { ok: true, desades: files.length };
}
function horarisProfessoratDesa_(ctx, req) {
  if (!pot_(ctx, 'horaris', 'edicio')) return { ok: false, error: 'sense_permis' };
  const pos = posicionsValides_(marcHorari_(ctx.cfg || llegeixConfig_())), profs = {}; professoratHores_().forEach((p) => { profs[p.id] = p.nom; });
  const err = [], files = [];
  (req.canvis || []).forEach((c) => {
    if (!profs[c.id]) return;
    const fx = llistaPos_(c.fixes), pr = llistaPos_(c.prohibides), np = llistaPos_(c.no_preferents);   // PAS 104: no preferents
    fx.concat(pr, np).forEach((p) => { if (!pos[p]) err.push(profs[c.id] + ': posició no vàlida «' + p + '».'); });
    if (fx.some((p) => pr.indexOf(p) >= 0)) err.push(profs[c.id] + ': una posició no pot ser fixa i prohibida alhora.');
    if (np.some((p) => fx.indexOf(p) >= 0 || pr.indexOf(p) >= 0)) err.push(profs[c.id] + ': una posició no preferent no pot ser també fixa o prohibida.');
    const g = c.guardies || {}, n = (v) => Math.max(0, Math.min(20, Math.round(Number(v) || 0)));
    files.push({ id_professor: c.id, fixes: fx.join('|'), prohibides: pr.join('|'), no_preferents: np.join('|'), observacions: String(c.observacions || '').slice(0, 500),
      clau_clickedu: String(c.clau_clickedu || '').trim().slice(0, 20), guardies_o: n(g.o), guardies_b: n(g.b), guardies_p: n(g.p) });
  });
  // Claus de Clickedu úniques (amb les ja desades)
  const fin = {}; professoratHorarisH_().forEach((p) => { fin[p.id] = p.clau_clickedu; }); files.forEach((f) => { fin[f.id_professor] = f.clau_clickedu; });
  const vist = {}; Object.keys(fin).forEach((id) => { const k = fin[id]; if (!k) return; if (vist[k]) err.push('Clau de Clickedu ' + k + ' repetida (' + (profs[vist[k]] || vist[k]) + ' i ' + (profs[id] || id) + ').'); else vist[k] = id; });
  if (err.length) return { ok: false, error: 'professorat_invalid', errors: err.slice(0, 20) };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { desaFilesHoraris_(FULL.hprof, 'id_professor', files, ctx.email); } finally { lock.releaseLock(); }
  historial_(ctx.email, 'horaris_professorat', FULL.hprof, '', files.length + ' docents');
  return { ok: true, desats: files.length };
}
// PAS 160 · Planificador 2: en obrir el mòdul, tot de cop (Currículum 2 + dades del planificador) en una sola crida
function h2Dades_(ctx) {
  const c = c2_(ctx, { action: 'c2_dades' }); if (!c.ok) return c;
  const h = horarisDades_(ctx);
  return Object.assign(c, { hor: h.ok ? h : null, hor_error: h.ok ? '' : String(h.error || '') });
}
function horarisDades_(ctx) {
  if (!pot_(ctx, 'horaris', 'consulta')) return { ok: false, error: 'sense_permis' };
  const cfg = ctx.cfg || llegeixConfig_();
  return { ok: true, esquema: ESQUEMA, marc: marcHorari_(cfg), per_defecte: !String(cfg.horaris_marc || '').trim(), nivells: NIVELLS_ESO.concat(NIVELLS_BAT, [NIVELL_MULTI]), dies: DIES_SETMANA, pot_desar: pot_(ctx, 'horaris', 'edicio'),
    aules: aulesHoraris_(cfg), aules_per_defecte: !String(cfg.horaris_aules || '').trim(), regles: reglesHoraris_(cfg), regles_per_defecte: !String(cfg.horaris_regles || '').trim(),
    tipus_aula: TIPUS_AULA, materies: materiesHoraris_(cfg), sessions: sessionsHoraris_(cfg), professorat: professoratHorarisH_(),
    subgrups: subgrupsHoraris_(cfg), tipus_subgrup: TIPUS_SUBGRUP, guardies: guardiesHoraris_(cfg), tipus_guardia: TIPUS_GUARDIA, grups_nivell: grupsNivell_(cfg), regles_motor: reglesMotor_(cfg),
    reunions: reunionsHoraris_(cfg), reunions_proposta: proposaReunions_() };
}
function horarisAulesDesa_(ctx, req) {
  if (!pot_(ctx, 'horaris', 'edicio')) return { ok: false, error: 'sense_permis' };
  const a = req.aules || {}, err = [], ids = {};
  // PAS 53: nom i clau de l'aula a Clickedu (per importar l'horari); codis de fins a 16 caràcters
  const aules = (a.aules || []).map((x) => ({ id: String(x.id || '').trim().toUpperCase(), nom: String(x.nom || '').trim(), tipus: String(x.tipus || 'ordinaria'), capacitat: Math.max(0, Math.round(Number(x.capacitat) || 0)),
    nom_clickedu: String(x.nom_clickedu || '').trim().slice(0, 40), clau_clickedu: String(x.clau_clickedu || '').trim().slice(0, 20) }));
  const claus = {};
  aules.forEach((x, i) => {
    if (!/^[A-Z0-9][A-Z0-9.-]{0,15}$/.test(x.id)) err.push('Aula ' + (i + 1) + ': codi no vàlid (lletres, xifres, punt o guió; fins a 16).');
    if (x.clau_clickedu) { if (claus[x.clau_clickedu]) err.push('Clau de Clickedu ' + x.clau_clickedu + ' repetida (' + claus[x.clau_clickedu] + ' i ' + x.id + ').'); claus[x.clau_clickedu] = x.id; }
    if (ids[x.id]) err.push('Aula ' + x.id + ' repetida.'); ids[x.id] = 1;
    if (TIPUS_AULA.indexOf(x.tipus) < 0) err.push('Aula ' + x.id + ': tipus desconegut.');
    if (x.capacitat > 200) err.push('Aula ' + x.id + ': capacitat massa gran.');
  });
  // Codis estables (C1, C2…): les sessions hi fan referència; els nous prenen el número següent
  let maxC = 0; (a.conjunts || []).forEach((c) => { const m = /^C(\d+)$/.exec(String(c.id || '')); if (m) maxC = Math.max(maxC, Number(m[1])); });
  const vistC = {};
  const conjunts = (a.conjunts || []).map((c) => { let id = String(c.id || ''); if (!/^C\d+$/.test(id) || vistC[id]) id = 'C' + (++maxC); vistC[id] = 1;
    return { id: id, nom: String(c.nom || '').trim(), aules: (c.aules || []).map((x) => String(x).toUpperCase()).filter((x, j, ll) => ids[x] && ll.indexOf(x) === j) }; });
  conjunts.forEach((c, i) => { if (!c.nom) err.push('Conjunt ' + (i + 1) + ': cal un nom.'); if (!c.aules.length) err.push('Conjunt «' + (c.nom || i + 1) + '»: cal almenys una aula.'); });
  if (err.length) return { ok: false, error: 'aules_invalides', errors: err };
  const net = { aules: aules, conjunts: conjunts };
  posaConfig_('horaris_aules', JSON.stringify(net));
  historial_(ctx.email, 'horaris_aules', 'config', 'horaris_aules', aules.length + ' aules');
  return { ok: true, aules: net };
}
function horarisReglesDesa_(ctx, req) {
  if (!pot_(ctx, 'horaris', 'edicio')) return { ok: false, error: 'sense_permis' };
  const r = req.regles || {}, err = [], nivells = NIVELLS_ESO.concat(NIVELLS_BAT);
  const mats = {}; materiesHoraris_(ctx.cfg).forEach((m) => { (mats[m.nivell] = mats[m.nivell] || {})[m.materia] = m; });
  const blocs = (r.blocs_parallels || []).map((b) => ({ nivell: String(b.nivell || ''), nom: String(b.nom || '').trim(), materies: (b.materies || []).map(String) }));
  blocs.forEach((b, i) => {
    if (nivells.indexOf(b.nivell) < 0) err.push('Bloc ' + (i + 1) + ': nivell no vàlid.');
    if (!b.nom) err.push('Bloc ' + (i + 1) + ': cal un nom.');
    if (b.materies.length < 2) err.push('Bloc «' + (b.nom || i + 1) + '»: calen almenys dues matèries.');
    b.materies.forEach((m) => { if (!(mats[b.nivell] || {})[m]) err.push('Bloc «' + b.nom + '»: la matèria «' + m + '» no és de ' + b.nivell + '.'); });
  });
  const t = r.toves || {}, n = (x, a, b, d) => { const v = Math.round(Number(x)); return isNaN(v) ? d : Math.min(b, Math.max(a, v)); };
  const n2 = (x, a, b, d) => { const v = Math.round(Number(x) * 2) / 2; return isNaN(v) ? d : Math.min(b, Math.max(a, v)); };   // PAS 194
  const toves = { max_hores_seguides_materia: n(t.max_hores_seguides_materia, 1, 6, 2), repartir_en_dies_diferents: !!t.repartir_en_dies_diferents, minimitzar_forats_docents: !!t.minimitzar_forats_docents,
    respectar_desiderata: !!t.respectar_desiderata, pati_lliure: !!t.pati_lliure, max_ocupacio_diaria: n(t.max_ocupacio_diaria, 0, 12, 6), max_permanencia_setmanal: n(t.max_permanencia_setmanal, 0, 50, 30),
    mates_pati: !!t.mates_pati, mates_pati_ultima: !!t.mates_pati && !!t.mates_pati_ultima,   // PAS 94
    max_forats_actiu: !!t.max_forats_actiu, max_forats: n2(t.max_forats, 0, 5, 2), max_permanencia_actiu: !!t.max_permanencia_actiu, max_permanencia: n2(t.max_permanencia, 21, 27, 25),   // PAS 102 · PAS 194: de 0,5 en 0,5
    mitja_hora_descans_actiu: !!t.mitja_hora_descans_actiu,   // PAS 176
    classe_cada_dia_sencera: t.classe_cada_dia_sencera !== false, classe_cada_dia_tots: t.classe_cada_dia_tots !== false,   // PAS 177
    evitar_no_preferents: t.evitar_no_preferents === undefined ? true : !!t.evitar_no_preferents, pesos: {} };   // PAS 104
  ['forats', 'seguides', 'dies', 'desiderata', 'aula_alternativa', 'aula_qualsevol', 'pati', 'max_diaria', 'permanencia', 'no_preferent'].forEach((k) => { toves.pesos[k] = n((t.pesos || {})[k], 1, 5, REGLES_PER_DEFECTE.toves.pesos[k]); });
  if (err.length) return { ok: false, error: 'regles_invalides', errors: err };
  const net = { blocs_parallels: blocs, toves: toves };
  posaConfig_('horaris_regles', JSON.stringify(net));
  historial_(ctx.email, 'horaris_regles', 'config', 'horaris_regles', blocs.length + ' blocs');
  return { ok: true, regles: net, regles_motor: reglesMotor_(llegeixConfig_()) };   // PAS 72: sense tornar a llegir el planificador
}
function horarisMarcDesa_(ctx, req) {
  if (!pot_(ctx, 'horaris', 'edicio')) return { ok: false, error: 'sense_permis' };
  const m = req.marc || {};
  // PAS 49: totes les franges són lectives per a tots els nivells i no hi ha franges reservades (sense no_lectives ni reunions)
  const net = { dies: DIES_SETMANA.filter((d) => (m.dies || []).indexOf(d) >= 0), franges: (m.franges || []).map((f) => Object.assign({ id: String(f.id || ''), inici: String(f.inici || ''), fi: String(f.fi || '') }, f.esbarjo ? { esbarjo: true } : {})),
    no_lectives: {}, reunions: [] };
  const err = validaMarc_(net);
  if (err.length) return { ok: false, error: 'marc_invalid', errors: err };
  posaConfig_('horaris_marc', JSON.stringify(net));
  historial_(ctx.email, 'horaris_marc', 'config', 'horaris_marc', net.franges.length + ' franges · ' + net.dies.length + ' dies');
  return { ok: true, marc: net };
}
// Exportació per al MOTOR des del web: retorna el JSON (el navegador el descarrega) i, si es demana, el desa a Drive
function horarisExporta_(ctx, req) {
  if (!pot_(ctx, 'horaris', 'edicio')) return { ok: false, error: 'sense_permis' };
  const dades = dadesHoraris_();
  return { ok: true, dades: dades, url: req.drive ? exportaHoraris() : '' };
}
function dadesHoraris_() {
  const cfg = llegeixConfig_(), GN = grupsNivell_(cfg);
  const mats = {}; llegeix_(FULL.cur).forEach((m) => { mats[m.id_materia] = m; });
  const assignacions = llegeix_(FULL.curg).map((r) => {
    const m = mats[r.id_materia] || {}, multi = esMultinivell_(r.materia, r.nivell, r.grup), GM = m.nivell && !multi ? grupsMateria_(m, GN) : [], g = GM[(Number(r.num_grup) || 1) - 1];
    return { id: r.id_assignacio || r[MODULS.curriculum_grups.id] || '', id_materia: r.id_materia || '', nivell: r.nivell, materia: r.materia, grup: r.grup, multinivell: multi,
      grups_classe: g ? g.lletres.map((x) => r.nivell + ' ' + x) : [], num_grup: Number(r.num_grup) || 1, hores: numCur_(r.hores),
      hores_a: numCur_(m.hores_a), hores_b: numCur_(m.hores_b), especialitat: r.especialitat || '', especialitat_materia: m.especialitat || '',
      docents_aula: Math.max(1, Math.round(numCur_(m.docents)) || 1), professor: r.professor || '' };
  });
  // PAS 50: restriccions del professorat i de cada sessió (aula preferent, conjunt d'alternatives, distribució i posicions)
  const rp = {}; professoratHorarisH_().forEach((p) => { rp[p.id] = p; });
  const rgDe = {}; actiusPlanificacio_().forEach((p) => { rgDe[p.id_professor] = p; });
  const docents = professoratHores_().map((p) => ({ id: p.id, nom: p.nom, especialitat: p.especialitat, jornada: p.jornada, lectives_alumnat: p.hores_lectives === '' ? null : p.hores_lectives, total_lectives: p.total_lectives === '' ? null : p.total_lectives,
    fixes: (rp[p.id] || {}).fixes || [], prohibides: (rp[p.id] || {}).prohibides || [], no_preferents: (rp[p.id] || {}).no_preferents || [],   // PAS 104
    clau_clickedu: (rp[p.id] || {}).clau_clickedu || '', guardies: (rp[p.id] || {}).guardies || { o: 0, b: 0, p: 0 },
    // PAS 64: hores que el motor col·loca sense alumnat (reduccions lectives) i les reduccions de guàrdia
    reduccions_lectives: Math.max(0, Math.round(((Number(p.total_lectives) || 0) - (Number(p.hores_lectives) || 0)) * 100) / 100),
    reduccions_guardia: Math.round(REDUCCIONS_GUARDIA.reduce((t, x) => t + (Number(String((rgDe[p.id] || {})[x[0]] || '').replace(',', '.')) || 0), 0) * 100) / 100 }));
  const ses = {}; sessionsHoraris_(cfg).forEach((x) => { ses[x.id] = x; });
  const conj = {}; aulesHoraris_(cfg).conjunts.forEach((c) => { conj[c.id] = c.aules; });
  const perNom = {}; professoratHores_().forEach((p) => { perNom[p.nom] = p.id; });
  const AL = aliesSubstitucio_(); Object.keys(AL).forEach((k) => { if (!perNom[k] && /, /.test(k)) perNom[k] = AL[k].id; });   // PAS 56: grups de la persona substituïda → substitut
  // PAS 54: parts de cada assignació (grup-classe o subgrup, hores, distribució, aules i graella)
  const SG = subgrupsHoraris_(cfg), sgId = {}; SG.subgrups.forEach((x) => { sgId[x.id] = x; });
  assignacions.forEach((a) => { const x = ses[a.id] || { parts: [] };
    const parts = x.parts.map((p) => ({ id: p.id, grup: sgId[p.grup] ? sgId[p.grup].nom : p.grup, grup_tipus: sgId[p.grup] ? 'subgrup' : p.grup ? 'classe' : '', hores: p.hores, distribucio: p.distribucio,
      aula_preferent: p.aula, aules_alternatives: conj[p.conjunt] || [], fixes: p.fixes, prohibides: p.prohibides }));
    const p0 = parts[0] || {};
    if (x.suport && x.acompanya) a.suport_de = x.acompanya;   // PAS 92
    Object.assign(a, { id_professor: perNom[a.professor] || '', parts: parts, distribucio: parts.length === 1 ? p0.distribucio || '' : '', aula_preferent: p0.aula_preferent || '', aules_alternatives: p0.aules_alternatives || [], fixes: parts.length === 1 ? p0.fixes || [] : [], prohibides: parts.length === 1 ? p0.prohibides || [] : [] }); });
  const desiderata = {}; llegeix_(FULL.des).forEach((r) => { try { desiderata[r.especialitat] = JSON.parse(r.dades || '{}'); } catch (e) { /* buida */ } });
  return { format: 'horaris-dades', versio: 1, curs: cfg.curs || '', generat: ara_(), grups_classe: GN, marc_horari: marcHorari_(cfg), aules: aulesHoraris_(cfg).aules, conjunts_aules: aulesHoraris_(cfg).conjunts,
    regles: reglesHoraris_(cfg), docents: docents, assignacions: assignacions, desiderata: desiderata,
    classes_clickedu: SG.classes, subgrups: SG.subgrups.map((x) => ({ id: x.id, nom: x.nom, clau: x.clau, nivell: x.nivell, tipus: x.tipus, grups_classe: x.grups.map((l) => x.nivell + ' ' + l),
      itineraris: (x.itineraris || []).map((i) => (sgId[i] || {}).nom).filter(Boolean) })),   // PAS 76
    blocs_simultanis: SG.blocs.map((b) => ({ id: b.id, nivell: b.nivell, nom: b.nom, tipus: b.tipus, mateix_dia: b.mateix_dia, hores: b.hores || '', distribucio: b.distribucio || '', parts: b.parts.map((k) => ({ id_assignacio: k.split('#')[0], part: k.split('#')[1] })) })),
    dies_diferents: (SG.dies_diferents || []).map((r) => ({ id: r.id, nivell: r.nivell, nom: r.nom, parts: r.parts.map((k) => ({ id_assignacio: k.split('#')[0], part: k.split('#')[1] })) })),   // PAS 69
    guardies: Object.assign({ tipus: TIPUS_GUARDIA }, guardiesHoraris_(cfg)), reunions: reunionsHoraris_(cfg).reunions, trossos: trossosHoraris_(assignacions, mats), regles_motor: reglesMotor_(cfg) };
}
// PAS 62 · Matèries trossejades: un grup (matèria + número de grup) repartit en parts amb les tisores del Currículum (p. ex.
// Matemàtiques (div.) 3 h = 1 h + 2 h, sovint amb docents diferents). Cap sessió de cap tros no pot coincidir el mateix dia.
// No compta la codocència (cada docent té totes les hores, alhora).
function trossosHoraris_(assignacions, mats) {
  const per = {};
  assignacions.forEach((a) => { if (!a.id_materia || a.suport_de) return; const k = a.id_materia + '#' + a.num_grup; (per[k] = per[k] || []).push(a); });   // PAS 92: el suport no és un tros
  return Object.keys(per).filter((k) => per[k].length > 1).map((k) => {
    const ll = per[k], m = mats[ll[0].id_materia] || {}, total = numCur_(m.hores_a) + numCur_(m.hores_b), d = Math.max(1, Math.round(numCur_(m.docents)) || 1);
    if (d > 1 && ll.every((a) => Math.abs(a.hores - total) < 0.01)) return null;   // codocència
    if (d > 1 && ll.some((a) => Math.abs(a.hores - total) < 0.01)) return null;   // PAS 73: codocència de suport (trossejada)
    return { id_materia: ll[0].id_materia, num_grup: ll[0].num_grup, nivell: ll[0].nivell, materia: ll[0].materia, grup: ll[0].grup, hores: ll.reduce((t, a) => t + a.hores, 0), assignacions: ll.map((a) => a.id) };
  }).filter(Boolean);
}
// PAS 52 · Catàleg de regles del motor: obligatòries (no es poden incomplir) i toves (cada incompliment suma pes × unitats
// a la penalització total, que el motor minimitza). «dades» = on són al fitxer d'exportació.
function reglesMotor_(cfg) {
  const T = reglesHoraris_(cfg).toves, P = T.pesos;
  const ob = [
    ['docent', 'Un docent no pot fer dues sessions alhora (també a la codocència).', 'assignacions[].id_professor · docents_aula'],
    ['grup', 'Un grup-classe no pot tenir dues sessions alhora; un subgrup ocupa el seu grup-classe.', 'assignacions[].grups_classe · subgrups[]'],
    ['aula', 'Una aula només pot tenir una sessió alhora.', 'aules[]'],
    ['hores', 'Cada part de cada assignació fa totes les seves hores, en sessions segons la distribució.', 'assignacions[].parts[].hores · distribucio'],
    ['distribucio', 'La distribució mana: «2 1» = dues hores seguides un dia (sense esbarjo entremig) i l\'altra hora un altre dia; «1 1 1» = cada hora un dia diferent. Les sessions d\'una mateixa part, sempre en dies diferents.', 'assignacions[].parts[].distribucio · blocs_simultanis[].distribucio'],
    ['desiderata', 'Cada grup el fa el docent de Currículum › Assignacions (la desiderata ja aplicada).', 'assignacions[].id_professor'],
    ['marc', 'Només es fan servir les franges lectives del marc horari.', 'marc_horari'],
    ['fixes_sessio', 'Les posicions fixes d\'una sessió s\'han de fer servir; les prohibides, no.', 'assignacions[].parts[].fixes · prohibides'],
    ['fixes_docent', 'El docent fa classe a les seves posicions fixes i mai a les prohibides.', 'docents[].fixes · prohibides'],
    ['subgrups', 'Un subgrup ocupa els grups-classe d\'on surt l\'alumnat: mentre té classe, aquells grups-classe només poden fer sessions del mateix bloc simultani.', 'subgrups[].grups_classe · assignacions[].parts[].grup'],
    ['blocs_simultanis', 'Les sessions d\'un bloc simultani (diversitat, hores B, optatives) es fan a la mateixa hora, amb docents i aules diferents.', 'blocs_simultanis[].parts'],
    ['mateix_dia', 'Els blocs amb la mateixa etiqueta «mateix dia» (p. ex. les hores B d\'un grup-classe) es fan el mateix dia (no cal que siguin seguits).', 'blocs_simultanis[].mateix_dia'],
    ['dies_diferents', 'En dies diferents: les sessions de cada regla (p. ex. l\'hora A d\'una matèria del grup-classe i les seves hores B) no poden anar el mateix dia.', 'dies_diferents[].parts'],
    ['guardies', 'Cada franja té les guàrdies demanades de cada tipus (ordinàries a les franges lectives; biblioteca i pati a l\'esbarjo) i cada docent fa les guàrdies que té assignades, en franges on no té classe.', 'guardies.demanda · docents[].guardies'],
    ['reunions', 'Cada reunió fixa (tutors i coordinació de nivell) es fa a la mateixa franja cada setmana, amb tots els seus docents lliures (no fan classe ni guàrdia).', 'reunions[].docents · hores · franja'],
    ['trossos', 'Si una matèria d\'un grup està trossejada (repartida en parts, encara que les facin docents diferents), totes les sessions de tots els trossos es fan en dies diferents.', 'trossos[].assignacions'],
    ['multinivell', 'L\'atenció individual (multinivell) no ocupa cap grup-classe: només el docent i, si en té, l\'aula.', 'assignacions[].multinivell'],
    ['aula_capacitat', 'Si no hi ha lloc a l\'aula preferent ni a les alternatives, l\'aula ha de tenir prou capacitat.', 'aules[].capacitat'],
    ['atencio_individual', 'Un dia qualsevol pot tenir tantes sessions d\'atenció individual com franges té el dia; per a la resta de matèries, mana la distribució.', 'assignacions[].multinivell'],   // PAS 73
    ['itineraris', 'Un grup-classe amb itineraris (subgrups de tipus «itinerari», p. ex. 1r BAT B Científic i Humanístic): les classes de cada itinerari només ocupen aquell itinerari i les dels altres itineraris poden anar a la mateixa hora; les del grup sencer ocupen tots els itineraris.', 'subgrups[].tipus = itinerari · subgrups[].itineraris'],   // PAS 76
    ['mitja_jornada', 'El professorat amb mitja jornada té un dia lliure, dilluns o divendres (aquell dia no fa classe, reducció, reunió ni guàrdia, tampoc de pati o de biblioteca).', 'docents[].jornada = 1/2'],   // PAS 72
  ];
  // PAS 76 · PAS 177: classe amb alumnat cada dia, en dues regles (casella a Regles; per defecte, actives)
  if (T.classe_cada_dia_tots !== false) ob.push(['classe_cada_dia_tots', 'Tot el professorat fa alguna classe amb alumnat cada dia que és al centre (les reduccions, les reunions i les guàrdies no compten). Jornada reduïda (½ o ⅔): fins a dos dies del tot lliures; la resta, amb classe.', 'regles.toves.classe_cada_dia_tots · docents[].jornada']);
  else if (T.classe_cada_dia_sencera !== false) ob.push(['classe_cada_dia_sencera', 'Cap docent amb jornada sencera té un dia sense cap classe amb alumnat (les reduccions, les reunions i les guàrdies no compten).', 'regles.toves.classe_cada_dia_sencera · docents[].jornada']);
  // PAS 94: regla opcional (casella a Regles); si està activa, és obligatòria
  if (T.mates_pati) ob.push(['mates_pati', 'Matemàtiques (no les optatives): com a molt la meitat de les hores (arrodonida a la baixa) per sota del pati (3 h → 1; 4 h → 2)' + (T.mates_pati_ultima ? ', i cap d\'aquestes hores a les 13:45.' : '.'), 'regles.toves.mates_pati' + (T.mates_pati_ultima ? ' · mates_pati_ultima' : '') + ' · assignacions[].especialitat_materia']);
  // PAS 102: màxim de forats i màxim de permanència setmanal (opcionals, amb valor; si estan actives, són obligatòries)
  if (T.max_forats_actiu) ob.push(['max_forats', (Number(T.max_forats) === 0 ? 'Cap docent té cap forat' : Number(T.max_forats) === 1 ? 'Cap docent té més d\'1 forat' : 'Cap docent té més de ' + T.max_forats + ' forats') + ' a la setmana (franges lectives lliures entre la primera i la darrera ocupació del dia, també les guàrdies de pati i de biblioteca; al costat d\'una guàrdia d\'esbarjo, amb ocupació real abans i després, la mitja hora de descans resta mig forat).', 'regles.toves.max_forats_actiu · max_forats']);
  if (T.mitja_hora_descans_actiu) ob.push(['mitja_hora_descans', 'Mitja hora de descans: qui fa una guàrdia de pati o de biblioteca no té ocupació real (classe, guàrdia o reunió; les reduccions no compten) a la franja just abans i a la just després de l\'esbarjo alhora.', 'regles.toves.mitja_hora_descans_actiu']);   // PAS 176
  if (T.max_permanencia_actiu) ob.push(['max_permanencia', 'Cap docent té més de ' + T.max_permanencia + ' h de permanència a la setmana (de la primera a la darrera franja lectiva ocupada de cada dia, més les guàrdies de pati i de biblioteca).', 'regles.toves.max_permanencia_actiu · max_permanencia']);
  const obl = ob.map((r) => ({ id: r[0], text: r[1], dades: r[2] }));
  const tv = [
    // PAS 70: les hores seguides i el repartiment en dies diferents els marca la distribució, i el docent de cada grup és
    // el del Currículum (desiderata aplicada): ja no són preferències sinó regles obligatòries
    ['forats', 'Evitar forats a l\'horari del professorat.', 'per cada hora buida entre classes, per docent i dia', T.minimitzar_forats_docents],
    ['aula_alternativa', 'Sessió en una aula del conjunt alternatiu (avís).', 'per cada hora fora de l\'aula preferent', true],
    ['aula_qualsevol', 'Sessió en qualsevol aula de capacitat suficient (avís).', 'per cada hora fora de la preferent i de les alternatives', true],
    // PAS 69
    ['pati', 'Qui fa guàrdia de pati o de biblioteca, sense cap ocupació just abans ni just després de l\'esbarjo.', 'per cada hora ocupada al costat d\'una guàrdia d\'esbarjo', T.pati_lliure],
    ['max_diaria', 'Màxim de ' + T.max_ocupacio_diaria + ' h d\'ocupació al dia per docent.', 'per cada hora de més, per docent i dia', T.max_ocupacio_diaria > 0, T.max_ocupacio_diaria],
    ['permanencia', 'Màxim de ' + T.max_permanencia_setmanal + ' h de permanència a la setmana per docent (ocupació + forats).', 'per cada hora de més, per docent', T.max_permanencia_setmanal > 0, T.max_permanencia_setmanal],
    // PAS 104
    ['no_preferent', 'Evitar les caselles no preferents del professorat (Professorat › Graella): es poden fer servir, amb penalització.', 'per cada hora ocupada en una casella no preferent d\'un docent', T.evitar_no_preferents !== false]
  ].map((r) => ({ id: r[0], text: r[1], unitat: r[2], activa: !!r[3], pes: P[r[0]] || 0, valor: r[4] === undefined ? '' : r[4] }));
  return { obligatories: obl, toves: tv, penalitzacio: 'Σ pes × unitats de totes les regles toves actives; el motor busca l\'horari amb la penalització més baixa.' };
}
function exportaHoraris() {
  const cfg = llegeixConfig_(), dades = dadesHoraris_(), id = (String(cfg.carpeta_horaris || '').match(/[-\w]{25,}/) || [''])[0];
  let carpeta; if (id) carpeta = DriveApp.getFolderById(id); else { const it = DriveApp.getFoldersByName('GESTIO · Horaris'); carpeta = it.hasNext() ? it.next() : DriveApp.createFolder('GESTIO · Horaris'); }
  const nom = 'horaris-dades-' + Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyyMMdd-HHmm') + '.json';
  const f = carpeta.createFile(Utilities.newBlob(JSON.stringify(dades, null, 1), 'application/json', nom));
  Logger.log('Exportat ' + nom + ': ' + dades.assignacions.length + ' assignacions, ' + dades.docents.length + ' docents → ' + f.getUrl());
  return f.getUrl();
}
// PAS 44 · Desa els grups-classe de cada nivell {grups: {"1r ESO": "A, B, C, D", …}}
function curriculumClassesDesa_(ctx, req) {
  if (!pot_(ctx, 'curriculum', 'edicio')) return { ok: false, error: 'sense_permis' };
  const g = req.grups || {}, o = {};
  Object.keys(GRUPS_NIVELL_).forEach((k) => { const l = lletresClasse_(g[k]); if (l.length) o[k] = l.join(', '); });
  if (Object.keys(GRUPS_NIVELL_).some((k) => !o[k])) return { ok: false, error: 'classes_buides' };
  posaConfig_('curriculum_grups_classe', JSON.stringify(o));
  historial_(ctx.email, 'grups_classe', 'config', 'curriculum_grups_classe', JSON.stringify(o));
  marcaVersio_('curriculum', ctx.email);
  return { ok: true, grups_nivell: grupsNivell_(llegeixConfig_()) };
}
// PAS 44/45 · Separa una matèria (Grups i distribució): els grups triats (índexs de grupsMateria_) passen a una fila nova
// (mateixa matèria, hores, especialitat i docents) i l'original es queda amb la resta. Així cada part pot tenir una altra
// especialitat o un altre nombre de docents.
function curriculumSepara_(ctx, req) {
  if (!pot_(ctx, 'curriculum', 'edicio')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const MM = MODULS.curriculum, id = String(req.id || ''), ix = (Array.isArray(req.grups) ? req.grups : []).map(Number);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = fullModul_(MM, campsDe_('curriculum', true));
    const cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_);
    const f = filaPerId_(sh, cap, MM.id, id);
    if (!f) return { ok: false, error: 'no_existeix' };
    const r = {}; cap.forEach((k, j) => { if (k) r[k] = f.r[j]; });
    const GM = grupsMateria_(r, grupsNivell_(ctx.cfg));
    if (!ix.length || ix.length >= GM.length || ix.some((i) => !(i >= 0 && i < GM.length)) || new Set(ix).size !== ix.length) return { ok: false, error: 'separacio_invalida' };
    const tria = GM.filter((g, i) => ix.indexOf(i) >= 0), resta = GM.filter((g, i) => ix.indexOf(i) < 0), ara = ara_();
    const a = Object.assign({}, r, { grups_classe: textGrups_(resta), grups: '', data: ara, desat_per: ctx.email });
    const b = Object.assign({}, r, { grups_classe: textGrups_(tria), grups: '', data: ara, desat_per: ctx.email });
    let n = 1 + sh.getRange(2, cap.indexOf(MM.id) + 1, Math.max(1, sh.getLastRow() - 1), 1).getDisplayValues().reduce((m, x) => Math.max(m, Number(String(x[0]).replace(/\D/g, '')) || 0), 0);
    b[MM.id] = codi_(MM, n);
    sh.getRange(f.fila, 1, 1, cap.length).setValues([cap.map((k) => (k && a[k] !== undefined ? a[k] : ''))]);
    sh.appendRow(cap.map((k) => (k && b[k] !== undefined ? b[k] : '')));
    // PAS 46: les assignacions ja generades d'aquests grups passen a la fila nova (es conserven especialitat i professor/a)
    const MG = MODULS.curriculum_grups, shg = fullModul_(MG, campsDe_('curriculum_grups', true));
    let mogudes = 0;
    if (shg.getLastRow() > 1) {
      const gv = shg.getDataRange().getValues(), gcap = gv[0].map(norm_), ci = gcap.indexOf('id_materia'), cn = gcap.indexOf('num_grup');
      if (ci >= 0 && cn >= 0) {
        const nouNum = {}; let ka = 0, kb = 0;
        GM.forEach((g, i) => { nouNum[i + 1] = ix.indexOf(i) >= 0 ? { id: b[MM.id], n: ++kb } : { id: id, n: ++ka }; });
        const moguts = [], ce = gcap.indexOf('especialitat'), ch = gcap.indexOf('hores'), cp = gcap.indexOf('professor');
        for (let i = 1; i < gv.length; i++) {
          if (String(gv[i][ci]) !== id) continue;
          const x = nouNum[Number(gv[i][cn])]; if (!x) continue;
          if (x.id !== id) { mogudes++; moguts.push({ esp: String(gv[i][ce] || ''), h: numCur_(gv[i][ch]), prof: String(gv[i][cp] || '') }); }
          gv[i][ci] = x.id; gv[i][cn] = String(x.n);
        }
        if (moguts.length) mouDesiderata_(moguts, id, b[MM.id]);
        shg.getRange(2, ci + 1, gv.length - 1, 1).setValues(gv.slice(1).map((r) => [r[ci]]));
        shg.getRange(2, cn + 1, gv.length - 1, 1).setValues(gv.slice(1).map((r) => [r[cn]]));
        if (mogudes) marcaVersio_('curriculum_grups', ctx.email);
      }
    }
    historial_(ctx.email, 'separa', MM.full, id, a.grups_classe + ' | ' + b.grups_classe + ' → ' + b[MM.id] + (mogudes ? ' (' + mogudes + ' assignacions mogudes)' : ''));
    marcaVersio_('curriculum', ctx.email);
    const out = (o) => Object.assign({ id: o[MM.id] }, o);
    return { ok: true, fila: out(a), nova: out(b) };
  } finally { lock.releaseLock(); }
}
// PAS 74b · En separar, la desiderata dels docents dels grups que passen a la fila nova també hi passa (abans es quedava a
// la fila original i, en tornar-la a desar a la fila nova, el docent quedava comptat dues vegades).
function mouDesiderata_(moguts, deId, aId) {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.des);
  if (!sh || sh.getLastRow() < 2) return;
  // nom del docent a la graella → codis possibles a la desiderata (el seu i, si substitueix algú, el de la persona substituïda)
  const ids = {}, afeg = (n, i) => { (ids[n] = ids[n] || []).push(i); };
  professoratHores_().forEach((p) => afeg(p.nom, p.id));
  const AL = aliesSubstitucio_(); Object.keys(AL).forEach((k) => { if (!/, /.test(k) && AL[k].nom) afeg(AL[k].nom, k); });
  const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_), ie = cap.indexOf('especialitat'), id = cap.indexOf('dades');
  if (ie < 0 || id < 0) return;
  for (let i = 1; i < vals.length; i++) {
    const esp = String(vals[i][ie] || ''), ms = moguts.filter((m) => m.esp === esp);
    if (!ms.length) continue;
    let d; try { d = JSON.parse(vals[i][id] || '{}') || {}; } catch (e) { continue; }
    let canvi = false;
    ms.forEach((m) => {
      const ko = deId + '|' + m.h, kn = aId + '|' + m.h, cand = ids[m.prof] || [];
      const e = (d[ko] || []).filter((x) => cand.indexOf(x.prof) >= 0 && Number(x.grups) > 0)[0];
      if (!e) return;
      const pid = e.prof;
      e.grups = Number(e.grups) - 1;
      d[ko] = d[ko].filter((x) => Number(x.grups) > 0); if (!d[ko].length) delete d[ko];
      const ll = d[kn] = d[kn] || [], f = ll.filter((x) => x.prof === pid)[0];
      if (f) f.grups = (Number(f.grups) || 0) + 1; else ll.push({ prof: pid, grups: 1 });
      canvi = true;
    });
    if (canvi) sh.getRange(i + 1, id + 1).setValue(JSON.stringify(d));
  }
}
// PAS 45 · Migració: el camp «Grups» desapareix; el nombre de grups passa al format de «Grups-classe» (comes = separats,
// + = units). Si hi havia tants grups com grups-classe → un per grup-classe; si menys, es fan blocs seguits (4 grups-classe
// en 2 grups → «A+B, C+D»); si més, el bloc sencer repetit. Només toca les files que encara tenen «Grups» (és idempotent).
function migraGrupsPAS45_() {
  const MM = MODULS.curriculum, sh = fullModul_(MM, campsDe_('curriculum', true));
  if (sh.getLastRow() < 2) return;
  const vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_), cg = cap.indexOf('grups'), cc = cap.indexOf('grups_classe');
  if (cg < 0 || cc < 0) return;
  const GN = grupsNivell_(), canvis = [];
  for (let i = 1; i < vals.length; i++) {
    const v = String(vals[i][cg] == null ? '' : vals[i][cg]).trim(); if (v === '') continue;
    const m = {}; cap.forEach((k, j) => { if (k) m[k] = vals[i][j]; });
    const cl = grupsClasse_(m, GN).map((g) => g.slice(String(m.nivell).length).trim()), n = Math.max(0, Math.round(numCur_(v)));
    let nou;
    if (!n) nou = cl.join('+');
    else if (n === cl.length) nou = String(m.grups_classe || '').trim() ? cl.join(', ') : '';
    else if (n < cl.length) { const blocs = []; for (let g = 0; g < n; g++) blocs.push(cl.slice(Math.floor(g * cl.length / n), Math.floor((g + 1) * cl.length / n)).join('+')); nou = blocs.join(', '); }
    else nou = Array.from({ length: n }, () => cl.join('+')).join(', ');
    vals[i][cc] = nou; vals[i][cg] = '';
    if (/\+/.test(nou)) canvis.push(m.nivell + ' · ' + m.materia + ': ' + v + ' grups → «' + nou + '»'); else canvis.push('');
  }
  if (!canvis.length) return;
  sh.getRange(2, cg + 1, vals.length - 1, 1).setValues(vals.slice(1).map((r) => [r[cg]]));
  sh.getRange(2, cc + 1, vals.length - 1, 1).setValues(vals.slice(1).map((r) => [r[cc]]));
  historial_('configura', 'migracio', MM.full, '', 'PAS 45: ' + canvis.length + ' matèries');
  marcaVersio_('curriculum', 'configura');
  Logger.log('PAS 45 · «Grups» passa a «Grups-classe» (' + canvis.length + ' matèries). Reviseu les que s\'han agrupat:\n' + canvis.filter(Boolean).join('\n'));
}
// PAS 41 · Reparteix les hores d'un grup: la fila es queda «hores» i es crea una part nova amb la resta (una altra especialitat)
function curriculumDivideix_(ctx, req) {
  if (!pot_(ctx, 'curriculum', 'edicio')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const MG = MODULS.curriculum_grups, id = String(req.id || ''), h = numCur_(req.hores);
  const esp = String(req.especialitat || '').trim();
  if (esp && ESPECIALITATS.indexOf(esp) < 0 && !campsDe_('curriculum_grups', true).some((c) => c.clau === 'especialitat' && String(c.valors).split('|').indexOf(esp) >= 0)) return { ok: false, error: 'peticio_invalida' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = fullModul_(MG, campsDe_('curriculum_grups', true));
    const cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_);
    const f = filaPerId_(sh, cap, MG.id, id);
    if (!f) return { ok: false, error: 'no_existeix' };
    const r = {}; cap.forEach((k, j) => { if (k) r[k] = f.r[j]; });
    const total = numCur_(r.hores);
    if (!(h > 0 && h < total)) return { ok: false, error: 'hores_invalides', total: total };
    const ara = ara_();
    let n = 1 + sh.getRange(2, cap.indexOf(MG.id) + 1, Math.max(1, sh.getLastRow() - 1), 1).getDisplayValues().reduce((m, x) => Math.max(m, Number(String(x[0]).replace(/\D/g, '')) || 0), 0);
    const a = Object.assign({}, r, { hores: String(h), data: ara, desat_per: ctx.email });
    const b = Object.assign({}, r, { hores: String(Math.round((total - h) * 100) / 100), especialitat: esp || r.especialitat, professor: '', data: ara, desat_per: ctx.email });
    b[MG.id] = codi_(MG, n);
    sh.getRange(f.fila, 1, 1, cap.length).setValues([cap.map((k) => (k && a[k] !== undefined ? a[k] : ''))]);
    sh.appendRow(cap.map((k) => (k && b[k] !== undefined ? b[k] : '')));   // la graella l'ordena al costat de l'altra part
    historial_(ctx.email, 'divideix', MG.full, id, h + ' h + ' + b.hores + ' h (' + b.especialitat + ')');
    marcaVersio_('curriculum_grups', ctx.email);
    const out = (o) => Object.assign({ id: o[MG.id] }, o);
    return { ok: true, fila: out(a), nova: out(b) };
  } finally { lock.releaseLock(); }
}
// PAS 92 · Afegeix a un grup una fila de suport a l'aula (codocència només d'aquest grup): {id (una fila del grup), hores, especialitat}
function curriculumSuport_(ctx, req) {
  if (!pot_(ctx, 'curriculum', 'edicio')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const MG = MODULS.curriculum_grups, id = String(req.id || ''), h = numCur_(req.hores), esp = String(req.especialitat || '').trim();
  if (!(h > 0 && h <= 40)) return { ok: false, error: 'hores_invalides' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = fullModul_(MG, campsDe_('curriculum_grups', true)), cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_);
    const f = filaPerId_(sh, cap, MG.id, id); if (!f) return { ok: false, error: 'no_existeix' };
    const r = {}; cap.forEach((k, j) => { if (k) r[k] = f.r[j]; });
    const ara = ara_(), n = 1 + sh.getRange(2, cap.indexOf(MG.id) + 1, Math.max(1, sh.getLastRow() - 1), 1).getDisplayValues().reduce((m, x) => Math.max(m, Number(String(x[0]).replace(/\D/g, '')) || 0), 0);
    const b = Object.assign({}, r, { hores: String(h), especialitat: esp || r.especialitat, professor: '', suport: 'si', data: ara, desat_per: ctx.email });
    b[MG.id] = codi_(MG, n);
    sh.appendRow(cap.map((k) => (k && b[k] !== undefined ? b[k] : '')));
    historial_(ctx.email, 'suport_aula', MG.full, id, h + ' h de suport (' + b.especialitat + ') a ' + r.materia + ' ' + r.grup);
    marcaVersio_('curriculum_grups', ctx.email);
    return { ok: true, nova: Object.assign({ id: b[MG.id] }, b) };
  } finally { lock.releaseLock(); }
}
// PAS 92 · Balanç i transferències: posició desada de cada caixa (especialitat → {x, y}), config › curriculum_balanc_posicions
function posicionsBalanc_(cfg) { try { const o = JSON.parse(String((cfg || llegeixConfig_()).curriculum_balanc_posicions || '{}')); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
function balancDesa_(ctx, req) {
  if (!pot_(ctx, 'curriculum', 'edicio')) return { ok: false, error: 'sense_permis' };
  const p = req.posicions && typeof req.posicions === 'object' ? req.posicions : {}, o = {};
  Object.keys(p).slice(0, 100).forEach((k) => { const x = Number(p[k] && p[k].x), y = Number(p[k] && p[k].y); if (isFinite(x) && isFinite(y)) o[String(k).slice(0, 80)] = { x: Math.round(x), y: Math.round(y) }; });
  posaConfig_('curriculum_balanc_posicions', JSON.stringify(o));
  historial_(ctx.email, 'balanc_posicions', 'config', 'curriculum_balanc_posicions', Object.keys(o).length + ' caixes');
  return { ok: true, posicions: o };
}
// PAS 92 · Matèria «Acollida» (multinivell, com l'atenció individual): es crea una sola vegada a configura, amb les dades de
// l'«Atenció individual» si n'hi ha (nivell ESO-BAT, grup X, especialitat, hores i docents)
function afegeixAcollida_() {
  const MM = MODULS.curriculum, sh = fullModul_(MM, campsDe_('curriculum', true)), mats = llegeixFull_(sh);
  if (mats.some((m) => /^acollida/i.test(String(m.materia || '').trim()))) return 0;
  const ai = mats.filter((m) => /aten[cç]i[oó] individual/i.test(String(m.materia || '')))[0] || {};
  const cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_);
  const n = 1 + mats.reduce((m, x) => Math.max(m, Number(String(x[MM.id]).replace(/\D/g, '')) || 0), 0);
  const o = { nivell: NIVELL_MULTI, materia: 'Acollida', hores_a: ai.hores_a || '', hores_b: '', especialitat: ai.especialitat || '', grups: ai.grups || '', grups_classe: ai.grups_classe || 'X',
    docents: ai.docents || '', observacions: 'Com l\'atenció individual: multinivell (ESO-BAT X). Reviseu les hores i genereu els grups.', data: ara_(), desat_per: 'configura' };
  o[MM.id] = codi_(MM, n);
  sh.appendRow(cap.map((k) => (k && o[k] !== undefined ? o[k] : '')));
  marcaVersio_('curriculum', 'configura');
  return 1;
}
// PAS 41 · Hores lectives de classe del professorat (es desen a la fitxa del professorat)
const CLAUS_LECTIVES_ = () => LECTIVES_ALUMNAT.concat(LECTIVES_REDUCCIONS).map((x) => x[0]);
const sumaLect_ = (p, ll) => { const n = ll.map((x) => String(p[x[0]] == null ? '' : p[x[0]]).replace(',', '.').trim()).filter((x) => x !== '' && !isNaN(Number(x))); return n.length ? Math.round(n.reduce((a, x) => a + Number(x), 0) * 100) / 100 : ''; };
// PAS 53 · Professorat en actiu per planificar (currículum, desiderata, horaris): estat «actiu» o «substitut» (sense estat =
// actiu) i que no estigui substituït per un substitut en actiu. Fora: baixa, baixa laboral, permís i substituïts.
function actiusPlanificacio_() {
  const tots = llegeix_(FULL.prof), nomDe = (p) => normNom_([p.cognom1, p.cognom2].filter(Boolean).join(' ') + ', ' + p.nom);
  const estatOk = (p) => { const e = norm_(p.estat || 'actiu'); return e === 'actiu' || e === 'substitut'; };
  const substituits = {}; tots.forEach((p) => { if (estatOk(p) && String(p.substitueix || '').trim()) { const x = personaPerNom_(tots.filter((y) => y !== p), p.substitueix); if (x) substituits[x.id_professor] = 1; } });
  return tots.filter((p) => p.nom && !esProva_(p) && estatOk(p) && !substituits[p.id_professor]);
}
// PAS 56 · Substitucions: el substitut (estat actiu o substitut, amb «Substitueix a») hereta les dades d'ocupació de la
// persona substituïda: hores lectives i reduccions (si les seves són buides), el càrrec (si és buit), les guàrdies, les
// posicions fixes i prohibides del planificador i els grups que tenia assignats al Currículum (per nom).
// PAS 58: «Substitueix a» pot ser «Cognoms, Nom» o «Nom Cognoms» (es comparen les paraules, sense accents ni ordre)
const clauNom_ = (s) => normNom_(String(s || '').replace(/,/g, ' ')).split(' ').filter(Boolean).sort().join(' ');
function personaPerNom_(tots, nom) {
  const k = clauNom_(nom); if (!k) return null;
  const exactes = tots.filter((p) => p.nom && clauNom_([p.nom, p.cognom1, p.cognom2].join(' ')) === k);
  if (exactes.length) return exactes[0];
  // Sense el 2n cognom («Nom Cognom1»)
  const curts = tots.filter((p) => p.nom && clauNom_([p.nom, p.cognom1].join(' ')) === k);
  return curts.length === 1 ? curts[0] : null;
}
function substitucions_() {
  const tots = llegeix_(FULL.prof);
  return tots.filter((p) => { const e = norm_(p.estat || 'actiu'); return (e === 'actiu' || e === 'substitut') && String(p.substitueix || '').trim() && p.nom && !esProva_(p); })
    .map((p) => ({ substitut: p, substituit: personaPerNom_(tots.filter((x) => x !== p), p.substitueix) })).filter((x) => x.substituit && x.substituit !== x.substitut);
}
const nomCognoms_ = (p) => [p.cognom1, p.cognom2].filter(Boolean).join(' ') + ', ' + p.nom;
// {nom o codi de la persona substituïda: {nom, id} del substitut}
function aliesSubstitucio_() {
  const o = {}; substitucions_().forEach((x) => { const v = { nom: nomCognoms_(x.substitut), id: x.substitut.id_professor }; o[nomCognoms_(x.substituit)] = v; o[x.substituit.id_professor] = v; });
  return o;
}
function heretaSubstitucions_(email) {
  const parells = substitucions_(); if (!parells.length) return 0;
  const MP = MODULS.professorat, sh = fullModul_(MP, campsDe_('professorat', true)), vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_), col = (k) => cap.indexOf(k);
  const fila = {}; vals.forEach((r, i) => { if (i) fila[String(r[col('id_professor')])] = i + 1; });
  const camps = CLAUS_LECTIVES_().concat(REDUCCIONS_GUARDIA.map((x) => x[0]), ['carrec']).filter((k) => col(k) >= 0);   // PAS 57: també les reduccions de guàrdia
  let n = 0;
  parells.forEach((x) => { const f = fila[x.substitut.id_professor]; if (!f) return;
    camps.forEach((k) => { const v = x.substituit[k], buit = x.substitut[k] === '' || x.substitut[k] == null;
      if (buit && v !== '' && v != null) { sh.getRange(f, col(k) + 1).setValues([[v]]); x.substitut[k] = v; n++; } }); });
  // Planificador: guàrdies i posicions fixes/prohibides, si el substitut encara no en té
  const hp = SpreadsheetApp.getActive().getSheetByName(FULL.hprof);
  if (hp && hp.getLastRow() > 1) {
    const desat = {}; llegeix_(FULL.hprof).forEach((r) => { desat[r.id_professor] = r; });
    const buit = (r) => !r || !(['guardies_o', 'guardies_b', 'guardies_p', 'fixes', 'prohibides', 'no_preferents'].some((k) => String(r[k] || '').trim() && String(r[k]) !== '0'));
    const files = parells.filter((x) => buit(desat[x.substitut.id_professor]) && !buit(desat[x.substituit.id_professor])).map((x) => { const d = desat[x.substituit.id_professor], a = desat[x.substitut.id_professor] || {};
      return { id_professor: x.substitut.id_professor, fixes: d.fixes || '', prohibides: d.prohibides || '', no_preferents: d.no_preferents || '', observacions: a.observacions || ('Substitueix ' + nomCognoms_(x.substituit)), clau_clickedu: a.clau_clickedu || '',
        guardies_o: d.guardies_o || 0, guardies_b: d.guardies_b || 0, guardies_p: d.guardies_p || 0 }; });
    if (files.length) { desaFilesHoraris_(FULL.hprof, 'id_professor', files, email || 'substitucio'); n += files.length; }
  }
  // PAS 58: el substitut entra als equips DOCENTS de la persona substituïda (no als de gestió: els permisos els dona la direcció)
  const docents = {}; llegeix_(FULL.eq).forEach((q) => { if (norm_(q.tipus) === 'docent') docents[q.id_equip] = 1; });
  const shM = SpreadsheetApp.getActive().getSheetByName(FULL.memb);
  if (shM && shM.getLastRow() > 1) {
    const mem = llegeix_(FULL.memb), te = {}; mem.forEach((m) => { te[m.id_equip + '|' + m.id_membre] = 1; });
    const capM = shM.getRange(1, 1, 1, shM.getLastColumn()).getDisplayValues()[0].map(norm_), nous = [];
    parells.forEach((x) => mem.forEach((m) => {
      if (m.id_membre !== x.substituit.id_professor || !docents[m.id_equip] || te[m.id_equip + '|' + x.substitut.id_professor]) return;
      te[m.id_equip + '|' + x.substitut.id_professor] = 1;
      nous.push(capM.map((k) => (k === 'id_equip' ? m.id_equip : k === 'id_membre' ? x.substitut.id_professor : k === 'carrec' ? (m.carrec || '') : '')));
    }));
    if (nous.length) { shM.getRange(shM.getLastRow() + 1, 1, nous.length, capM.length).setValues(nous); historial_(email || 'substitucio', 'membres_substitut', FULL.memb, '', nous.length + ' equips docents'); n += nous.length; }
  }
  return n;
}
// PAS 79 · Les MATÈRIES de la persona substituïda passen al substitut: a Currículum › Assignacions (columna professor,
// també les de codocència i de suport, que són files pròpies) i a l'horari calculat (docents de cada sessió). Només si la
// persona substituïda NO és en actiu (baixa laboral, permís…) i el substitut sí. Quan la substitució s'acaba (el substitut
// passa a «baixa» i la persona substituïda torna a «actiu»), les matèries tornen a la persona titular.
// Una baixa o un permís SENSE substitut no transfereix res.
// PAS 90 · Passa a la desiderata desada (totes les especialitats) les files d'un docent a un altre (si ja hi era, se sumen els grups)
function desiderataReassigna_(de, a, email) {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL.des); if (!sh || sh.getLastRow() < 2) return 0;
  const v = sh.getDataRange().getValues(), cap = v[0].map(norm_), cD = cap.indexOf('dades'), cE = cap.indexOf('especialitat'); if (cD < 0) return 0;
  let n = 0;
  for (let i = 1; i < v.length; i++) {
    let d = {}; try { d = JSON.parse(v[i][cD] || '{}') || {}; } catch (e) { continue; }
    let canvi = 0;
    Object.keys(d).forEach((k) => { if (!Array.isArray(d[k]) || !d[k].some((x) => x.prof === de)) return;
      const nou = []; d[k].forEach((x) => { const pr = x.prof === de ? a : x.prof, ja = nou.filter((y) => y.prof === pr)[0]; if (ja) ja.grups = (Number(ja.grups) || 0) + (Number(x.grups) || 0); else nou.push({ prof: pr, grups: Number(x.grups) || 0 }); });
      d[k] = nou; canvi++; });
    if (canvi) { sh.getRange(i + 1, cD + 1).setValue(JSON.stringify(d)); n += canvi; historial_(email || 'substitucio', 'desiderata_substitucio', FULL.des, String(v[i][cE] || ''), canvi + ' assignacions: ' + de + ' → ' + a); }
  }
  return n;
}
function transfereixSubstitucions_(email) {
  const tots = llegeix_(FULL.prof), actiu = (p) => { const e = norm_(p.estat || 'actiu'); return e === 'actiu' || e === 'substitut'; };
  // Què s'ha transferit a cada substitut (per tornar-ho exactament, i només això, quan s'acabi la substitució)
  let reg = {}; try { reg = JSON.parse(llegeixConfig_().substitucions_transferides || '{}') || {}; } catch (e) { reg = {}; }
  const moviments = [];
  tots.filter((p) => p.nom && !esProva_(p) && String(p.substitueix || '').trim()).forEach((p) => {
    const t = personaPerNom_(tots.filter((x) => x !== p), p.substitueix); if (!t || t === p) return;
    if (actiu(p) && !actiu(t)) moviments.push({ de: t, a: p, tipus: 'substitucio' });
    // PAS 90: en tornar, tot el que encara és del substitut (el transferit i el que se li ha assignat després) torna al titular
    else if (norm_(p.estat) === 'baixa' && actiu(t)) moviments.push({ de: p, a: t, tipus: 'retorn', propies: (reg[p.id_professor] || {}).propies || [] });
  });
  // PAS 90: la desiderata (on el cap pot haver triat el substitut) també segueix la substitució: mentre dura, el que és del
  // titular passa al substitut; quan el titular torna i el substitut és «baixa», el del substitut torna al titular. Es fa
  // sempre (no només en el moment del canvi), així també s'arreglen les substitucions que ja havien acabat.
  let nDes = 0;
  tots.filter((p) => p.nom && !esProva_(p) && String(p.substitueix || '').trim()).forEach((p) => {
    const t = personaPerNom_(tots.filter((x) => x !== p), p.substitueix); if (!t || t === p) return;
    if (actiu(p) && !actiu(t)) nDes += desiderataReassigna_(t.id_professor, p.id_professor, email);
    // (si el substitut ja tenia assignacions pròpies al Currículum abans de substituir, la seva desiderata no es toca)
    else if (norm_(p.estat) === 'baixa' && actiu(t) && !((reg[p.id_professor] || {}).propies || []).length) nDes += desiderataReassigna_(p.id_professor, t.id_professor, email);
  });
  if (!moviments.length) return nDes;
  let n = nDes;
  const shC = SpreadsheetApp.getActive().getSheetByName(FULL.curg), shH = (ssHorari_() || SpreadsheetApp.getActive()).getSheetByName(FULL.hres);   // PAS 165: l'horari del curs actual
  const vC = shC && shC.getLastRow() > 1 ? shC.getDataRange().getValues() : null, capC = vC ? vC[0].map(norm_) : [];
  const vH = shH && shH.getLastRow() > 1 ? shH.getDataRange().getValues() : null, capH = vH ? vH[0].map(norm_) : [];
  const ip = capC.indexOf('professor'), ia = capC.indexOf('id_assignacio'), id = capH.indexOf('docents'), ha = capH.indexOf('id_assignacio');
  moviments.forEach((m) => {
    const k = clauNom_(nomCognoms_(m.de)), moguts = [];
    // PAS 90: en començar la substitució es guarden les assignacions que el substitut ja tenia (les seves pròpies: no tornen)
    if (m.tipus === 'substitucio' && (!reg[m.a.id_professor] || reg[m.a.id_professor].acabada) && vC && ip >= 0) { const ka = clauNom_(nomCognoms_(m.a)), pr = [];
      for (let i = 1; i < vC.length; i++) if (String(vC[i][ip] || '').trim() && clauNom_(vC[i][ip]) === ka) pr.push(String(vC[i][ia] || ''));
      reg[m.a.id_professor] = { titular: m.de.id_professor, assignacions: [], caps: [], propies: pr }; }
    // Currículum › Assignacions (també les de codocència i de suport: són files pròpies)
    if (vC && ip >= 0) for (let i = 1; i < vC.length; i++) {
      if (!String(vC[i][ip] || '').trim() || clauNom_(vC[i][ip]) !== k) continue;
      if (m.tipus === 'retorn' && m.propies.indexOf(String(vC[i][ia])) >= 0) continue;   // les seves pròpies no
      shC.getRange(i + 1, ip + 1).setValue(nomCognoms_(m.a)); vC[i][ip] = nomCognoms_(m.a); moguts.push(String(vC[i][ia] || ''));
    }
    // Horari calculat: els docents de cada sessió (codis PRO-…)
    let c = 0;
    if (vH && id >= 0) for (let i = 1; i < vH.length; i++) {
      const ll = String(vH[i][id] || '').split(' | ').filter(Boolean);
      if (ll.indexOf(m.de.id_professor) < 0 || ll.indexOf(m.a.id_professor) >= 0) continue;
      if (m.tipus === 'retorn' && ha >= 0 && m.propies.indexOf(String(vH[i][ha])) >= 0) continue;
      const nou = ll.map((x) => (x === m.de.id_professor ? m.a.id_professor : x)).join(' | ');
      shH.getRange(i + 1, id + 1).setNumberFormat('@').setValue(nou); vH[i][id] = nou; c++;
    }
    // Cap de departament/àmbit: el substitut fa de cap mentre dura la substitució
    const deps = [], shD = SpreadsheetApp.getActive().getSheetByName(FULL.dep);
    if (shD && shD.getLastRow() > 1) {
      const vD = shD.getDataRange().getValues(), capD = vD[0].map(norm_), ic = capD.indexOf('cap'), idd = capD.indexOf('id_departament');
      const torna = m.tipus === 'retorn' && reg[m.de.id_professor] ? (reg[m.de.id_professor].caps || []) : null;
      if (ic >= 0) for (let i = 1; i < vD.length; i++) if (String(vD[i][ic]) === m.de.id_professor && (!torna || torna.indexOf(String(vD[i][idd])) >= 0)) { shD.getRange(i + 1, ic + 1).setValue(m.a.id_professor); deps.push(String(vD[i][idd])); }
      if (deps.length) sincronitzaCaps_();
    }
    if (m.tipus === 'substitucio') { const r0 = reg[m.a.id_professor] || { titular: m.de.id_professor, assignacions: [], caps: [] }; r0.caps = r0.caps || []; delete r0.acabada;
      moguts.forEach((x) => { if (x && r0.assignacions.indexOf(x) < 0) r0.assignacions.push(x); }); deps.forEach((x) => { if (r0.caps.indexOf(x) < 0) r0.caps.push(x); }); reg[m.a.id_professor] = r0; }
    else reg[m.de.id_professor] = { acabada: true, propies: (reg[m.de.id_professor] || {}).propies || [] };   // PAS 90: es recorden les pròpies (la comprovació es repeteix)
    n += deps.length;
    if (moguts.length || c) historial_(email || 'substitucio', m.tipus === 'retorn' ? 'retorn_substitucio' : 'transfereix_substitucio', FULL.curg, '', moguts.length + ' assignacions i ' + c + ' sessions: ' + nomCognoms_(m.de) + ' → ' + nomCognoms_(m.a));
    n += moguts.length + c;
  });
  posaConfig_('substitucions_transferides', JSON.stringify(reg));
  return n;
}
// Membres d'EQ-CAPS = exactament els caps dels departaments/àmbits (com en desar els departaments)
function sincronitzaCaps_() {
  const caps = {}; departaments_().forEach((d) => { if (d.cap) caps[d.cap] = 1; });
  const shM = SpreadsheetApp.getActive().getSheetByName(FULL.memb); if (!shM) return;
  const vm = shM.getDataRange().getValues(), cm = vm[0].map(norm_), ie = cm.indexOf('id_equip'), im = cm.indexOf('id_membre'), ic = cm.indexOf('carrec');
  for (let i = vm.length - 1; i >= 1; i--) if (vm[i][ie] === 'EQ-CAPS' && !caps[vm[i][im]]) shM.deleteRow(i + 1);
  const ja = {}; shM.getDataRange().getValues().slice(1).forEach((r) => { if (r[ie] === 'EQ-CAPS') ja[r[im]] = 1; });
  Object.keys(caps).filter((c) => !ja[c]).forEach((c) => { const r = cm.map(() => ''); r[ie] = 'EQ-CAPS'; r[im] = c; if (ic >= 0) r[ic] = 'Cap de departament/àmbit'; shM.appendRow(r); });
  invalidaCtx_();
}
function ambHerencia_(r, cal, ctx) {
  if (cal && r && r.ok) {
    try { const n = heretaSubstitucions_(ctx.email); if (n) r.herencia = n; } catch (e) { r.herencia_error = String(e && e.message || e); }
    try { const t = transfereixSubstitucions_(ctx.email); if (t) r.transferides = t; } catch (e) { r.herencia_error = String(e && e.message || e); }   // PAS 79
  }
  return r;
}
function professoratHores_() {
  return actiusPlanificacio_().map((p) => {
    const o = { id: p.id_professor, nom: [p.cognom1, p.cognom2].filter(Boolean).join(' ') + ', ' + p.nom, curt: [p.nom, p.cognom1].filter(Boolean).join(' '), especialitat: p.especialitat || '', carrec: p.carrec || '', jornada: p.jornada || '' };
    CLAUS_LECTIVES_().forEach((k) => { o[k] = p[k] == null ? '' : String(p[k]); });
    o.hores_lectives = sumaLect_(p, LECTIVES_ALUMNAT); o.total_lectives = sumaLect_(p, LECTIVES_ALUMNAT.concat(LECTIVES_REDUCCIONS));
    return o;
  }).sort((a, b) => normNom_(a.nom).localeCompare(normNom_(b.nom), 'ca'));
}
function curriculumProfessorat_(ctx) {
  if (!pot_(ctx, 'curriculum', 'consulta')) return { ok: false, error: 'sense_permis' };
  return { ok: true, professorat: professoratHores_(), pot_desar: pot_(ctx, 'curriculum', 'edicio') || pot_(ctx, 'professorat', 'edicio'), max_lectives: MAX_LECTIVES };
}
// PAS 42: {canvis: [{id, valors: {lectives_eso: '12', …}}]} (format del PAS 41 {id, hores} ja no s'accepta: el total es calcula)
function horesLectivesDesa_(ctx, req) {
  if (!pot_(ctx, 'curriculum', 'edicio') && !pot_(ctx, 'professorat', 'edicio')) return { ok: false, error: 'sense_permis' };
  const canvis = Array.isArray(req.canvis) ? req.canvis : [], claus = CLAUS_LECTIVES_();
  const noms = {}; LECTIVES_ALUMNAT.concat(LECTIVES_REDUCCIONS).forEach((x) => { noms[x[0]] = x[1]; });
  const net = (x) => String(x == null ? '' : x).replace(',', '.').trim();
  for (const c of canvis) for (const k of Object.keys(c.valors || {})) {
    if (claus.indexOf(k) < 0) return { ok: false, error: 'camp_desconegut', id: c.id };
    const v = net(c.valors[k]); if (v && (isNaN(Number(v)) || Number(v) < 0 || Number(v) > 40)) return { ok: false, error: 'numero_invalid', id: c.id };
  }
  const M = MODULS.professorat, lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = fullModul_(M, campsDe_('professorat', true));
    const cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_);
    if (claus.some((k) => cap.indexOf(k) < 0)) return { ok: false, error: 'falta_configura' };
    let n = 0;
    canvis.forEach((c) => {
      const f = filaPerId_(sh, cap, M.id, String(c.id)); if (!f) return;
      const dif = [];
      Object.keys(c.valors || {}).forEach((k) => {
        const j = cap.indexOf(k), v = net(c.valors[k]);
        if (net(f.r[j]) === v) return;
        sh.getRange(f.fila, j + 1).setValues([[v]]); dif.push({ camp: noms[k], abans: f.r[j], ara: v });
      });
      if (dif.length) { n++; historial_(ctx.email, 'modificacio', M.full, String(c.id), JSON.stringify(dif)); }
    });
    if (n) marcaVersio_('professorat', ctx.email);
    return { ok: true, desats: n, professorat: professoratHores_() };
  } finally { lock.releaseLock(); }
}
// PAS 42 · Execució manual: importa les hores lectives del full de plantilla (config › font_hores_lectives). Reconeix les
// columnes per la capçalera («Lectives matèries ESO», «Tutoria (matèria) ESO 1r/2n», «Carrec Directiu (cd1)», «Total
// lectives (t_lec)»…) i el docent pel correu o pel nom (en qualsevol ordre). Sobreescriu els valors d'aquests camps dels
// docents trobats; no toca res més. Al registre: qui no s'ha trobat i on el «Total lectives» del full no quadra amb la suma.
function importaHoresLectives() {
  const cfg = llegeixConfig_(), url = String(cfg.font_hores_lectives || '');
  const id = (url.match(/[-\w]{25,}/) || [''])[0];
  if (!id) throw new Error('Cal posar l\'URL del full a config › font_hores_lectives.');
  const gid = (url.match(/gid=(\d+)/) || [])[1];
  const origen = SpreadsheetApp.openById(id);
  const defs = LECTIVES_ALUMNAT.concat(LECTIVES_REDUCCIONS);
  let pest = null, vals = null, fc = -1;
  const candidates = gid ? origen.getSheets().filter((x) => String(x.getSheetId()) === gid).concat(origen.getSheets()) : origen.getSheets();
  for (const x of candidates) {
    const v = x.getDataRange().getDisplayValues(), i = v.findIndex((r) => r.some((k) => /^total lectives/.test(normCap_(k))));
    if (i >= 0) { pest = x; vals = v; fc = i; break; }
  }
  if (!pest) throw new Error('No trobo cap pestanya amb la columna «Total lectives» al full ' + origen.getName() + '.');
  const cap = vals[fc].map(normCap_), dalt = fc > 0 ? vals[fc - 1].map(normCap_) : [];
  const col = {}; defs.forEach((d) => { col[d[0]] = cap.findIndex((k) => d[2].test(k)); });
  const cTot = cap.findIndex((k) => /^total lectives/.test(k));
  const busca = (re) => { let j = cap.findIndex((k) => re.test(k)); if (j < 0) j = dalt.findIndex((k) => re.test(k)); return j; };
  const cMail = busca(/(e ?mail|correu)/), cCog = busca(/^cognoms?$/), cNom = busca(/^nom$/);
  let cNomComp = busca(/^(professor|professora|professorat|docent|docents|nom i cognoms|cognoms i nom|cognoms nom|nom complet|nom cognoms)/);
  const dades = vals.slice(fc + 1).filter((r) => r.join('').trim());
  if (cNomComp < 0 && cNom < 0 && cMail < 0) cNomComp = cap.findIndex((k, j) => !defs.some((d) => col[d[0]] === j) && j !== cTot && dades.filter((r) => /[a-zà-ú]{2,}/i.test(String(r[j] || ''))).length >= 0.6 * dades.length);
  Logger.log(origen.getName() + ' › ' + pest.getName() + ': columnes trobades ' + defs.filter((d) => col[d[0]] >= 0).length + ' de ' + defs.length +
    (defs.some((d) => col[d[0]] < 0) ? ' (falten: ' + defs.filter((d) => col[d[0]] < 0).map((d) => d[1]).join(', ') + ')' : '') + ' · docent per ' + (cMail >= 0 ? 'correu' : cNomComp >= 0 ? 'nom complet' : 'nom i cognoms'));
  // Professorat de GESTIO: per correu i per totes les formes del nom
  const M = MODULS.professorat, sh = fullModul_(M, campsDe_('professorat', true));
  const tots = sh.getDataRange().getValues(), capP = tots[0].map(norm_);
  const k = (s) => normNom_(s).replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
  const perMail = {}, perNom = {};
  tots.slice(1).forEach((r, i) => {
    const p = {}; capP.forEach((c, j) => { p[c] = r[j]; });
    if (!p.nom || esProva_(p)) return;
    [p.email, p.email_xtec].forEach((m) => { if (m) perMail[String(m).toLowerCase().trim()] = i; });
    const n = String(p.nom).trim(), c1 = String(p.cognom1 || '').trim(), c2 = String(p.cognom2 || '').trim();
    [n + ' ' + c1 + ' ' + c2, c1 + ' ' + c2 + ' ' + n, n + ' ' + c1, c1 + ' ' + n, c1 + ' ' + c2].forEach((x) => { const kk = k(x); if (kk && perNom[kk] === undefined) perNom[kk] = i; else if (kk && perNom[kk] !== i) perNom[kk] = -1; });
  });
  const noTrobats = [], descuadres = [];
  let n = 0;
  dades.forEach((r) => {
    let i = cMail >= 0 ? perMail[String(r[cMail] || '').toLowerCase().trim()] : undefined;
    const nom = cNomComp >= 0 ? String(r[cNomComp] || '') : [cNom >= 0 ? r[cNom] : '', cCog >= 0 ? r[cCog] : ''].join(' ');
    if (i === undefined && nom.trim()) { const x = perNom[k(nom)]; i = x === -1 ? undefined : x; }
    if (!nom.trim() && i === undefined) return;
    if (/^total/i.test(nom.trim())) return;
    if (i === undefined) { noTrobats.push(nom.trim() || String(r[cMail] || '')); return; }
    const fila = tots[i + 1]; let suma = 0;
    defs.forEach((d) => { const j = col[d[0]], jp = capP.indexOf(d[0]); if (j < 0 || jp < 0) return; const v = String(r[j] || '').replace(',', '.').trim(); fila[jp] = v; if (v && !isNaN(Number(v))) suma += Number(v); });
    if (cTot >= 0) { const t = Number(String(r[cTot] || '').replace(',', '.')); if (String(r[cTot] || '').trim() && !isNaN(t) && Math.abs(t - suma) > 0.01) descuadres.push(nom.trim() + ' (full ' + t + ', suma ' + Math.round(suma * 100) / 100 + ')'); }
    n++;
  });
  defs.forEach((d) => { const jp = capP.indexOf(d[0]); if (jp >= 0 && col[d[0]] >= 0 && tots.length > 1) sh.getRange(2, jp + 1, tots.length - 1, 1).setValues(tots.slice(1).map((r) => [r[jp]])); });
  historial_('importació', 'importacio', M.full, '', n + ' docents · hores lectives');
  marcaVersio_('professorat', 'importació');
  Logger.log('Hores lectives: ' + n + ' docents actualitzats.');
  if (noTrobats.length) Logger.log('No trobats a GESTIO (' + noTrobats.length + '): ' + noTrobats.join('; '));
  if (descuadres.length) Logger.log('«Total lectives» del full diferent de la suma de les columnes (' + descuadres.length + '): ' + descuadres.join('; '));
}
// PAS 42 · Execució manual: importa el control d'entrada del formulari del curs 26-27 (desa l'URL a config › font_control_entrada)
function importaControlEntrada2627() {
  posaConfig_('font_control_entrada', 'https://docs.google.com/spreadsheets/d/1N2XlFeeYLRcQ4XP4QgwiGX_U0j2Mvd_FXQp8Rmo6YWg/edit');
  importaControlEntrada();
}
// Matèries inicials (del document d'equips docents 26-27): es poden canviar, afegir i esborrar des del web
// [nivell, matèria, hores A, hores B, especialitat, grups]
const CURRICULUM_INICIAL = [
  ['1r ESO', 'Tutoria', 1, 0, '', 4], ['1r ESO', 'Català', 3, 0, 'Català', 4], ['1r ESO', 'Català (div.)', 3, 0, 'Català', 2],
  ['1r ESO', 'Castellà', 3, 0, 'Castellà', 4], ['1r ESO', 'Castellà (div.)', 3, 0, 'Castellà', 2], ['1r ESO', 'Socials', 3, 0, 'Història', 4],
  ['1r ESO', 'Matemàtiques', 3, 0, 'Matemàtiques', 4], ['1r ESO', 'Matemàtiques (div.)', 3, 0, 'Matemàtiques', 2], ['1r ESO', 'Educació Física', 2, 0, 'Educació Física', 4],
  ['1r ESO', 'EVIP', 2, 0, 'Dibuix', 4], ['1r ESO', 'Música', 2, 0, 'Música', 4], ['1r ESO', 'Anglès', 2, 2, 'Anglès', 4],
  ['1r ESO', 'Experimentals (Biologia)', 2, 2, 'Biologia', 4], ['1r ESO', 'Tecnologia', 1, 2, 'Tecnologia', 4],
  ['1r ESO', 'Optativa: Italià', 3, 0, 'Italià', 1], ['1r ESO', 'Optativa: Anglès', 3, 0, 'Anglès', 1], ['1r ESO', 'Optativa: Francès', 3, 0, 'Francès', 1],
  ['1r ESO', 'Optativa: Alemany', 3, 0, 'Alemany', 1], ['1r ESO', 'Optativa: Tècniques d\'estudi', 3, 0, '', 1], ['1r ESO', 'Optativa: Iniciació als esports de raqueta', 3, 0, 'Educació Física', 1],
  ['1r ESO', 'Optativa: Construïm coneixement científic', 3, 0, '', 1],
  ['2n ESO', 'Tutoria', 1, 0, '', 4], ['2n ESO', 'Català', 3, 0, 'Català', 4], ['2n ESO', 'Català (div.)', 3, 0, 'Català', 2],
  ['2n ESO', 'Castellà', 3, 0, 'Castellà', 4], ['2n ESO', 'Castellà (div.)', 3, 0, 'Castellà', 2], ['2n ESO', 'Socials', 3, 0, 'Història', 4],
  ['2n ESO', 'Matemàtiques', 3, 0, 'Matemàtiques', 4], ['2n ESO', 'Matemàtiques (div.)', 3, 0, 'Matemàtiques', 2], ['2n ESO', 'Educació Física', 2, 0, 'Educació Física', 4],
  ['2n ESO', 'Música', 2, 0, 'Música', 4], ['2n ESO', 'Anglès', 2, 2, 'Anglès', 4], ['2n ESO', 'Experimentals (Física i Química)', 2, 2, 'Física i Química', 4],
  ['2n ESO', 'Tecnologia', 2, 2, 'Tecnologia', 4], ['2n ESO', 'Lectura', 1, 0, '', 4],
  ['2n ESO', 'Optativa: Italià', 3, 0, 'Italià', 1], ['2n ESO', 'Optativa: Alemany', 3, 0, 'Alemany', 1], ['2n ESO', 'Optativa: Francès', 3, 0, 'Francès', 1],
  ['2n ESO', 'Optativa: Anglès', 3, 0, 'Anglès', 1], ['2n ESO', 'Optativa: Taller d\'expressió', 3, 0, '', 1], ['2n ESO', 'Optativa: Expressió artística', 3, 0, 'Dibuix', 1],
  ['2n ESO', 'Optativa: Tecnificació en esports de raqueta', 3, 0, 'Educació Física', 1],
  ['3r ESO', 'Tutoria', 1, 0, '', 4], ['3r ESO', 'Català', 2, 0, 'Català', 4], ['3r ESO', 'Català (div.)', 2, 0, 'Català', 2],
  ['3r ESO', 'Castellà', 2, 0, 'Castellà', 4], ['3r ESO', 'Castellà (div.)', 2, 0, 'Castellà', 2], ['3r ESO', 'Socials', 3, 0, 'Història', 4],
  ['3r ESO', 'Matemàtiques', 3, 0, 'Matemàtiques', 4], ['3r ESO', 'Matemàtiques (div.)', 3, 0, 'Matemàtiques', 2], ['3r ESO', 'Educació Física', 2, 0, 'Educació Física', 4],
  ['3r ESO', 'Anglès', 2, 2, 'Anglès', 4], ['3r ESO', 'Tecnologia', 1, 2, 'Tecnologia', 4], ['3r ESO', 'Experimentals (Física i Química)', 1, 2, 'Física i Química', 4],
  ['3r ESO', 'Experimentals (Ciències Naturals)', 2, 0, 'Biologia', 4], ['3r ESO', 'EVIP', 2, 0, 'Dibuix', 4], ['3r ESO', 'Lectura', 1, 0, '', 4],
  ['3r ESO', 'Projecte de ciències', 1, 2, 'Biologia', 4],
  ['3r ESO', 'Optativa: Italià', 3, 0, 'Italià', 1], ['3r ESO', 'Optativa: Alemany', 3, 0, 'Alemany', 1], ['3r ESO', 'Optativa: Francès', 3, 0, 'Francès', 1],
  ['3r ESO', 'Optativa: Anglès', 3, 0, 'Anglès', 1], ['3r ESO', 'Optativa: Esports de raqueta', 3, 0, 'Educació Física', 1], ['3r ESO', 'Optativa: Teatre', 3, 0, '', 1],
  ['4t ESO', 'Tutoria', 1, 0, '', 4], ['4t ESO', 'Català', 3, 0, 'Català', 4], ['4t ESO', 'Castellà', 3, 0, 'Castellà', 4], ['4t ESO', 'Socials', 3, 0, 'Història', 4],
  ['4t ESO', 'Matemàtiques', 4, 0, 'Matemàtiques', 4], ['4t ESO', 'Educació Física', 2, 0, 'Educació Física', 4], ['4t ESO', 'Anglès', 2, 2, 'Anglès', 4],
  ['4t ESO', 'Ètica i valors', 2, 0, 'Filosofia', 4],
  ['4t ESO', 'Biologia', 3, 0, 'Biologia', 2], ['4t ESO', 'Física i Química', 3, 0, 'Física i Química', 3], ['4t ESO', 'Informàtica', 3, 0, 'Tecnologia', 3],
  ['4t ESO', 'Economia', 3, 0, 'Economia', 2], ['4t ESO', 'Emprenedoria', 3, 0, 'Economia', 2], ['4t ESO', 'EVIP', 3, 0, 'Dibuix', 1], ['4t ESO', 'Filosofia', 3, 0, 'Filosofia', 1],
  ['4t ESO', 'Llatí', 3, 0, 'Clàssiques', 1], ['4t ESO', 'Música', 3, 0, 'Música', 1], ['4t ESO', 'Tecnologia', 3, 0, 'Tecnologia', 1],
  ['4t ESO', 'Alemany', 3, 0, 'Alemany', 1], ['4t ESO', 'Francès', 3, 0, 'Francès', 1], ['4t ESO', 'Italià', 3, 0, 'Italià', 1],
  ['1r BAT', 'Tutoria', 1, 0, '', 3], ['1r BAT', 'Català', 2, 0, 'Català', 3], ['1r BAT', 'Castellà', 2, 0, 'Castellà', 3], ['1r BAT', 'Anglès', 3, 0, 'Anglès', 3],
  ['1r BAT', 'Educació Física', 2, 0, 'Educació Física', 3], ['1r BAT', 'Filosofia i ciutadania', 2, 0, 'Filosofia', 3],
  ['1r BAT', 'Matemàtiques (tecnològic i científic)', 4, 0, 'Matemàtiques', 2], ['1r BAT', 'Matemàtiques aplicades a les ciències socials', 4, 0, 'Matemàtiques', 2],
  ['1r BAT', 'Llatí', 4, 0, 'Clàssiques', 1], ['1r BAT', 'Grec', 4, 0, 'Clàssiques', 1], ['1r BAT', 'Física i Química', 4, 0, 'Física i Química', 2],
  ['1r BAT', 'Tecnologia i Enginyeria', 4, 0, 'Tecnologia', 1], ['1r BAT', 'Dibuix Tècnic', 4, 0, 'Dibuix', 1], ['1r BAT', 'Biologia i Geologia', 4, 0, 'Biologia', 1],
  ['1r BAT', 'Economia', 4, 0, 'Economia', 2], ['1r BAT', 'Història del Món Contemporani', 4, 0, 'Història', 2],
  ['1r BAT', 'Programació', 2, 0, 'Tecnologia', 1], ['1r BAT', 'Ampliació de Biologia', 2, 0, 'Biologia', 1], ['1r BAT', 'Ampliació de Química', 2, 0, 'Física i Química', 2],
  ['1r BAT', 'Ampliació de Física', 2, 0, 'Física i Química', 2], ['1r BAT', 'Problemàtiques Socials', 2, 0, '', 1], ['1r BAT', 'Funcionament de l\'Empresa', 2, 0, 'Economia', 1],
  ['1r BAT', 'Ciutadania, Política i Dret', 2, 0, 'Història', 1], ['1r BAT', 'Formació i Orientació Personal i Professional', 2, 0, 'Economia', 1],
  ['1r BAT', 'Psicologia', 2, 0, '', 1], ['1r BAT', 'Món Clàssic', 2, 0, '', 1], ['1r BAT', 'Alemany', 2, 0, 'Alemany', 1], ['1r BAT', 'Italià', 2, 0, 'Italià', 1],
  ['2n BAT', 'Tutoria', 1, 0, '', 3], ['2n BAT', 'Català', 2, 0, 'Català', 3], ['2n BAT', 'Castellà', 2, 0, 'Castellà', 3], ['2n BAT', 'Anglès', 3, 0, 'Anglès', 3],
  ['2n BAT', 'Història de la Filosofia', 3, 0, 'Filosofia', 3], ['2n BAT', 'Història', 3, 0, 'Història', 3],
  ['2n BAT', 'Matemàtiques (tecnològic)', 4, 0, 'Matemàtiques', 1], ['2n BAT', 'Matemàtiques (científic)', 4, 0, 'Matemàtiques', 1], ['2n BAT', 'Matemàtiques aplicades a les ciències socials', 4, 0, 'Matemàtiques', 1],
  ['2n BAT', 'Llatí', 4, 0, 'Clàssiques', 1], ['2n BAT', 'Grec', 4, 0, 'Clàssiques', 1], ['2n BAT', 'Tecnologia i Enginyeria', 4, 0, 'Tecnologia', 1],
  ['2n BAT', 'Dibuix Tècnic', 4, 0, 'Dibuix', 1], ['2n BAT', 'Química', 4, 0, 'Física i Química', 1], ['2n BAT', 'Física', 4, 0, 'Física i Química', 2],
  ['2n BAT', 'Biologia', 4, 0, 'Biologia', 1], ['2n BAT', 'Ciències Ambientals', 4, 0, 'Biologia', 1], ['2n BAT', 'Empresa i Disseny de Models de Negoci', 4, 0, 'Economia', 1],
  ['2n BAT', 'Geografia', 4, 0, 'Història', 1], ['2n BAT', 'Història de l\'Art', 4, 0, 'Història', 1], ['2n BAT', 'Literatura Catalana', 4, 0, 'Català', 1],
  ['2n BAT', 'Literatura Castellana', 4, 0, 'Castellà', 1], ['2n BAT', 'Alemany', 4, 0, 'Alemany', 1], ['2n BAT', 'Francès', 4, 0, 'Francès', 1], ['2n BAT', 'Italià', 4, 0, 'Italià', 1],
];
function sembraCurriculum_() {
  const M = MODULS.curriculum, sh = fullModul_(M, campsDe_('curriculum', true));
  if (sh.getLastRow() > 1) return;
  const cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_), ara = ara_();
  const files = CURRICULUM_INICIAL.map((m, i) => {
    const o = { nivell: m[0], materia: m[1], hores_a: String(m[2]), hores_b: m[3] ? String(m[3]) : '', especialitat: m[4], grups: String(m[5]), data: ara, desat_per: 'configura' };
    o[M.id] = codi_(M, i + 1);
    return cap.map((k) => (o[k] !== undefined ? o[k] : ''));
  });
  sh.getRange(2, 1, files.length, cap.length).setValues(files);
  Logger.log('Currículum: ' + files.length + ' matèries inicials (del document d\'equips docents 26-27). Reviseu-les al web.');
}

// =============================================================================================
// PAS 56 · Dades públiques (web) i mòdul CALENDARI
// =============================================================================================
// Dades públiques: les demana Netlify (gestio-publics i el build del web) només amb el secret. No hi ha cap dada personal
// que no surti ja al web: nom, especialitat i correu del centre del professorat en actiu, i el calendari publicat.
function publics_(quin) {
  if (quin === 'professorat') return { ok: true, persones: professoratPublic_() };
  if (quin === 'calendari') {
    let c = null; try { c = JSON.parse(llegeixConfig_().calendari_publicat || 'null'); } catch (e) { c = null; }
    return c ? Object.assign({ ok: true }, c) : { ok: false, error: 'no_publicat' };
  }
  if (quin === 'departaments') return depwPublics_();   // PAS 75
  if (quin === 'llibres') return llibresPublics_();       // PAS 88
  if (quin === 'revista') return revistaPublics_();       // PAS 181
  if (quin === 'destacats' || quin === 'noticies') return webPublics_(quin);   // PAS 186
  if (quin === 'fotos') return fotosPublics_();   // PAS 193
  if (quin === 'organigrama') { let o = null; try { o = JSON.parse(llegeixConfig_().organigrama_publicat || 'null'); } catch (e) { o = null; } return o ? Object.assign({ ok: true }, o) : { ok: false, error: 'no_publicat' }; }   // PAS 128
  return { ok: false, error: 'peticio_invalida' };
}
// Professorat en actiu (els substituts en lloc de les persones substituïdes), per ordre del primer cognom
function professoratPublic_() {
  return actiusPlanificacio_().map((p) => ({
    nom: [p.nom, p.cognom1, p.cognom2].filter(Boolean).join(' '),
    especialitat: String(p.especialitat || ''),
    email: /@institutjoanmiro\.cat$/i.test(String(p.email || '').trim()) ? String(p.email).trim().toLowerCase() : '',
    ordre: normNom_([p.cognom1, p.cognom2, p.nom].filter(Boolean).join(' '))
  })).sort((a, b) => a.ordre.localeCompare(b.ordre, 'ca')).map((p) => ({ nom: p.nom, especialitat: p.especialitat, email: p.email }));
}

// PAS 128 · ORGANIGRAMA (El nostre centre › Organigrama). «Publica l'organigrama» (Càrrecs i Ocupació) desa a config ›
// organigrama_publicat una còpia feta amb els càrrecs (c2_carrecs) i torna a construir el web. Només el nom i el primer cognom
// del professorat (com ja surt al web). Els textos en castellà i anglès són els de cada càrrec; si no n'hi ha, el build agafa
// els de src/_data/organigrama.json (o el català). Les seccions sense cap càrrec no es publiquen (el web manté les d'abans).
const NIVELL_WEB_ = { '1r ESO': '1r ESO', '2n ESO': '2n ESO', '3r ESO': '3r ESO', '4t ESO': '4t ESO', '1r BAT': '1r Batxillerat', '2n BAT': '2n Batxillerat' };
function organigramaEstat_() { let o = null; try { o = JSON.parse(llegeixConfig_().organigrama_publicat || 'null'); } catch (e) { o = null; } return o && o.publicat ? o.publicat : null; }
function organigramaDades_() {
  const ss = ssModuls2_(); if (!ss) return null;
  const D = c2Llegeix_(ss), P = {};
  actiusPlanificacio_().forEach((p) => { P[String(p.id_professor)] = [p.nom, p.cognom1].filter(Boolean).join(' '); });
  const noms = (x) => (x.profs || []).map((id) => P[id]).filter(Boolean).join(' / ');
  const et = (x, def) => ({ ca: x.web_ca || def, es: x.web_es || '', en: x.web_en || '' });
  const de = (t) => D.carrecs.filter((x) => x.tipus === t && noms(x));
  const dir = de('directiu'), cap = dir.filter((x) => /^director/i.test(x.nom))[0], adj = dir.filter((x) => /adjunt/i.test(x.nom) && x !== cap)[0];
  const direccio = dir.length ? { directora: cap ? { carrec: et(cap, cap.nom), nom: noms(cap) } : null, adjunt: adj ? { carrec: et(adj, adj.nom), nom: noms(adj) } : null,
    equip: dir.filter((x) => x !== cap && x !== adj).map((x) => ({ carrec: et(x, x.nom), nom: noms(x) })) } : null;
  const ordNiv = (a) => { const i = C2_AMBITS_COORD_.indexOf(a); return i < 0 ? 99 : i; };
  const coordinacions = [['coord_nivell', 'Coordinacions de nivell'], ['cap_departament', 'Caps de departament i àmbit'], ['coordinacio', 'Altres coordinacions']].map((g) => {
    let ll = de(g[0]); if (g[0] === 'coord_nivell') ll = ll.slice().sort((a, b) => ordNiv(a.ambit) - ordNiv(b.ambit));
    return { titol: { ca: g[1], es: '', en: '' }, persones: ll.map((x) => ({ carrec: et(x, g[0] === 'coord_nivell' ? 'Coord. ' + x.ambit : g[0] === 'cap_departament' ? (x.ambit || x.nom.replace(/^Cap de /, '')) : x.nom.replace(/^Coordinació /, 'Coord. ')), nom: noms(x) })) }; })
    .filter((g) => g.persones.length);
  const coordDe = (niv) => { const c = de('coord_nivell'); const x = c.filter((y) => y.ambit === niv)[0] || c.filter((y) => y.ambit === (NIVELLS_BAT.indexOf(niv) >= 0 ? 'Batxillerat' : 'ESO'))[0]; return x ? noms(x) : ''; };
  const tutories = NIVELLS_ESO.concat(NIVELLS_BAT).map((niv) => {
    const T = D.carrecs.filter((x) => x.tipus === 'tutoria' && x.ambit === niv)[0]; if (!T || !noms(T)) return null;
    const tg = D.tutors_grup.filter((t) => t.nivell === niv && T.profs.indexOf(t.id) >= 0), per = {};
    tg.forEach((t) => { (per[t.grup] = per[t.grup] || []).push(P[t.id]); });
    const grups = Object.keys(per).sort().map((g) => ({ grup: g, tutor: per[g].filter(Boolean).join(' / ') }))
      .concat(T.profs.filter((id) => !tg.some((t) => t.id === id)).map((id) => ({ grup: '', tutor: P[id] })).filter((x) => x.tutor));
    return { nivell: { ca: NIVELL_WEB_[niv], es: '', en: '' }, coordinacio: coordDe(niv), grups: grups };
  }).filter(Boolean);
  return { direccio: direccio, coordinacions: coordinacions, tutories: tutories, sense_grup: tutories.filter((n) => n.grups.some((g) => !g.grup)).map((n) => n.nivell.ca) };
}
function organigramaPublica_(ctx) {
  if (!pot_(ctx, 'ocupacio', 'admin')) return { ok: false, error: 'sense_permis' };
  const O = organigramaDades_(); if (!O) return { ok: false, error: 'c2_sense_base' };
  if (!O.direccio && !O.coordinacions.length && !O.tutories.length) return { ok: false, error: 'organigrama_buit' };
  const publicat = { data: ara_(), per: ctx.email };
  posaConfig_('organigrama_publicat', JSON.stringify({ direccio: O.direccio, coordinacions: O.coordinacions, tutories: O.tutories, publicat: publicat }));
  historial_(ctx.email, 'organigrama_publica', FULL.conf, 'organigrama_publicat', (O.direccio ? 'direcció · ' : '') + O.coordinacions.length + ' grups de coordinació · ' + O.tutories.length + ' nivells de tutoria');
  return { ok: true, publicat: publicat, build: llancaBuild_(ctx.cfg), sense_grup: O.sense_grup, resum: { direccio: !!O.direccio, coordinacions: O.coordinacions.reduce((t, g) => t + g.persones.length, 0), tutories: O.tutories.length } };
}

// PAS 75 · Torna a construir el web (build hook de Netlify), si n'hi ha
function llancaBuild_(cfg) {
  const hook = String((cfg || llegeixConfig_()).netlify_build_hook || '').trim();
  if (!hook) return 'sense_hook';
  if (!/^https:\/\/api\.netlify\.com\/build_hooks\//.test(hook)) return 'hook_invalid';
  try { const r = UrlFetchApp.fetch(hook, { method: 'post', muteHttpExceptions: true, payload: '' }); return r.getResponseCode() < 300 ? 'iniciat' : 'error_' + r.getResponseCode(); } catch (e) { return 'error'; }
}

// ------------------------------------------------------------------ PAS 75 · DEPARTAMENTS/ÀMBITS (pàgina web)
// Cada departament/àmbit (Desiderata › Departaments/àmbits) té una pàgina al web, El Nostre Centre › Departaments i àmbits,
// amb el mateix format per a tots. El cap escriu la presentació (amb una imatge opcional), els projectes, les feines d'estiu
// i altres; el professorat (només el nom complet), les matèries per nivell amb el seu professorat i els nivells dels
// criteris de qualificació surten sols. «Publica» (administració) desa una còpia i torna a construir el web.
const FULL_DEPW_ = 'departaments_web', FULL_DEPP_ = 'departaments_publicat';
const CAP_DEPW_ = ['id_departament', 'presentacio', 'imatge', 'miniatura', 'peu_imatge', 'projectes', 'feines_estiu', 'altres', 'data', 'desat_per', 'estat', 'data_tancat', 'tancat_per', 'bloquejada'];   // PAS 79: bloquejada = només l'administració   // PAS 76: estat (tancada = editada i verificada)
const CAP_DEPP_ = ['id_departament', 'slug', 'dades', 'publicat'];
const LLISTES_DEPW_ = { projectes: ['titol', 'text', 'enllac', 'curs'], feines_estiu: ['nivell', 'titol', 'text', 'enllac'], altres: ['titol', 'text', 'enllac'] };
function fullDep_(nom, cap) {
  const ss = SpreadsheetApp.getActive(); let sh = ss.getSheetByName(nom);
  if (!sh) { sh = ss.insertSheet(nom); sh.getRange(1, 1, 1, cap.length).setValues([cap]).setFontWeight('bold'); sh.setFrozenRows(1); return sh; }
  // PAS 76: columnes noves al final (fulls creats abans)
  const ara = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(norm_), falten = cap.filter((k) => ara.indexOf(k) < 0);
  if (falten.length) sh.getRange(1, ara.filter(String).length + 1, 1, falten.length).setValues([falten]).setFontWeight('bold');
  return sh;
}
// PAS 76 · Bloqueig de l'edició: l'administració el posa amb «Bloqueja» o passa sol l'endemà de la data límit
function depwBloqueig_(cfg) {
  const lim = String(cfg.departaments_limit || '').trim(), avui = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const perData = /^\d{4}-\d{2}-\d{2}$/.test(lim) && avui > lim;
  return { limit: /^\d{4}-\d{2}-\d{2}$/.test(lim) ? lim : '', manual: String(cfg.departaments_bloqueig || '') === 'si', perData: perData, bloquejat: perData || String(cfg.departaments_bloqueig || '') === 'si' };
}
const slugDep_ = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'departament';
// «Cognom1 Cognom2, Nom» → «Nom Cognom1 Cognom2»
const nomPublicDep_ = (n) => { const m = /^(.*?),\s*(.+)$/.exec(String(n || '').trim()); return m ? (m[2] + ' ' + m[1]).replace(/\s+/g, ' ').trim() : String(n || '').trim(); };
function depwPot_(ctx, id, deps) {
  if (pot_(ctx, 'departaments', 'admin')) return true;
  if (!pot_(ctx, 'departaments', 'edicio')) return false;
  const p = ctx.persona && String(ctx.persona.id || '');
  return (deps || departaments_()).some((d) => d.id === id && d.cap && d.cap === p);   // PAS 143: sense tornar-los a llegir per a cada departament
}
function depwWeb_() {
  fullDep_(FULL_DEPW_, CAP_DEPW_);
  const o = {}, js = (x) => { try { const v = JSON.parse(x || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  llegeix_(FULL_DEPW_).forEach((r) => { if (r.id_departament) o[r.id_departament] = { presentacio: String(r.presentacio || ''), te_imatge: !!r.imatge, imatge: String(r.imatge || ''), miniatura: String(r.miniatura || ''), peu_imatge: String(r.peu_imatge || ''),
    projectes: js(r.projectes), feines_estiu: js(r.feines_estiu), altres: js(r.altres), data: String(r.data || ''), desat_per: String(r.desat_per || ''),
    estat: r.estat === 'tancada' ? 'tancada' : 'oberta', data_tancat: String(r.data_tancat || ''), tancat_per: String(r.tancat_per || ''), bloquejada: String(r.bloquejada || '') === 'si' }; });
  return o;
}
// Dades automàtiques: professorat de les especialitats (només el nom complet), matèries de les especialitats per nivell amb
// els grups i el professorat de Currículum › Assignacions, i els nivells (per als criteris de qualificació)
function depwAuto_(dep, profs, cur, curg, perMat) {
  const esp = {}; dep.especialitats.forEach((e) => { esp[e] = 1; });
  const professorat = profs.filter((p) => esp[String(p.especialitat || '')]).map((p) => ({ nom: [p.nom, p.cognom1, p.cognom2].filter(Boolean).join(' '), o: normNom_([p.cognom1, p.cognom2, p.nom].filter(Boolean).join(' ')) }))
    .sort((a, b) => a.o.localeCompare(b.o, 'ca')).map((x) => x.nom);
  const mats = {}; cur.forEach((m) => { if (esp[String(m.especialitat || '')]) mats[m.id_materia] = { nivell: m.nivell, materia: m.materia, hores: numCur_(m.hores_a) + numCur_(m.hores_b), docents: {} }; });
  (perMat ? [].concat.apply([], Object.keys(mats).map((k) => perMat[k] || [])) : curg).forEach((r) => { const m = mats[r.id_materia]; if (!m) return; const n = r.professor ? nomPublicDep_(r.professor) : '';   // PAS 143: només les files de les seves matèries
    if (n) { const g = String(r.grup || '').replace(String(r.nivell || ''), '').trim(); (m.docents[n] = m.docents[n] || []).indexOf(g) < 0 && m.docents[n].push(g); } });
  const ord = NIVELLS_ESO.concat(NIVELLS_BAT);
  const materies = Object.keys(mats).map((k) => mats[k]).sort((a, b) => ((ord.indexOf(a.nivell) + 99) % 99 - (ord.indexOf(b.nivell) + 99) % 99) || String(a.materia).localeCompare(String(b.materia), 'ca'))
    .map((m) => ({ nivell: m.nivell, materia: m.materia, hores: m.hores, docents: Object.keys(m.docents).sort((a, b) => a.localeCompare(b, 'ca')).map((n) => ({ nom: n, grups: m.docents[n].filter(Boolean) })) }));
  const nivells = materies.map((m) => m.nivell).filter((n, i, a) => n && a.indexOf(n) === i && ord.indexOf(n) >= 0);
  return { professorat: professorat, materies: materies, nivells: nivells };
}
function depwDades_(ctx) {
  if (!pot_(ctx, 'departaments', 'consulta')) return { ok: false, error: 'sense_permis' };
  const deps = departaments_(), web = depwWeb_(), profs = actiusPlanificacio_(), cur = llegeix_(FULL.cur), curg = llegeix_(FULL.curg);
  const noms = {}; llegeix_(FULL.prof).forEach((p) => { noms[p.id_professor] = [p.nom, p.cognom1, p.cognom2].filter(Boolean).join(' '); });   // PAS 78: també el de la fitxa de prova
  let pub = null; try { pub = JSON.parse(ctx.cfg.departaments_publicat || 'null'); } catch (e) { pub = null; }
  const admin = pot_(ctx, 'departaments', 'admin'), B = depwBloqueig_(ctx.cfg);
  // PAS 76: «edita» = pot canviar el contingut ara (no bloquejat, o administració, i la pàgina oberta); «estat_pot» = pot tancar/obrir
  // PAS 79: bloqueig de tot (data límit o botó) o d'un sol departament/àmbit; el cap d'un departament/àmbit només veu el seu
  const perMat = {}; curg.forEach((r) => { (perMat[r.id_materia] = perMat[r.id_materia] || []).push(r); });   // PAS 143: índex per matèria (abans, cada departament repassava tot el full)
  let ll = deps.map((d) => { const w = web[d.id] || { estat: 'oberta' }; delete w.imatge; const pot = depwPot_(ctx, d.id, deps) && obert_(ctx), bloc = B.bloquejat || !!w.bloquejada;
    return { id: d.id, nom: d.nom, slug: slugDep_(d.nom), especialitats: d.especialitats, cap: d.cap, cap_nom: noms[d.cap] || '', es_meu: pot, bloquejat: bloc,
      edita: pot && (admin || !bloc) && w.estat !== 'tancada', estat_pot: pot && (admin || !bloc), web: w, auto: depwAuto_(d, profs, cur, curg, perMat) }; });
  if (!admin && ll.some((d) => d.es_meu)) ll = ll.filter((d) => d.es_meu);
  return { ok: true, nivell: ctx.nivell('departaments'), obert: obert_(ctx), admin: admin, publicat: pub, bloqueig: B, departaments: ll };
}
const textDep_ = (x, n) => String(x == null ? '' : x).replace(/\r/g, '').trim().slice(0, n);
const enllacDep_ = (x) => { const u = textDep_(x, 500); return !u || /^https?:\/\/[^\s<>"]+$/i.test(u) ? u : null; };
function netejaLlistaDep_(clau, ll, errs) {
  return (Array.isArray(ll) ? ll : []).slice(0, 40).map((x, i) => {
    const o = {}; LLISTES_DEPW_[clau].forEach((k) => { o[k] = k === 'enllac' ? enllacDep_(x && x[k]) : textDep_(x && x[k], k === 'text' ? 1500 : 200); });
    if (o.enllac === null) { errs.push(clau + ' ' + (i + 1) + ': l\'enllaç ha de començar per https://'); o.enllac = ''; }
    return o;
  }).filter((o) => o.titol || o.text || o.enllac);
}
// PAS 76 · Es pot editar si l'edició no està bloquejada (l'administració sí que pot) i la pàgina no està tancada
function depwEditable_(ctx, id) {
  const w = depwWeb_()[id] || {};
  if (!pot_(ctx, 'departaments', 'admin') && (depwBloqueig_(ctx.cfg).bloquejat || w.bloquejada)) return { ok: false, error: 'edicio_bloquejada' };
  if (w.estat === 'tancada') return { ok: false, error: 'pagina_tancada' };
  return null;
}
// PAS 76 · Tanca (editada i verificada) o torna a obrir una pàgina. El cap, si l'edició no està bloquejada; l'administració, sempre
function depwEstat_(ctx, req) {
  const id = String(req.id || ''), estat = req.estat === 'tancada' ? 'tancada' : 'oberta', deps = departaments_();
  if (!deps.some((d) => d.id === id)) return { ok: false, error: 'no_existeix' };
  if (!depwPot_(ctx, id, deps)) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  if (!pot_(ctx, 'departaments', 'admin') && (depwBloqueig_(ctx.cfg).bloquejat || (depwWeb_()[id] || {}).bloquejada)) return { ok: false, error: 'edicio_bloquejada' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const F = filaDepw_(id), r = F.r.slice(), c = (k) => F.cap.indexOf(k);
    r[c('estat')] = estat; r[c('data_tancat')] = estat === 'tancada' ? ara_() : ''; r[c('tancat_per')] = estat === 'tancada' ? ctx.email : '';
    F.sh.getRange(F.fila, 1, 1, r.length).setValues([r]);
    historial_(ctx.email, 'departament_estat', FULL_DEPW_, id, estat);
    marcaVersio_('departaments', ctx.email);
  } finally { lock.releaseLock(); }
  const w = depwWeb_()[id]; delete w.imatge;
  return { ok: true, web: w };
}
// PAS 76 · Administració: data límit d'edició, bloqueig manual i «tanca totes les obertes» (només amb l'edició bloquejada)
function depwAdmin_(ctx, req) {
  if (!pot_(ctx, 'departaments', 'admin')) return { ok: false, error: 'sense_permis' };
  if (req.limit !== undefined) { const l = String(req.limit || '').trim(); if (l && !/^\d{4}-\d{2}-\d{2}$/.test(l)) return { ok: false, error: 'data_invalida' }; posaConfig_('departaments_limit', l); }
  if (req.bloqueig !== undefined) posaConfig_('departaments_bloqueig', req.bloqueig ? 'si' : '');
  // PAS 79: bloqueig d'un sol departament/àmbit (el cap la pot consultar, però no editar, tancar ni obrir)
  if (req.bloqueja_dep) {
    const id = String(req.bloqueja_dep.id || '');
    if (!departaments_().some((d) => d.id === id)) return { ok: false, error: 'no_existeix' };
    const lock = LockService.getScriptLock(); lock.waitLock(20000);
    try { const F = filaDepw_(id), r = F.r.slice(), c = F.cap.indexOf('bloquejada'); r[c] = req.bloqueja_dep.bloquejada ? 'si' : ''; F.sh.getRange(F.fila, 1, 1, r.length).setValues([r]); } finally { lock.releaseLock(); }
    historial_(ctx.email, 'departament_bloqueig', FULL_DEPW_, id, req.bloqueja_dep.bloquejada ? 'bloquejada' : 'desbloquejada');
    marcaVersio_('departaments', ctx.email);
    const w = depwWeb_()[id]; delete w.imatge;
    return { ok: true, bloqueig: depwBloqueig_(llegeixConfig_()), web: w };
  }
  let n = 0;
  if (req.tanca_obertes) {
    const B = depwBloqueig_(llegeixConfig_()); if (!B.bloquejat) return { ok: false, error: 'cal_bloquejar' };
    const web = depwWeb_(), lock = LockService.getScriptLock(); lock.waitLock(20000);
    try { departaments_().forEach((d) => { if ((web[d.id] || {}).estat === 'tancada') return; const F = filaDepw_(d.id), r = F.r.slice(), c = (k) => F.cap.indexOf(k);
      r[c('estat')] = 'tancada'; r[c('data_tancat')] = ara_(); r[c('tancat_per')] = ctx.email; F.sh.getRange(F.fila, 1, 1, r.length).setValues([r]); n++; }); } finally { lock.releaseLock(); }
  }
  historial_(ctx.email, 'departaments_admin', 'config', 'departaments', JSON.stringify({ limit: req.limit, bloqueig: req.bloqueig, tancades: n }));
  marcaVersio_('departaments', ctx.email);
  return { ok: true, bloqueig: depwBloqueig_(llegeixConfig_()), tancades: n };
}
function filaDepw_(id) {
  const sh = fullDep_(FULL_DEPW_, CAP_DEPW_), v = sh.getDataRange().getValues(), cap = v[0].map(norm_), ci = cap.indexOf('id_departament');
  c2Oblida_(sh);   // PAS 143: s'hi escriurà; la propera lectura (depwWeb_) el torna a llegir
  for (let i = 1; i < v.length; i++) if (String(v[i][ci]) === id) return { sh: sh, cap: cap, fila: i + 1, r: v[i] };
  sh.appendRow(cap.map((k) => (k === 'id_departament' ? id : '')));
  return { sh: sh, cap: cap, fila: sh.getLastRow(), r: cap.map((k) => (k === 'id_departament' ? id : '')) };
}
function depwDesa_(ctx, req) {
  const id = String(req.id || ''), deps = departaments_();
  if (!deps.some((d) => d.id === id)) return { ok: false, error: 'no_existeix' };
  if (!depwPot_(ctx, id, deps)) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const ko = depwEditable_(ctx, id); if (ko) return ko;   // PAS 76
  const errs = [], v = { presentacio: textDep_(req.presentacio, 20000), peu_imatge: textDep_(req.peu_imatge, 300) };
  Object.keys(LLISTES_DEPW_).forEach((k) => { v[k] = JSON.stringify(netejaLlistaDep_(k, req[k], errs)); });
  if (errs.length) return { ok: false, error: 'validacio', errors: errs };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const F = filaDepw_(id), r = F.r.slice();
    Object.keys(v).forEach((k) => { const c = F.cap.indexOf(k); if (c >= 0) r[c] = v[k]; });
    if (req.treu_imatge) { const ci = F.cap.indexOf('imatge'); if (r[ci]) { try { DriveApp.getFileById(String(r[ci])).setTrashed(true); } catch (e) { /* ja no hi és */ } } r[ci] = ''; r[F.cap.indexOf('miniatura')] = ''; }
    r[F.cap.indexOf('data')] = ara_(); r[F.cap.indexOf('desat_per')] = ctx.email;
    F.sh.getRange(F.fila, 1, 1, r.length).setValues([r]);
    historial_(ctx.email, 'departament_web', FULL_DEPW_, id, 'presentació i llistes');
    marcaVersio_('departaments', ctx.email);
  } finally { lock.releaseLock(); }
  const w = depwWeb_()[id]; delete w.imatge;
  return { ok: true, web: w };
}
function carpetaDep_(cfg) {
  const id = (String(cfg.carpeta_departaments || '').match(/[-\w]{25,}/) || [''])[0];
  if (id) return DriveApp.getFolderById(id);
  const it = DriveApp.getFoldersByName('GESTIO · Departaments'); return it.hasNext() ? it.next() : DriveApp.createFolder('GESTIO · Departaments');
}
// Imatge de la presentació: el navegador ja l'ha reduïda (JPEG, màx. 1600 px); es desa a Drive i, al full, la miniatura
function depwImatge_(ctx, req) {
  const id = String(req.id || ''), deps = departaments_(), dep = deps.filter((d) => d.id === id)[0];
  if (!dep) return { ok: false, error: 'no_existeix' };
  if (!depwPot_(ctx, id, deps)) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const ko = depwEditable_(ctx, id); if (ko) return ko;   // PAS 76
  const b64 = String(req.b64 || ''), mini = String(req.miniatura || '');
  if (!/^[A-Za-z0-9+/=]+$/.test(b64) || b64.length > 3000000) return { ok: false, error: 'imatge_invalida' };
  if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(mini) || mini.length > 45000) return { ok: false, error: 'imatge_invalida' };
  let carpeta; try { carpeta = carpetaDep_(ctx.cfg); } catch (e) { return { ok: false, error: 'carpeta_sense_acces' }; }
  const f = carpeta.createFile(Utilities.newBlob(Utilities.base64Decode(b64), 'image/jpeg', 'departament-' + slugDep_(dep.nom) + '.jpg'));
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const F = filaDepw_(id), r = F.r.slice(), ci = F.cap.indexOf('imatge');
    if (r[ci]) { try { DriveApp.getFileById(String(r[ci])).setTrashed(true); } catch (e) { /* ja no hi és */ } }
    r[ci] = f.getId(); r[F.cap.indexOf('miniatura')] = mini; r[F.cap.indexOf('data')] = ara_(); r[F.cap.indexOf('desat_per')] = ctx.email;
    F.sh.getRange(F.fila, 1, 1, r.length).setValues([r]);
    historial_(ctx.email, 'departament_imatge', FULL_DEPW_, id, f.getId());
  } finally { lock.releaseLock(); }
  const w = depwWeb_()[id]; delete w.imatge;
  return { ok: true, web: w };
}
// Publica: una còpia de cada departament (sense dades personals: només noms del professorat) i torna a construir el web
function depwPublica_(ctx) {
  if (!pot_(ctx, 'departaments', 'admin')) return { ok: false, error: 'sense_permis' };
  const web = depwWeb_(), deps = departaments_().filter((d) => (web[d.id] || {}).estat === 'tancada'), profs = actiusPlanificacio_(), cur = llegeix_(FULL.cur), curg = llegeix_(FULL.curg), ara = ara_();
  const nomCap = {}; llegeix_(FULL.prof).forEach((p) => { if (!esProva_(p)) nomCap[p.id_professor] = [p.nom, p.cognom1, p.cognom2].filter(Boolean).join(' '); });   // PAS 80: el cap surt destacat (les fitxes de prova no es publiquen)
  // PAS 76: només es publiquen les pàgines tancades (editades i verificades)
  if (!deps.length) return { ok: false, error: 'cap_tancada' };
  const files = deps.map((d) => { const w = web[d.id] || {}, a = depwAuto_(d, profs, cur, curg);
    const dades = { id: d.id, nom: d.nom, slug: slugDep_(d.nom), especialitats: d.especialitats, presentacio: w.presentacio || '', peu_imatge: w.peu_imatge || '', imatge: w.imatge || '',
      projectes: w.projectes || [], feines_estiu: w.feines_estiu || [], altres: w.altres || [], professorat: a.professorat, cap: nomCap[d.cap] || '', materies: a.materies, nivells: a.nivells };
    return [d.id, dades.slug, JSON.stringify(dades).slice(0, 49000), ara]; });
  const sh = fullDep_(FULL_DEPP_, CAP_DEPP_);
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, CAP_DEPP_.length).clearContent();
  if (files.length) sh.getRange(2, 1, files.length, CAP_DEPP_.length).setNumberFormat('@').setValues(files);
  const meta = { data: ara, per: ctx.email, n: files.length };
  posaConfig_('departaments_publicat', JSON.stringify(meta));
  historial_(ctx.email, 'departaments_publica', FULL_DEPP_, '', files.length + ' departaments/àmbits');
  return { ok: true, publicat: meta, build: llancaBuild_(ctx.cfg) };
}
// Per al build del web (acció «publics», amb el secret): els departaments publicats i les imatges (base64)
function depwPublics_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(FULL_DEPP_);
  if (!sh || sh.getLastRow() < 2) return { ok: false, error: 'no_publicat' };
  const deps = llegeix_(FULL_DEPP_).map((r) => { try { return JSON.parse(r.dades); } catch (e) { return null; } }).filter(Boolean), imatges = {};
  deps.forEach((d) => { if (d.imatge) { try { imatges[d.slug] = Utilities.base64Encode(DriveApp.getFileById(d.imatge).getBlob().getBytes()); } catch (e) { /* sense accés */ } } delete d.imatge; d.te_imatge = !!imatges[d.slug]; });
  let meta = null; try { meta = JSON.parse(llegeixConfig_().departaments_publicat || 'null'); } catch (e) { meta = null; }
  return { ok: true, publicat: meta, departaments: deps, imatges: imatges };
}

// ------------------------------------------------------------------ CALENDARI
const NIVELLS_CAL_ = ['1r ESO', '2n ESO', '3r ESO', '4t ESO', '1r BAT', '2n BAT', 'Professorat'];   // PAS 58: Professorat = només el professorat
const CATEGORIES_CAL_ = ['General', 'Intern'];
// Tipus de data clau: els set primers són els de la pàgina Secretaria › Calendari escolar; els trimestres, només interns
const TIPUS_DATA_CAL_ = ['inici', 'darrer', 'darrerBat', 'festiu', 'local', 'lliure', 'vacances', 'trimestre1', 'trimestre2', 'trimestre3'];   // PAS 57: trimestres amb inici i final
const DATES_CAL_PER_DEFECTE_ = { curs: '2026-2027', dates: [
  { des: '2026-09-08', tipus: 'inici' },
  { des: '2026-09-08', fins: '2026-11-30', tipus: 'trimestre1' },
  { des: '2026-09-11', tipus: 'festiu', nom: { ca: 'Diada Nacional de Catalunya', es: 'Diada Nacional de Cataluña', en: 'Catalonia National Day' } },
  { des: '2026-10-09', tipus: 'lliure' },
  { des: '2026-10-12', tipus: 'festiu', nom: { ca: 'Festa Nacional d’Espanya', es: 'Fiesta Nacional de España', en: 'Spanish National Day' } },
  { des: '2026-12-01', fins: '2027-03-05', tipus: 'trimestre2' },
  { des: '2026-12-07', tipus: 'lliure' },
  { des: '2026-12-08', tipus: 'festiu', nom: { ca: 'La Immaculada', es: 'La Inmaculada', en: 'Immaculate Conception' } },
  { des: '2026-12-22', fins: '2027-01-07', tipus: 'vacances', nom: { ca: 'Vacances de Nadal', es: 'Vacaciones de Navidad', en: 'Christmas holidays' } },
  { des: '2027-02-08', tipus: 'lliure' },
  { des: '2027-03-08', fins: '2027-06-21', tipus: 'trimestre3' },
  { des: '2027-03-20', fins: '2027-03-29', tipus: 'vacances', nom: { ca: 'Vacances de Setmana Santa', es: 'Vacaciones de Semana Santa', en: 'Easter holidays' } },
  { des: '2027-05-01', tipus: 'festiu', nom: { ca: 'Festa del Treball', es: 'Fiesta del Trabajo', en: 'Labour Day' } },
  { des: '2027-05-17', tipus: 'local' },
  { des: '2027-05-27', tipus: 'lliure' },
  { des: '2027-05-28', tipus: 'local' },
  { des: '2027-06-17', tipus: 'darrerBat' },
  { des: '2027-06-21', tipus: 'darrer' }] };
const isoValid_ = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return false; const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]; };
const pad2_ = (n) => (n < 10 ? '0' : '') + n;
function datesCalendari_(cfg) {
  let d = null; try { d = JSON.parse((cfg || llegeixConfig_()).calendari_dates || 'null'); } catch (e) { d = null; }
  return d && Array.isArray(d.dates) && d.dates.length ? d : JSON.parse(JSON.stringify(DATES_CAL_PER_DEFECTE_));
}
function fullCalendari_() {
  const ss = SpreadsheetApp.getActive(), nou = !ss.getSheetByName(FULL.cal), sh = assegura_(FULL.cal);
  if (nou) sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).setNumberFormat('@');   // dates com a text (AAAA-MM-DD)
  return sh;
}
const filaCal_ = (r) => ({ id: r.id_event, data_inici: r.data_inici, data_fi: r.data_fi || '', hora: r.hora || '', categoria: r.categoria || 'Intern',
  nivells: String(r.nivells || '').split('|').map((x) => x.trim()).filter(Boolean), descripcio: r.descripcio || '', data: r.data || '', desat_per: r.desat_per || '' });
const esdevenimentsCal_ = () => llegeix_(FULL.cal).filter((r) => r.id_event && r.data_inici).map(filaCal_)
  .sort((a, b) => (a.data_inici + (a.hora || '99')).localeCompare(b.data_inici + (b.hora || '99')));
function calendariDades_(ctx) {
  if (!pot_(ctx, 'calendari', 'consulta')) return { ok: false, error: 'sense_permis' };
  const cfg = ctx.cfg || llegeixConfig_();
  let pub = null; try { pub = JSON.parse(cfg.calendari_publicat || 'null'); } catch (e) { pub = null; }
  return { ok: true, esquema: ESQUEMA, nivell: ctx.nivell('calendari'), obert: obert_(ctx), nivells: NIVELLS_CAL_, tipus: TIPUS_DATA_CAL_,
    esdeveniments: esdevenimentsCal_(), dates: datesCalendari_(cfg), publicat: pub ? { data: pub.publicat, per: pub.per, n: (pub.esdeveniments || []).length } : null,
    build_hook: !!String(cfg.netlify_build_hook || '').trim() };
}
// Valida i normalitza un esdeveniment (retorna { e } o { error })
function netEsdeveniment_(x) {
  const e = { id: String(x.id || '').trim(), data_inici: String(x.data_inici || '').trim(), data_fi: String(x.data_fi || '').trim(), hora: String(x.hora || '').trim().slice(0, 20),
    categoria: CATEGORIES_CAL_.indexOf(x.categoria) >= 0 ? x.categoria : '', descripcio: String(x.descripcio || '').replace(/\s+/g, ' ').trim().slice(0, 300),
    nivells: (Array.isArray(x.nivells) ? x.nivells : String(x.nivells || '').split('|')).map((n) => String(n).trim()).filter((n) => NIVELLS_CAL_.indexOf(n) >= 0) };
  const nom = e.descripcio || e.data_inici || 'Esdeveniment';
  if (!isoValid_(e.data_inici)) return { error: nom + ': cal una data d\'inici vàlida.' };
  if (e.data_fi && (!isoValid_(e.data_fi) || e.data_fi < e.data_inici)) return { error: nom + ': la data final ha de ser igual o posterior a la d\'inici.' };
  if (e.data_fi === e.data_inici) e.data_fi = '';
  if (!e.categoria) return { error: nom + ': cal triar la categoria (General o Intern).' };
  if (!e.descripcio) return { error: e.data_inici + ': cal una descripció.' };
  e.nivells = NIVELLS_CAL_.filter((n) => e.nivells.indexOf(n) >= 0);
  return { e: e };
}
// Desa de cop els esdeveniments nous o canviats (sense id = nou) i esborra els de req.esborra
function calendariDesa_(ctx, req) {
  if (!pot_(ctx, 'calendari', 'edicio')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const nets = [], err = [];
  (req.esdeveniments || []).slice(0, 500).forEach((x) => { const r = netEsdeveniment_(x || {}); if (r.error) err.push(r.error); else nets.push(r.e); });
  if (err.length) return { ok: false, error: 'calendari_invalid', errors: err.slice(0, 20) };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = fullCalendari_(), vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_), ci = cap.indexOf('id_event'), fila = {};
    let max = 0;
    for (let i = 1; i < vals.length; i++) { const id = String(vals[i][ci] || ''); if (id) fila[id] = i + 1; max = Math.max(max, Number(id.replace(/\D/g, '')) || 0); }
    const ids = [], ara = ara_(), nous = [], desats = [];
    nets.forEach((e) => {
      if (!e.id || !fila[e.id]) e.id = 'EV-' + ('00000' + (++max)).slice(-5);
      const o = { id_event: e.id, data_inici: e.data_inici, data_fi: e.data_fi, hora: e.hora, categoria: e.categoria, nivells: e.nivells.join('|'), descripcio: e.descripcio, data: ara, desat_per: ctx.email };
      const r = cap.map((k) => (o[k] == null ? '' : o[k]));
      if (fila[e.id]) sh.getRange(fila[e.id], 1, 1, cap.length).setValues([r]); else nous.push(r);
      ids.push(e.id); desats.push(filaCal_(o));
    });
    if (nous.length) sh.getRange(sh.getLastRow() + 1, 1, nous.length, cap.length).setNumberFormat('@').setValues(nous);
    const esb = (req.esborra || []).map(String).filter((id) => fila[id]).map((id) => fila[id]).sort((a, b) => b - a);
    esb.forEach((f) => sh.deleteRow(f));
    if (ids.length || esb.length) { historial_(ctx.email, 'calendari_desa', FULL.cal, ids.concat((req.esborra || []).filter((id) => fila[id])).join(' ').slice(0, 200), ids.length + ' desats, ' + esb.length + ' esborrats'); marcaVersio_('calendari', ctx.email); }
    // PAS 73: resposta lleugera (els esdeveniments desats i els esborrats); el client els combina amb els que ja té
    return { ok: true, ids: ids, esborrats: esb.length, desats: desats, esborrats_ids: (req.esborra || []).map(String).filter((id) => fila[id]) };
  } finally { lock.releaseLock(); }
}
function netDatesCal_(d) {
  const err = [], net = { curs: String(d && d.curs || '').trim(), dates: [] };
  if (!/^\d{4}-\d{4}$/.test(net.curs) || Number(net.curs.slice(5)) !== Number(net.curs.slice(0, 4)) + 1) err.push('El curs ha de tenir la forma 2026-2027.');
  ((d && d.dates) || []).forEach((x, i) => {
    const e = { des: String(x.des || '').trim(), tipus: String(x.tipus || '') }, n = 'Fila ' + (i + 1);
    if (TIPUS_DATA_CAL_.indexOf(e.tipus) < 0) return err.push(n + ': tipus desconegut.');
    if (!isoValid_(e.des)) return err.push(n + ': cal una data vàlida.');
    const fins = String(x.fins || '').trim();
    if (fins && fins !== e.des) { if (!isoValid_(fins) || fins < e.des) return err.push(n + ': la data final ha de ser posterior a la inicial.'); e.fins = fins; }
    const nom = {}; ['ca', 'es', 'en'].forEach((L) => { const t = String((x.nom || {})[L] || '').trim().slice(0, 120); if (t) nom[L] = t; });
    if (Object.keys(nom).length) { if (!nom.ca) return err.push(n + ': si poseu un nom, cal en català.'); nom.es = nom.es || nom.ca; nom.en = nom.en || nom.ca; e.nom = nom; }
    net.dates.push(e);
  });
  ['inici', 'darrer'].forEach((t) => { const k = net.dates.filter((x) => x.tipus === t).length; if (k !== 1) err.push(t === 'inici' ? 'Cal exactament un «Inici de classes».' : 'Cal exactament un «Darrer dia de classe d\'ESO».'); });
  net.dates.sort((a, b) => a.des.localeCompare(b.des));
  return { net: net, errors: err };
}
function calendariDatesDesa_(ctx, req) {
  if (!pot_(ctx, 'calendari', 'edicio')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const r = netDatesCal_(req.dates || {});
  if (r.errors.length) return { ok: false, error: 'calendari_invalid', errors: r.errors.slice(0, 20) };
  posaConfig_('calendari_dates', JSON.stringify(r.net));
  historial_(ctx.email, 'calendari_dates', 'config', 'calendari_dates', r.net.dates.length + ' dates');
  marcaVersio_('calendari', ctx.email);
  return { ok: true, dates: r.net };
}
// Publica: dates clau (sense els trimestres) i esdeveniments «General» → config › calendari_publicat (el llegeix el build del web)
function snapshotCalendari_(cfg) {
  const D = datesCalendari_(cfg), pub = ['inici', 'darrer', 'darrerBat', 'festiu', 'local', 'lliure', 'vacances'];
  const dates = D.dates.filter((x) => pub.indexOf(x.tipus) >= 0);
  const mesDe = (s) => ({ any: Number(s.slice(0, 4)), mes: Number(s.slice(5, 7)) });
  const ini = dates.filter((x) => x.tipus === 'inici')[0], fi = dates.filter((x) => x.tipus === 'darrer')[0];
  const esd = esdevenimentsCal_().filter((e) => e.categoria === 'General').map((e) => {
    const o = { des: e.data_inici, text: e.descripcio }; if (e.data_fi) o.fins = e.data_fi; if (e.hora) o.hora = e.hora; if (e.nivells.length) o.nivells = e.nivells; return o; });
  return { curs: D.curs, inici: ini ? mesDe(ini.des) : null, final: fi ? mesDe(fi.des) : null, dates: dates, esdeveniments: esd };
}
function calendariPublica_(ctx) {
  if (!pot_(ctx, 'calendari', 'admin')) return { ok: false, error: 'sense_permis' };
  const cfg = llegeixConfig_(), s = snapshotCalendari_(cfg);
  if (!s.inici || !s.final) return { ok: false, error: 'calendari_invalid', errors: ['Falten l\'inici de classes o el darrer dia d\'ESO a les dates clau.'] };
  s.publicat = ara_(); s.per = ctx.email;
  posaConfig_('calendari_publicat', JSON.stringify(s));
  historial_(ctx.email, 'calendari_publica', 'config', 'calendari_publicat', s.esdeveniments.length + ' esdeveniments, ' + s.dates.length + ' dates');
  const build = llancaBuild_(cfg);
  return { ok: true, n: s.esdeveniments.length, dates: s.dates.length, build: build, publicat: { data: s.publicat, per: s.per, n: s.esdeveniments.length } };
}

// Importació del full del calendari (columnes J = data, K = esdeveniment). La data buida = la de la fila anterior.
// Formats: 1/9 · 14-16/9 · 15/9-15/10 · 25/1 al 26/2 · 10 al 17/12 · 1 a 3/6 · 08/03/2027 · 19, 20,23 i 24/11
function anyCal_(curs, mes) { const a = Number(String(curs || '').slice(0, 4)) || 2026; return mes >= 8 ? a : a + 1; }
function parseDataCal_(txt, curs) {
  const s = String(txt || '').trim().replace(/\s+(?:al|a)\s+/gi, '-').replace(/\s*-\s*/g, '-').replace(/\s*\/\s*/g, '/');
  const iso = (d, m, y) => { const yy = y ? Number(y) : anyCal_(curs, Number(m)), r = yy + '-' + pad2_(Number(m)) + '-' + pad2_(Number(d)); return isoValid_(r) ? r : ''; };
  let m;
  if ((m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?-(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/.exec(s))) { const a = iso(m[1], m[2], m[3]), b = iso(m[4], m[5], m[6]); return a && b && b >= a ? [{ des: a, fins: b }] : []; }
  if ((m = /^(\d{1,2})-(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/.exec(s))) { const a = iso(m[1], m[3], m[4]), b = iso(m[2], m[3], m[4]); return a && b && b >= a ? [{ des: a, fins: b }] : []; }
  if ((m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/.exec(s))) { const a = iso(m[1], m[2], m[3]); return a ? [{ des: a }] : []; }
  if ((m = /^([\d\s,i]+)\/(\d{1,2})(?:\/(\d{4}))?$/.exec(s))) {
    const dies = m[1].split(/\s*(?:,|\bi\b)\s*/).map(Number).filter((x) => x > 0).sort((a, b) => a - b), out = [];
    dies.forEach((d) => { const a = iso(d, m[2], m[3]); if (!a) return; const u = out[out.length - 1];
      if (u && Number((u.fins || u.des).slice(8)) === d - 1) u.fins = a; else out.push({ des: a }); });
    return out;
  }
  return [];
}
function separaHoraCal_(t) {
  const s = String(t || '').replace(/\s+/g, ' ').trim(), m = /^(\d{1,2}[:.]\d{2})(?:\s*-\s*(\d{1,2}[:.]\d{2}))?\s+(.*)$/.exec(s);
  if (m) return { hora: m[1].replace('.', ':') + (m[2] ? '-' + m[2].replace('.', ':') : ''), text: m[3].trim() };
  const f = /^(.*\S)\s*-\s*(\d{1,2}:\d{2})$/.exec(s);   // «Xerrada … - 11:45»
  return f ? { hora: f[2], text: f[1].trim() } : { hora: '', text: s };
}
const PROF_CAL_ = /\breuni[oó](?![a-z])(?!.*fam[ií]li)|claustre|formaci[oó].*professorat|professorat nou|preparaci[oó] (del )?curs|equip impulsor|consell escolar|\bXCL\b|^(\d+[ar] )?avaluaci[oó]|^pre-avaluaci|^avaluacions|^av\. final|caps de departament/i;
function nivellsCal_(t) {
  let s = ' ' + String(t || '').replace(/batxillerat|batx\.?|\bbat\b/gi, 'BAT') + ' ';
  const out = {}, ord = { 1: '1r', 2: '2n', 3: '3r', 4: '4t' };
  s = s.replace(/((?:\b[1-4](?:r|n|t|er|º)?\s*(?:,|\bi\b|\by\b|\ba\b|-|\/)?\s*)+)(?:de\s+)?(ESO|BAT)\b/gi, (tot, nums, etapa) => {
    const E = etapa.toUpperCase(); let ns = (nums.match(/[1-4]/g) || []).map(Number); const iv = /([1-4])\D*\ba\b\D*([1-4])/.exec(nums);
    if (iv) for (let k = Number(iv[1]); k <= Number(iv[2]); k++) ns.push(k);
    ns.forEach((n) => { if (E === 'BAT' && n > 2) return; out[ord[n] + ' ' + E] = 1; }); return ' '; });
  if (/\bESO\b/i.test(s)) NIVELLS_CAL_.slice(0, 4).forEach((n) => { out[n] = 1; });
  if (/\bBAT\b/.test(s)) NIVELLS_CAL_.slice(4, 6).forEach((n) => { out[n] = 1; });
  // Reunions, claustres, formació i sessions d'avaluació: només el professorat
  if (PROF_CAL_.test(String(t || ''))) return ['Professorat'];
  return NIVELLS_CAL_.filter((n) => out[n]);
}
// General = el que interessa a les famílies (es publica); la resta, Intern. Es revisa després al web.
const GENERAL_CAL_ = /\binici (de )?classes|\binici .{0,12}trimestre|\bfi del .{0,4}trimestre|final classes|acaben les classes|[uú]ltim dia de classes|vacances|fam[ií]lies|portes obertes|sant jordi|castanyada|carnestoltes|\bPAU\b|intercanvi|ex[aà]mens|recuperaci|proves|butllet|festa local/i;
const CLAU_CAL_ = /^(festiu|lliure disposici[oó]|festa local|inici vacances|inici 1r trimestre.*)\s*$/i;
// «Inici segon trimestre» / «Inici classes 3r trimestre» → dates clau trimestre2 i trimestre3
const TRIM_CAL_ = [[/^inici (?:de )?(?:classes )?(?:del? )?(?:primer|1r) trimestre/i, 'trimestre1', 'des'], [/^fi (?:del? )?(?:primer|1r) trimestre/i, 'trimestre1', 'fins'],
  [/^inici (?:de )?(?:classes )?(?:del? )?(?:segon|2n) trimestre/i, 'trimestre2', 'des'], [/^fi (?:del? )?(?:segon|2n) trimestre/i, 'trimestre2', 'fins'],
  [/^inici (?:de )?(?:classes )?(?:del? )?(?:tercer|3r) trimestre/i, 'trimestre3', 'des'], [/^fi (?:del? )?(?:tercer|3r) trimestre/i, 'trimestre3', 'fins']];   // ja són a les dates clau
function llegeixFullCalendari_(cfg) {
  const id = (String(cfg.font_calendari || '').match(/[-\w]{25,}/) || [''])[0];
  if (!id) throw new Error('Falta config › font_calendari');
  const ss = SpreadsheetApp.openById(id), files = [];
  String(cfg.font_calendari_pestanyes || '').split('|').map((x) => x.trim()).filter(Boolean).forEach((nom) => {
    const sh = ss.getSheetByName(nom); if (!sh || sh.getLastRow() < 1) return;
    sh.getRange(1, 10, sh.getLastRow(), 2).getDisplayValues().forEach((r) => files.push([r[0], r[1]]));
  });
  return files;
}
// files: [[data, text]] → esdeveniments nets (sense els que ja hi són: mateixa data i descripció)
function esdevenimentsDeFull_(files, curs, existents) {
  const vist = {}, nous = [], dubtes = [], trimestres = {};
  (existents || []).forEach((e) => { vist[e.data_inici + '|' + normNom_(e.descripcio)] = 1; });
  let ant = [];
  files.forEach((r) => {
    const d = String(r[0] || '').trim(), t = String(r[1] || '').trim();
    if (d) ant = parseDataCal_(d, curs);
    if (!t) return;
    if (d && !ant.length) { dubtes.push(d + ' · ' + t); return; }
    if (!ant.length) return;
    const h = separaHoraCal_(t);
    TRIM_CAL_.forEach((tr) => { const k = tr[1] + '.' + tr[2]; if (tr[0].test(h.text) && !trimestres[k]) trimestres[k] = ant[0].des; });
    if (CLAU_CAL_.test(t)) return;
    ant.forEach((x) => {
      const k = x.des + '|' + normNom_(h.text); if (vist[k]) return; vist[k] = 1;
      nous.push({ data_inici: x.des, data_fi: x.fins || '', hora: h.hora, categoria: GENERAL_CAL_.test(h.text) ? 'General' : 'Intern', nivells: nivellsCal_(h.text), descripcio: h.text });
    });
  });
  return { nous: nous, dubtes: dubtes, trimestres: trimestres };
}
// Posa a les dates clau l'inici del 2n i del 3r trimestre trobats al full (si canvien)
function aplicaTrimestresCal_(cfg, trim, email) {
  const D = datesCalendari_(cfg); let canvi = false;
  Object.keys(trim || {}).forEach((k) => { const t = k.split('.')[0], camp = k.split('.')[1]; let x = D.dates.filter((d) => d.tipus === t)[0];
    if (!x) { x = { des: trim[k], tipus: t }; D.dates.push(x); canvi = true; }
    if (x[camp] !== trim[k]) { x[camp] = trim[k]; canvi = true; } });
  D.dates.forEach((d) => { if (/^trimestre/.test(d.tipus) && d.fins && d.fins < d.des) delete d.fins; });
  if (!canvi) return null;
  const r = netDatesCal_(D); if (r.errors.length) return null;
  posaConfig_('calendari_dates', JSON.stringify(r.net)); historial_(email, 'calendari_dates', 'config', 'calendari_dates', 'trimestres del full: ' + JSON.stringify(trim));
  return trim;
}
function calendariImporta_(ctx, req) {
  if (!pot_(ctx, 'calendari', 'admin')) return { ok: false, error: 'sense_permis' };
  const cfg = llegeixConfig_(), D = datesCalendari_(cfg);
  let files; try { files = llegeixFullCalendari_(cfg); } catch (e) { return { ok: false, error: 'font_inaccessible', detall: String(e.message || e) }; }
  const r = esdevenimentsDeFull_(files, D.curs || cfg.curs, esdevenimentsCal_());
  const resum = { general: r.nous.filter((e) => e.categoria === 'General').length, intern: r.nous.filter((e) => e.categoria === 'Intern').length };
  if (req.prova) return { ok: true, prova: true, n: r.nous.length, resum: resum, mostra: r.nous.slice(0, 8), dubtes: r.dubtes.slice(0, 20), trimestres: r.trimestres };
  const trim = aplicaTrimestresCal_(cfg, r.trimestres, ctx.email);
  if (!r.nous.length) return { ok: true, n: 0, resum: resum, dubtes: r.dubtes.slice(0, 20), esdeveniments: esdevenimentsCal_(), trimestres: trim, dates: datesCalendari_(llegeixConfig_()) };
  const d = calendariDesa_(ctx, { esdeveniments: r.nous });
  if (!d.ok) return d;
  return { ok: true, n: r.nous.length, resum: resum, dubtes: r.dubtes.slice(0, 20), esdeveniments: d.esdeveniments, trimestres: trim, dates: datesCalendari_(llegeixConfig_()) };
}
// Execució manual des de l'editor (la mateixa importació que el botó «Importa del full» del web)
function importaCalendari() {
  const cfg = llegeixConfig_(), D = datesCalendari_(cfg), r = esdevenimentsDeFull_(llegeixFullCalendari_(cfg), D.curs || cfg.curs, esdevenimentsCal_());
  const ctx = { email: 'importaCalendari', nivell: () => 'admin', cfg: cfg, global: true };
  if (r.nous.length) calendariDesa_(ctx, { esdeveniments: r.nous });
  aplicaTrimestresCal_(cfg, r.trimestres, 'importaCalendari');
  Logger.log('Calendari: ' + r.nous.length + ' esdeveniments nous.' + (r.dubtes.length ? ' Dates no reconegudes: ' + r.dubtes.join(' | ') : ''));
}

// =============================================================================================
// PAS 57 · OCUPACIÓ (hores fixes del professorat), càrrecs, atenció individual multinivell i reunions de nivell
// =============================================================================================
// Multinivell: atenció individual, nivell ESO-BAT o grup «X» (sense grup-classe)
const esMultinivell_ = (materia, nivell, grup) => /aten[cç]i[oó] individual|acollida/i.test(String(materia || '')) || nivell === NIVELL_MULTI || / X( \d+)?$/.test(String(grup || ''));
// Reduccions de guàrdia [clau (columna del full professorat), nom, codi]
const REDUCCIONS_GUARDIA = [
  ['rg_diversitat', 'R. Com. Diversitat', 'ra'], ['rg_convivencia', 'R. Convivència', 'ra'], ['rg_digital', 'R. Digital', 'ra'], ['rg_genere', 'R. Gènere', 'ra'],
  ['rg_linguistica', 'R. Lingüística', 'ra'], ['rg_erasmus', 'R. Erasmus', 'ra'], ['rg_comp_lectora', 'R. X. Comp. Lectora', 'ra'],
  ['rg_intercanvis', 'Pla d\'intercanvis', 'hc'], ['rg_families', 'Atenció a famílies', 'hc'], ['rg_coordinacio', 'Càrrec de coordinació', 'hc'],
  ['rg_55', 'Red. guàrdia 55', 'hc'], ['rg_consell', 'Consell Escolar', 'hc'], ['rg_altres', 'Altres', 'hc']];
const OBJECTIU_OCUPACIO = { lectives: 18, guardies: 4, total: 22 };
const FACTOR_JORNADA = { 'Sencera': 1, '1/2': 0.5, '⅔': 2 / 3 };
const CARRECS_PER_DEFECTE = ['Director/a', 'Cap d\'estudis', 'Secretari/ària', 'Coordinador/a pedagògic/a', 'Cap d\'estudis adjunt/a', 'Adjunt/a de direcció',
  'Coordinació de nivell 1r ESO', 'Coordinació de nivell 2n ESO', 'Coordinació de nivell 3r ESO', 'Coordinació de nivell 4t ESO', 'Coordinació de nivell 1r BAT', 'Coordinació de nivell 2n BAT',
  'Coordinació digital', 'Coordinació lingüística', 'Coordinació de convivència', 'Coordinació de coeducació i gènere', 'Coordinació Erasmus+', 'Coordinació de riscos laborals',
  'Comissió d\'atenció a la diversitat', 'Coordinació de comprensió lectora', 'Pla d\'intercanvis', 'Consell Escolar', 'Biblioteca'];
// Les columnes de les reduccions de guàrdia són al full professorat (no són camps de la graella del Professorat)
function columnesOcupacio_() {
  const sh = fullModul_(MODULS.professorat, campsDe_('professorat', true)), cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_);
  const falten = REDUCCIONS_GUARDIA.map((x) => x[0]).filter((k) => cap.indexOf(k) < 0);
  if (falten.length) sh.getRange(1, cap.length + 1, 1, falten.length).setValues([falten]).setFontWeight('bold');
  return sh;
}
function carrecsLlista_(cfg) {
  let l = null; try { l = JSON.parse((cfg || llegeixConfig_()).carrecs || 'null'); } catch (e) { l = null; }
  return Array.isArray(l) && l.length ? l.map(String) : CARRECS_PER_DEFECTE.slice();
}
// Càrrecs que surten sols: tutor/a de cada grup-classe i cap de cada departament/àmbit
function carrecsAutomatics_(cfg) {
  const GN = grupsNivell_(cfg), o = [];
  NIVELLS_ESO.concat(NIVELLS_BAT).forEach((n) => (GN[n] || []).forEach((g) => o.push('Tutor/a ' + g)));
  departaments_().forEach((d) => o.push('Cap de ' + d.nom));
  return o;
}
const partsCarrec_ = (c) => String(c || '').split(/\s*·\s*/).map((x) => x.trim()).filter(Boolean);
const esCoordNivell_ = (c) => /coordinaci[oó] de nivell|coord\.? (de )?nivell/i.test(c);
// Edat a la data de referència del curs (config › reduccio_55_referencia, MM-DD de l'any d'inici)
function edatCurs_(dataNaix, cfg) {
  const s = String(dataNaix || '').trim(); let y, m, d, x;
  if ((x = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) { y = +x[1]; m = +x[2]; d = +x[3]; } else if ((x = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(s))) { y = +x[3]; m = +x[2]; d = +x[1]; } else return null;
  const a = Number(String(cfg.curs || '').slice(0, 4)) || new Date().getFullYear(), r = /^(\d{2})-(\d{2})$/.exec(String(cfg.reduccio_55_referencia || '09-01')) || [0, '09', '01'];
  let e = a - y; if (Number(r[1]) < m || (Number(r[1]) === m && Number(r[2]) < d)) e--;
  return e;
}
// Tutors de cada docent (pel nom del Currículum; la persona substituïda compta com el substitut)
function tutoriesCurriculum_() {
  const AL = aliesSubstitucio_(), o = {}, ambMateria = {};
  const posa = (prof, nivell, grup) => { const n = AL[prof] ? AL[prof].nom : prof; (o[n] = o[n] || []).push({ nivell: nivell, grup: grup }); };
  llegeix_(FULL.curg).forEach((r) => { if (!/^tutoria/i.test(String(r.materia || ''))) return; ambMateria[r.grup] = 1; if (r.professor) posa(r.professor, r.nivell, r.grup); });
  // PAS 89: grups-classe sense la matèria Tutoria al Currículum: el tutor/a es posa a Currículum › Assignacions › Càrrecs
  const ex = tutorsExtra_(), noms = {}; llegeix_(FULL.prof).forEach((p) => { noms[p.id_professor] = nomCognoms_(p); });
  Object.keys(ex).forEach((g) => { if (!ambMateria[g] && noms[ex[g]]) posa(noms[ex[g]], g.replace(/\s+\S+$/, ''), g); });
  return o;
}
// PAS 126 · Càrrecs de cada docent segons el mòdul Càrrecs i Ocupació (full c2_carrecs de la base dels mòduls 2), amb la
// tutoria de grup-classe si ja s'ha decidit (c2_tutors_grup, Currículum 2 › Grups concrets). null si encara no n'hi ha.
function carrecsC2PerDocent_() {
  let ss = null; try { ss = ssModuls2_(); } catch (e) { ss = null; }
  if (!ss || !ss.getSheetByName(C2_CAR_)) return null;
  const D = c2Llegeix_(ss), o = {}, tg = {};
  D.tutors_grup.forEach((t) => { tg[t.id + '|' + t.nivell] = t.grup; });
  const de = (id) => (o[id] = o[id] || { carrecs: [], tutor: [], coordNiv: false, red: { directiu: 0, coordinacio: 0, tutoria: {} } });
  D.carrecs.forEach((x) => (x.profs || []).forEach((id) => { const d = de(id);
    if (x.tipus === 'tutoria') { const g = tg[id + '|' + x.ambit], gc = g ? x.ambit + ' ' + g : '';
      d.tutor.push({ nivell: x.ambit, grup: gc }); d.carrecs.push('Tutor/a ' + (gc || x.ambit)); d.red.tutoria[x.ambit] = x.reduccio || 0; }
    else { d.carrecs.push(x.nom); d.red[x.tipus === 'directiu' ? 'directiu' : 'coordinacio'] += x.reduccio || 0; if (x.tipus === 'coord_nivell') d.coordNiv = true; } }));
  return o;
}
// PAS 126 · Hores lectives amb alumnat de cada docent, del Currículum 2. No s'editen a Càrrecs i Ocupació. PAS 142: són les
// hores VALIDADES de cada desiderata (Currículum 2 › fase 6 › Estat dels departaments/àmbits › Valida), sumades per docent
// (un docent pot tenir hores de diverses especialitats). Les d'una especialitat encara no validada no hi surten.
function lectivesC2_() {
  let ss = null; try { ss = ssModuls2_(); } catch (e) { ss = null; }
  if (!ss || !ss.getSheetByName(C2_D2_)) return null;   // sense Desiderata 2 encara (el Currículum 2 no s'ha fet servir)
  const M = c2D2Llegeix_(ss, null), o = {};
  Object.keys(M).forEach((e) => { const V = M[e].validades || {}; Object.keys(V).forEach((id) => { const d = o[id] = o[id] || {};
    COLS_LECTIVES_C2_.forEach((k) => { const h = Number((V[id] || {})[k]) || 0; if (h) d[k] = Math.round(((d[k] || 0) + h) * 100) / 100; }); }); });
  return o;
}
// PAS 127: del Currículum 2 només surten les lectives amb alumnat d'ESO i de Bat; la resta (atenció individual i tutories) s'edita aquí
// PAS 142: també les tutories (matèria Tutoria de 1r/2n, 3r/4t i Batxillerat): ja no s'editen aquí. ESO i Bat no inclouen la tutoria.
const LECTIVES_C2_ = ['lectives_eso', 'lectives_bat', 'atencio_individual', 'tutoria_eso12', 'tutoria_eso34', 'tutoria_bat'];   // PAS 128: + atenció individual · PAS 142: + tutories
function ocupacioDocents_(cfg) {
  const prof = {}; actiusPlanificacio_().forEach((p) => { prof[p.id_professor] = p; });
  const hp = professoratHorarisH_(), gp = {}; hp.forEach((x) => { gp[x.id] = x.guardies; });
  const C2 = carrecsC2PerDocent_(), tut = C2 ? {} : tutoriesCurriculum_(), L2 = lectivesC2_(), ALU = LECTIVES_C2_;
  return professoratHores_().map((h) => {
    const p = prof[h.id] || {}, c = C2 ? (C2[h.id] || { carrecs: [], tutor: [], red: { directiu: 0, coordinacio: 0, tutoria: {} } }) : null;
    const t = c ? c.tutor : (tut[h.nom] || []), cs = c ? c.carrecs : partsCarrec_(p.carrec);
    const o = { id: h.id, nom: h.nom, especialitat: h.especialitat, jornada: h.jornada || 'Sencera', carrec: c ? c.carrecs.join(' · ') : (p.carrec || ''), tutor: t.map((x) => x.grup || x.nivell), guardies: gp[h.id] || { o: 0, b: 0, p: 0 },
      valors: {}, auto: {} };   // PAS 58: la reducció de 55 anys s'entra a mà (no tothom en té)
    CLAUS_LECTIVES_().concat(REDUCCIONS_GUARDIA.map((x) => x[0])).forEach((k) => { o.valors[k] = p[k] == null ? '' : String(p[k]); });
    // PAS 126: les lectives amb alumnat surten del Currículum 2 (sempre; no es desen aquí)
    if (c || L2) ALU.forEach((k) => { const v = ((L2 || {})[h.id] || {})[k]; o.valors[k] = v ? String(v) : ''; });   // PAS 142: també sense càrrecs, si ja hi ha desiderates
    if (t.some((x) => x.nivell === '1r ESO')) o.auto.red_tutoria_eso12 = 1;
    if (c) { const rt = ['1r ESO', '2n ESO'].map((n) => c.red.tutoria[n] || 0).filter(Boolean); if (rt.length) o.auto.red_tutoria_eso12 = Math.max.apply(null, rt);
      if (c.red.directiu) o.auto.carrec_directiu = c.red.directiu; if (c.red.coordinacio) o.auto.coordinacio_lectiu = c.red.coordinacio; }
    if (t.length || cs.some(esCoordNivell_) || (c && c.coordNiv)) o.auto.red_coord_nivell = 1;
    return o;
  });
}
function ocupacioDades_(ctx) {
  if (!pot_(ctx, 'ocupacio', 'consulta')) return { ok: false, error: 'sense_permis' };
  const cfg = ctx.cfg || llegeixConfig_();
  return { ok: true, esquema: ESQUEMA, nivell: ctx.nivell('ocupacio'), obert: obert_(ctx), docents: ocupacioDocents_(cfg),
    lectives: LECTIVES_ALUMNAT.map((x) => ({ clau: x[0], nom: x[1] })), reduccions: LECTIVES_REDUCCIONS.map((x) => ({ clau: x[0], nom: x[1] })),
    reduccions_guardia: REDUCCIONS_GUARDIA.map((x) => ({ clau: x[0], nom: x[1], codi: x[2] })), objectiu: OBJECTIU_OCUPACIO, factor: FACTOR_JORNADA,
    carrecs: carrecsLlista_(cfg), carrecs_auto: carrecsAutomatics_(cfg), carrecs_per_defecte: !String(cfg.carrecs || '').trim(), tipus_guardia: TIPUS_GUARDIA,
    carrecs_c2: !!carrecsC2PerDocent_(), lectives_origen: 'curriculum2', lectives_c2: LECTIVES_C2_ };   // PAS 126 · PAS 127
}
// canvis: [{id, valors: {lectives_eso…, rg_…, carrec, guardies_o, guardies_b, guardies_p}}]
function ocupacioDesa_(ctx, req) {
  if (!pot_(ctx, 'ocupacio', 'edicio')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const canvis = Array.isArray(req.canvis) ? req.canvis.slice(0, 300) : [], hores = CLAUS_LECTIVES_().concat(REDUCCIONS_GUARDIA.map((x) => x[0])), guard = ['guardies_o', 'guardies_b', 'guardies_p'];
  const noms = {}; LECTIVES_ALUMNAT.concat(LECTIVES_REDUCCIONS).concat(REDUCCIONS_GUARDIA).forEach((x) => { noms[x[0]] = x[1]; });
  const net = (x) => String(x == null ? '' : x).replace(',', '.').trim();
  for (const c of canvis) for (const k of Object.keys(c.valors || {})) {
    if (k === 'carrec') return { ok: false, error: 'carrec_a_carrecs' };   // PAS 89 · PAS 126: es canvia a Càrrecs i Ocupació › Càrrecs
    if (LECTIVES_C2_.indexOf(k) >= 0) return { ok: false, error: 'lectives_a_curriculum' };   // PAS 126 · PAS 127: només les d'ESO i Bat surten del Currículum 2
    if (hores.indexOf(k) < 0 && guard.indexOf(k) < 0) return { ok: false, error: 'camp_desconegut', camp: k };
    const v = net(c.valors[k]); if (k !== 'carrec' && v && (isNaN(Number(v)) || Number(v) < 0 || Number(v) > 40)) return { ok: false, error: 'numero_invalid', camp: noms[k] || k, id: c.id };
  }
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = columnesOcupacio_(), cap = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_), M = MODULS.professorat;
    let n = 0; const filesG = [], desatH = {};
    const shH = SpreadsheetApp.getActive().getSheetByName(FULL.hprof); if (shH && shH.getLastRow() > 1) llegeix_(FULL.hprof).forEach((r) => { desatH[r.id_professor] = r; });
    canvis.forEach((c) => {
      const f = filaPerId_(sh, cap, M.id, String(c.id)); if (!f) return;
      const dif = [], v = c.valors || {};
      Object.keys(v).filter((k) => guard.indexOf(k) < 0).forEach((k) => {
        const j = cap.indexOf(k); if (j < 0) return;
        const x = k === 'carrec' ? partsCarrec_(v[k]).join(' · ') : net(v[k]);
        if ((k === 'carrec' ? String(f.r[j] || '').trim() : net(f.r[j])) === x) return;
        sh.getRange(f.fila, j + 1).setValues([[x]]); dif.push({ camp: noms[k] || k, abans: f.r[j], ara: x });
      });
      if (guard.some((k) => Object.prototype.hasOwnProperty.call(v, k))) {
        const d = desatH[c.id] || {}, g = {}; guard.forEach((k) => { g[k] = Object.prototype.hasOwnProperty.call(v, k) ? Math.round(Number(net(v[k])) || 0) : Number(d[k]) || 0; });
        if (guard.some((k) => g[k] !== (Number(d[k]) || 0))) { filesG.push(Object.assign({ id_professor: c.id, fixes: d.fixes || '', prohibides: d.prohibides || '', no_preferents: d.no_preferents || '', observacions: d.observacions || '', clau_clickedu: d.clau_clickedu || '' }, g)); dif.push({ camp: 'guàrdies', ara: JSON.stringify(g) }); }
      }
      if (dif.length) { n++; historial_(ctx.email, 'ocupacio', M.full, String(c.id), JSON.stringify(dif)); }
    });
    if (filesG.length) desaFilesHoraris_(FULL.hprof, 'id_professor', filesG, ctx.email);
    if (n) marcaVersio_('ocupacio', ctx.email);
    return { ok: true, desats: n, docents: ocupacioDocents_(ctx.cfg || llegeixConfig_()) };
  } finally { lock.releaseLock(); }
}
function ocupacioCarrecsDesa_(ctx, req) {
  if (!pot_(ctx, 'ocupacio', 'admin')) return { ok: false, error: 'sense_permis' };
  const vist = {}, l = (Array.isArray(req.carrecs) ? req.carrecs : []).map((x) => String(x || '').replace(/\s+/g, ' ').replace(/·/g, '-').trim().slice(0, 80))
    .filter((x) => x && !vist[x.toLowerCase()] && (vist[x.toLowerCase()] = 1));
  if (!l.length) return { ok: false, error: 'dades_invalides', errors: ['Cal almenys un càrrec.'] };
  posaConfig_('carrecs', JSON.stringify(l));
  historial_(ctx.email, 'ocupacio_carrecs', 'config', 'carrecs', l.length + ' càrrecs');
  return { ok: true, carrecs: l };
}

// ------------------------------------------------------------------ Reunions fixes de nivell (planificador)
// config › horaris_reunions = {reunions: [{id R1, nom, nivell, docents: [PRO-…], hores: 1, franja: ''}]}
function reunionsHoraris_(cfg) {
  let r = {}; try { r = JSON.parse(String((cfg || llegeixConfig_()).horaris_reunions || '')) || {}; } catch (e) { r = {}; }
  const noms = {}; professoratHores_().forEach((p) => { noms[p.id] = p.nom; });
  return { reunions: (Array.isArray(r.reunions) ? r.reunions : []).map((x) => ({ id: String(x.id || ''), nom: String(x.nom || ''), nivell: String(x.nivell || ''), hores: Number(x.hores) || 1,
    franja: String(x.franja || ''), docents: (x.docents || []).map(String).filter((d) => noms[d]), noms: (x.docents || []).map(String).filter((d) => noms[d]).map((d) => noms[d]) })) };
}
// Proposta: una reunió per nivell amb els tutors/es (Currículum) i la coordinació de nivell (càrrec)
function proposaReunions_() {
  const ph = professoratHores_(), perNom = {}; ph.forEach((p) => { perNom[p.nom] = p.id; });
  const tut = tutoriesCurriculum_(), o = [];
  NIVELLS_ESO.concat(NIVELLS_BAT).forEach((niv, i) => {
    const ds = []; Object.keys(tut).forEach((n) => { if (tut[n].some((x) => x.nivell === niv) && perNom[n]) ds.push(perNom[n]); });
    ph.forEach((p) => { if (partsCarrec_(p.carrec).some((c) => esCoordNivell_(c) && c.indexOf(niv) >= 0) && ds.indexOf(p.id) < 0) ds.push(p.id); });
    if (ds.length) o.push({ id: 'R' + (i + 1), nom: 'Reunió de nivell ' + niv, nivell: niv, hores: 1, franja: '', docents: ds });
  });
  return o;
}
function horarisReunionsDesa_(ctx, req) {
  if (!pot_(ctx, 'horaris', 'edicio')) return { ok: false, error: 'sense_permis' };
  const cfg = ctx.cfg || llegeixConfig_(), pos = posicionsValides_(marcHorari_(cfg)), ids = {}; professoratHores_().forEach((p) => { ids[p.id] = 1; });
  const err = [], vist = {}, net = (req.reunions || []).slice(0, 30).map((x, i) => {
    const r = { id: 'R' + (i + 1), nom: String(x.nom || '').trim().slice(0, 80), nivell: String(x.nivell || '').trim(), hores: Math.round(Number(x.hores) || 1), franja: String(x.franja || '').trim(),
      docents: (x.docents || []).map(String).filter((d, k, a) => ids[d] && a.indexOf(d) === k) };
    if (!r.nom) err.push('Reunió ' + (i + 1) + ': cal un nom.');
    if (r.docents.length < 2) err.push((r.nom || 'Reunió ' + (i + 1)) + ': cal almenys dos docents.');
    if (r.hores < 1 || r.hores > 3) err.push(r.nom + ': de 1 a 3 hores.');
    if (r.franja && !pos[r.franja]) err.push(r.nom + ': la franja ha de ser una franja lectiva del marc horari.');
    if (vist[r.nom]) err.push(r.nom + ': nom repetit.'); vist[r.nom] = 1;
    return r; });
  if (err.length) return { ok: false, error: 'dades_invalides', errors: err.slice(0, 20) };
  posaConfig_('horaris_reunions', JSON.stringify({ reunions: net }));
  historial_(ctx.email, 'horaris_reunions', 'config', 'horaris_reunions', net.length + ' reunions');
  return { ok: true, reunions: reunionsHoraris_(llegeixConfig_()) };
}

// =============================================================================================
// PAS 64 · HORARIS · EDITOR: l'horari calculat pel MOTOR (fitxer «horari-resultat») s'importa aquí i es consulta per
// docent i per grup-classe. Les sessions van al full «horari_resultat» (una fila per hora); la resta, a config › horari_meta.
// =============================================================================================
// PAS 69: «unitat» (les sessions que el motor col·loca juntes: un bloc simultani, una sessió de 2 h…; l'editor les mou
// juntes), «ordre» (hora dins de la sessió) i les aules preferent i alternatives (assistent d'espais)
const CAP_HRES = ['dia', 'franja', 'tipus', 'materia', 'nivell', 'grup', 'grups_classe', 'docents', 'aula', 'aula_on', 'durada', 'id_assignacio', 'unitat', 'ordre', 'aula_preferent', 'aules_alternatives', 'recursos'];   // PAS 76: recursos = itineraris que ocupa
const TIPUS_HORARI = ['classe', 'reunio', 'reduccio_lectiva', 'reduccio_guardia', 'guardia', 'guardia_b', 'guardia_p'];
function horariMeta_() {   // PAS 165: la del curs (el nucli per al curs heretat; si no, el full del curs)
  try { const ss = ssHorari_(); if (!ss) return null; const v = ss.getId() === SpreadsheetApp.getActive().getId() ? llegeixConfig_().horari_meta : c2Conf_(ss).horari_meta; return JSON.parse(String(v || '')) || null; } catch (e) { return null; } }
function posaHorariMeta_(json) { const ss = ssHorari_(); if (!ss || ss.getId() === SpreadsheetApp.getActive().getId()) posaConfig_('horari_meta', json); else c2PosaConf_(ss, 'horari_meta', json); }
// PAS 72: jornada de cada docent (per avisar a l'editor de la regla «mitja jornada → dilluns o divendres lliure»)
function jornadaDe_() { const o = {}; try { professoratHores_().forEach((p) => { o[p.id] = p.jornada || ''; }); } catch (e) { /* sense professorat */ } return o; }
// PAS 95: la categoria «Horaris» agrupa el planificador, l'editor i la consulta (només si encara són a «Organització del curs»);
// el Claustre consulta el mòdul Horaris i el Treball de recerca
function migraGrupHorarisPAS95_(ss) {
  const sh = ss.getSheetByName(FULL.mod), v = sh.getDataRange().getValues(), cg = v[0].map(norm_).indexOf('grup');
  if (cg >= 0) for (let i = 1; i < v.length; i++) if ((v[i][0] === 'horaris' || v[i][0] === 'horaris_editor') && String(v[i][cg]) === 'Organització del curs') sh.getRange(i + 1, cg + 1).setValues([['Horaris']]);
  ['horaris_consulta', 'treball_recerca'].forEach((m) => { if (!llegeix_(FULL.perm).some((x) => x.id_equip === EQ_CLAUSTRE && x.id_modul === m)) ss.getSheetByName(FULL.perm).appendRow([EQ_CLAUSTRE, m, 'consulta']); });
}
// PAS 95 · Mòdul Horaris (consulta): les mateixes dades que l'editor, amb nivell de consulta i el docent connectat («jo»)
function horariConsultaDades_(ctx) {
  if (!pot_(ctx, 'horaris_consulta', 'consulta')) return { ok: false, error: 'sense_permis' };
  const r = horariEditorDades_(ctx, true);
  if (!r.ok) return r;
  r.nivell = 'consulta'; r.obert = false; r.jo = ctx.persona && /^PRO-/.test(String(ctx.persona.id)) ? String(ctx.persona.id) : '';
  // PAS 96: cada docent només veu el seu horari. Les reduccions (lectives i de guàrdia) només surten a l'horari de cada
  // docent: les dels altres no s'envien. Les classes, guàrdies i reunions sí (graelles de grups, espais, guàrdies i reunions).
  r.sessions = r.sessions.filter((x) => !/^reduccio/.test(String(x.tipus)) || x.docents.indexOf(r.jo) >= 0);
  r.docents = r.docents.map((d) => ({ id: d.id, nom: d.nom, curt: d.curt, prohibides: [], fixes: [], no_preferents: [], jornada: d.id === r.jo ? d.jornada : '' }));
  if (r.meta) { delete r.meta.resultat; delete r.meta.posicions; }
  return r;
}
function horariEditorDades_(ctx, consulta) {
  if (!consulta && !pot_(ctx, 'horaris_editor', 'consulta')) return { ok: false, error: 'sense_permis' };
  const ssH = ssHorari_(), meta = horariMeta_(), sh = ssH && ssH.getSheetByName(FULL.hres);   // PAS 165: l'horari del curs
  const sessions = meta && sh && sh.getLastRow() > 1 ? llegeixFull_(sh).map((r) => ({ dia: r.dia, franja: r.franja, tipus: r.tipus, materia: r.materia, nivell: r.nivell, grup: r.grup,
    grups_classe: String(r.grups_classe || '').split(' | ').filter(Boolean), docents: String(r.docents || '').split(' | ').filter(Boolean), aula: r.aula || '', aula_on: r.aula_on || '',
    durada: Number(r.durada) || 1, id_assignacio: r.id_assignacio || '', unitat: r.unitat || '', ordre: Number(r.ordre) || 0, aula_preferent: r.aula_preferent || '',
    aules_alternatives: String(r.aules_alternatives || '').split(' | ').filter(Boolean), recursos: String(r.recursos || '').split(' | ').filter(Boolean) })) : [];
  // Noms del professorat: els d'ara (GESTIO) i, si algú ja no hi és, els del fitxer importat
  // PAS 69: també el nom curt (nom + 1r cognom) i les franges prohibides de cada docent (del fitxer del motor)
  const noms = {}, curt = {}, proh = {}, fixes = {}, nopref = {}; ((meta && meta.docents) || []).forEach((d) => { noms[d.id] = d.nom; proh[d.id] = d.prohibides || []; fixes[d.id] = d.fixes || []; nopref[d.id] = d.no_preferents || []; });
  const jorn = {}; professoratHores_().forEach((p) => { noms[p.id] = p.nom; curt[p.id] = p.curt; jorn[p.id] = p.jornada || ''; });   // PAS 96: una sola lectura (abans, una per docent → 504)
  return { ok: true, esquema: ESQUEMA, nivell: ctx.nivell('horaris_editor'), obert: obert_(ctx), meta: meta ? Object.assign({}, meta, { docents: undefined }) : null,
    sessions: sessions, docents: Object.keys(noms).map((id) => ({ id: id, nom: noms[id], curt: curt[id] || '', prohibides: proh[id] || [], fixes: fixes[id] || [], no_preferents: nopref[id] || [], jornada: jorn[id] || '' })).sort((a, b) => normNom_(a.nom).localeCompare(normNom_(b.nom), 'ca')),
    grups_classe: meta && meta.grups_classe ? meta.grups_classe : grupsNivell_(ctx.cfg), marc_horari: meta && meta.marc_horari ? meta.marc_horari : marcHorari_(ctx.cfg) };
}
// PAS 94 · Declaració horària: dades de cada docent (només l'administració de l'editor d'horaris: hi ha el NIF) i del centre
function horariDeclaracioDades_(ctx, req) {
  if (!pot_(ctx, 'horaris_editor', 'admin')) return { ok: false, error: 'sense_permis' };
  const cfg = ctx.cfg || llegeixConfig_(), ids = {}; (Array.isArray(req.ids) ? req.ids : []).slice(0, 400).forEach((x) => { ids[String(x)] = 1; });
  const num = (v) => Number(String(v == null ? '' : v).replace(',', '.')) || 0, suma = (p, ks) => Math.round(ks.reduce((t, k) => t + num(p[k]), 0) * 100) / 100;
  const sit = (v) => { const t = normCap_(v); return /^definitiu/.test(t) ? 'definitiu' : /^comissio/.test(t) ? 'comissio' : /^provisional/.test(t) ? 'provisional' : /^(interi|substitut)/.test(t) ? 'interi' : ''; };
  const rg = (p, codi) => Math.round(REDUCCIONS_GUARDIA.filter((x) => x[2] === codi).reduce((t, x) => t + num(p[x[0]]), 0) * 100) / 100;
  const docents = {};
  actiusPlanificacio_().forEach((p) => {
    if (!ids[p.id_professor]) return;
    docents[p.id_professor] = { nom: [p.nom, p.cognom1, p.cognom2].filter(Boolean).join(' '), nif: String(p.nif || ''), carrec: String(p.carrec || ''), especialitat: String(p.especialitat || ''),
      situacio: String(p.situacio || ''), situacio_codi: sit(p.situacio), anys: p.anys === '' || p.anys == null ? null : p.anys, catala: String(p.catala || ''), jornada: String(p.jornada || ''),
      lectives: { eso: suma(p, ['lectives_eso', 'tutoria_eso12', 'tutoria_eso34']), bat: suma(p, ['lectives_bat', 'tutoria_bat']), cd: suma(p, ['carrec_directiu']), cc: suma(p, ['coordinacio_lectiu']),
        ahl: suma(p, ['atencio_individual', 'red_tutoria_eso12', 'red_coord_nivell', 'red_lectiva_55']) },
      ra: rg(p, 'ra'), hc: rg(p, 'hc') };
  });
  // Franges de tarda: «dimecres 15:30-16:30 RDC; …»
  const tarda = String(cfg.declaracio_tarda || '').split(';').map((x) => /^\s*(\S+)\s+(\d{1,2}:\d{2})\s*[-–a]+\s*(\d{1,2}:\d{2})\s+(RDC|RD|RA)\b/i.exec(x)).filter(Boolean)
    .map((m) => ({ dia: normCap_(m[1]), inici: m[2], fi: m[3], codi: m[4].toUpperCase() }));
  historial_(ctx.email, 'horari_declaracio', 'professorat', '', Object.keys(docents).length + ' docents');
  return { ok: true, docents: docents, tarda: tarda, centre: { codi: String(cfg.declaracio_codi_centre || ''), centre: String(cfg.declaracio_centre || ''), municipi: String(cfg.declaracio_municipi || ''),
    carrec_direccio: String(cfg.declaracio_carrec_direccio || 'La directora'), direccio: String(cfg.matricula_direccio || ''), curs: String(cfg.curs || '') } };
}
function filaHres_(s, net) {
  return [s.dia, String(s.franja), s.tipus, net(s.materia), net(s.nivell, 30), net(s.grup, 60), (s.grups_classe || []).map((x) => net(x, 40)).join(' | '),
    (s.docents || []).map((x) => net(x, 20)).join(' | '), net(s.aula, 30), net(s.aula_on, 20), Number(s.durada) || 1, net(s.id_assignacio, 20),
    net(s.unitat, 80), Number(s.ordre) || 0, net(s.aula_preferent, 30), (s.aules_alternatives || []).map((x) => net(x, 30)).join(' | '),
    (s.recursos || []).map((x) => net(x, 80)).join(' | ')];
}
function escriuHres_(files) {
  const ss = ssHorari_(); if (!ss) throw new Error('El curs no té full (Sistema › Cursos)');   // PAS 165
  let sh = ss.getSheetByName(FULL.hres);
  if (!sh) sh = ss.insertSheet(FULL.hres);
  sh.clearContents();
  sh.getRange(1, 1, 1, CAP_HRES.length).setValues([CAP_HRES]).setFontWeight('bold');
  if (files.length) sh.getRange(2, 1, files.length, CAP_HRES.length).setNumberFormat('@').setValues(files.map((f) => f.map(String)));
}
// PAS 69 · Micromoviments i canvis d'aula fets a l'editor: es desa l'horari sencer (mateix marc i mateixes hores) i a
// horari_meta queda qui l'ha editat, quan i quants canvis s'hi han fet des de la importació
function horariEditorDesa_(ctx, req) {
  if (!pot_(ctx, 'horaris_editor', 'edicio')) return { ok: false, error: 'sense_permis' };
  const meta = horariMeta_(); if (!meta) return { ok: false, error: 'sense_horari' };
  if (String(req.importat || '') !== String(meta.importat || '') || String(req.editat || '') !== String(meta.editat || '')) return { ok: false, error: 'conflicte_versio' };
  const ses = req.sessions; if (!Array.isArray(ses) || ses.length > 20000) return { ok: false, error: 'dades_invalides' };
  if (ses.length !== Number(meta.sessions)) return { ok: false, error: 'dades_invalides', errors: ['El nombre d\'hores ha canviat (' + ses.length + ' en lloc de ' + meta.sessions + ').'] };
  const dies = meta.marc_horari.dies, fr = meta.marc_horari.franges.map((f) => f.id), err = [], net = (x, n) => String(x == null ? '' : x).slice(0, n || 200);
  const files = ses.map((s, i) => {
    if (dies.indexOf(s.dia) < 0 || fr.indexOf(String(s.franja)) < 0) err.push('Sessió ' + (i + 1) + ': dia o franja fora del marc.');
    if (TIPUS_HORARI.indexOf(s.tipus) < 0) err.push('Sessió ' + (i + 1) + ': tipus desconegut.');
    return filaHres_(s, net);
  });
  if (err.length) return { ok: false, error: 'horari_invalid', errors: err.slice(0, 20) };
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    escriuHres_(files);
    meta.editat = ara_(); meta.editat_per = ctx.email; meta.canvis = (Number(meta.canvis) || 0) + Math.max(0, Math.min(500, Number(req.canvis) || 0));
    posaHorariMeta_(JSON.stringify(meta));
    historial_(ctx.email, 'horari_edita', FULL.hres, '', (Number(req.canvis) || 0) + ' canvis');
    marcaVersio_('horaris_editor', ctx.email);
  } finally { lock.releaseLock(); }
  // PAS 72: resposta lleugera (només la meta); el client ja té les sessions que ha enviat
  return { ok: true, desat: true, lleuger: true, meta: Object.assign({}, meta, { docents: undefined }) };
}
function horariEditorImporta_(ctx, req) {
  if (!pot_(ctx, 'horaris_editor', 'edicio')) return { ok: false, error: 'sense_permis' };
  const h = req.horari || {};
  if (h.format !== 'horari-resultat' || Number(h.versio) !== 1) return { ok: false, error: 'format_horari' };
  const M = h.marc_horari || {}, dies = M.dies || [], fr = (M.franges || []).map((f) => String(f.id));
  if (!dies.length || !fr.length || !Array.isArray(h.sessions)) return { ok: false, error: 'format_horari' };
  if (h.sessions.length > 20000) return { ok: false, error: 'massa_sessions' };
  const err = [], net = (x, n) => String(x == null ? '' : x).slice(0, n || 200);
  const files = h.sessions.map((s, i) => {
    if (dies.indexOf(s.dia) < 0 || fr.indexOf(String(s.franja)) < 0) err.push('Sessió ' + (i + 1) + ': dia o franja fora del marc (' + net(s.dia, 20) + ' ' + net(s.franja, 8) + ').');
    if (TIPUS_HORARI.indexOf(s.tipus) < 0) err.push('Sessió ' + (i + 1) + ': tipus desconegut «' + net(s.tipus, 30) + '».');
    return filaHres_(s, net);
  });
  if (err.length) return { ok: false, error: 'horari_invalid', errors: err.slice(0, 20) };
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    escriuHres_(files);
    const meta = { curs: net(h.curs, 20), generat: net(h.generat, 30), mode: h.mode || {}, resultat: ((r) => ({ estat: net(r.estat, 20), penalitzacio: Number(r.penalitzacio) || 0, temps_s: Number(r.temps_s) || 0, avisos: (r.avisos || []).slice(0, 60).map((x) => net(x, 300)),
        // PAS 68: on es concentra la penalització
        detall: ((d) => ({ per_regla: d.per_regla || {}, principals: (d.principals || []).slice(0, 15).map((p) => ({ regla: net(p.regla, 20), qui: net(p.qui, 120), punts: Number(p.punts) || 0 })) }))(r.penalitzacio_detall || {}) }))(h.resultat || {}), importat: ara_(), importat_per: ctx.email,
      sessions: files.length, marc_horari: { dies: dies, franges: (M.franges || []).map((f) => ({ id: String(f.id), inici: net(f.inici, 5), fi: net(f.fi, 5), esbarjo: !!f.esbarjo })) },
      grups_classe: h.grups_classe || null, docents: (h.docents || []).map((d) => ({ id: net(d.id, 20), nom: net(d.nom, 120), prohibides: (d.prohibides || []).slice(0, 60).map((x) => net(x, 30)), fixes: (d.fixes || []).slice(0, 60).map((x) => net(x, 30)), no_preferents: (d.no_preferents || []).slice(0, 60).map((x) => net(x, 30)) })),   // PAS 104
      // PAS 75: posicions fixes/prohibides de cada unitat del motor i si les sessions van en dies diferents (l'assistent de
      // l'editor no proposa cap moviment que incompleixi una regla obligatòria): [unitat, fixes, prohibides, dies diferents]
      posicions: (h.posicions || []).slice(0, 600).map((x) => [net(x.unitat, 80), (x.fixes || []).slice(0, 30).map((y) => net(y, 20)), (x.prohibides || []).slice(0, 30).map((y) => net(y, 20)), x.dies_diferents === false ? 0 : 1]),
      // PAS 69: aules del planificador (assistent d'espais)
      aules: (h.aules || []).slice(0, 300).map((x) => ({ id: net(x.id, 30), tipus: net(x.tipus, 30), capacitat: Number(x.capacitat) || 0 })), editat: '', editat_per: '', canvis: 0,
      // PAS 69: regles «mateix dia» i «en dies diferents» (unitats del motor) per avisar a l'editor
      relacions: (h.relacions || []).slice(0, 400).map((r) => ({ tipus: r.tipus === 'mateix_dia' ? 'mateix_dia' : 'dies_diferents', nom: net(r.nom, 80), unitats: (r.unitats || []).slice(0, 20).map((g) => (g || []).slice(0, 10).map((u) => net(u, 80))) })) };
    // la meta va a una cel·la (màx. 50.000 caràcters): si cal, es retallen les relacions i les posicions
    while (JSON.stringify(meta).length > 48000 && (meta.posicions.length || meta.relacions.length)) { if (meta.posicions.length) meta.posicions = meta.posicions.slice(0, Math.floor(meta.posicions.length * 0.8)); else meta.relacions = meta.relacions.slice(0, Math.floor(meta.relacions.length * 0.8)); }
    posaHorariMeta_(JSON.stringify(meta));
    historial_(ctx.email, 'horari_importa', FULL.hres, '', files.length + ' hores · ' + net(h.generat, 30));
    marcaVersio_('horaris_editor', ctx.email);
  } finally { lock.releaseLock(); }
  return Object.assign({ importades: files.length }, horariEditorDades_(ctx));
}

// ------------------------------------------------------------------ PAS 81 · NOTIFICACIONS
// Avisos importants i excepcionals (notificacions push del web) a qui s'hi subscriu a la pàgina pública Avisos. Les dades
// són al full notificacions_db (config › db_notificacions): «subscripcions» (adreça tècnica del navegador, claus i cursos;
// cap nom ni correu) i «avisos» (què s'ha enviat, a qui i el resultat). Qui s'hi subscriu tria cursos (cap = només els
// avisos de tot el centre). Un avís va a tot el centre («tots») o a uns cursos. Només l'administració del mòdul envia,
// sense aprovació; en qualsevol idioma (el que s'escrigui) i a qualsevol hora. L'enviament el fa la funció de Netlify
// avisos-envia (clau privada VAPID, mai aquí): demana els destinataris (notificacions_prepara) i en desa el resultat.
const NOTIF_SUBS_ = 'subscripcions', NOTIF_MSG_ = 'avisos';
const CAP_NOTIF_ = {
  subscripcions: ['id', 'endpoint', 'p256dh', 'auth', 'temes', 'idioma', 'creada', 'actualitzada'],
  avisos: ['id', 'data', 'titol', 'text', 'url', 'temes', 'autor', 'destinataris', 'lliurats', 'fallits', 'caducades', 'estat', 'detall', 'enviats', 'cursor'],   // PAS 82: detall = per què han fallat · PAS 83: enviats i cursor (enviament per trossos)
};
const CURSOS_NOTIF_ = [['1ESO', '1r ESO'], ['2ESO', '2n ESO'], ['3ESO', '3r ESO'], ['4ESO', '4t ESO'], ['1BAT', '1r Batxillerat'], ['2BAT', '2n Batxillerat']];
const MAX_SUBS_NOTIF_ = 20000;
const idNotif_ = () => (String((CTX_CFG_ || llegeixConfig_()).db_notificacions || '').match(/[-\w]{25,}/) || [''])[0];
function ssNotif_() {
  const id = idNotif_(); if (!id) throw new Error('notificacions_no_configurat');
  return SS_OBERTS_[id] || (SS_OBERTS_[id] = SpreadsheetApp.openById(id));
}
function fullNotif_(nom) {
  const ss = ssNotif_(), cap = CAP_NOTIF_[nom];
  let sh = ss.getSheetByName(nom);
  if (!sh) { sh = ss.insertSheet(nom); sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).setNumberFormat('@'); sh.getRange(1, 1, 1, cap.length).setValues([cap]).setFontWeight('bold'); sh.setFrozenRows(1); return sh; }
  const actual = sh.getLastColumn() > 0 ? sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_) : [];
  const falten = cap.filter((k) => actual.indexOf(k) < 0);
  if (falten.length) { sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).setNumberFormat('@'); sh.getRange(1, actual.length + 1, 1, falten.length).setValues([falten]).setFontWeight('bold'); }
  return sh;
}
// Files d'una pestanya amb el número de fila (per actualitzar o esborrar)
function filesNotif_(nom) {
  const sh = fullNotif_(nom), v = sh.getDataRange().getDisplayValues(), cap = v[0].map(norm_);
  return { sh: sh, cap: cap, files: v.slice(1).map((r, i) => { const o = { _fila: i + 2 }; cap.forEach((k, j) => { if (k) o[k] = String(r[j] == null ? '' : r[j]); }); return o; }).filter((o) => o.id) };
}
const temesNotif_ = (t) => String(t || '').split('|').filter((x) => CURSOS_NOTIF_.some((c) => c[0] === x));
// Un avís arriba a una subscripció si és per a tot el centre o per a algun dels seus cursos
const repNotif_ = (temesSub, temesMsg) => temesMsg.indexOf('tots') >= 0 || temesMsg.some((t) => temesSub.indexOf(t) >= 0);
const endpointOk_ = (e) => typeof e === 'string' && e.length <= 1000 && /^https:\/\/[a-z0-9.-]+(:\d+)?\//i.test(e);
// Accions públiques (des de la funció de Netlify «avisos», amb el secret): subscriu, baixa i estat d'una subscripció
function notifPublica_(req) {
  if (!idNotif_()) return { ok: false, error: 'notificacions_no_configurat' };
  const ep = req.endpoint;
  if (!endpointOk_(ep)) return { ok: false, error: 'subscripcio_invalida' };
  if (req.action === 'notificacions_estat') {
    const x = filesNotif_(NOTIF_SUBS_).files.filter((o) => o.endpoint === ep)[0];
    return { ok: true, subscrit: !!x, temes: x ? temesNotif_(x.temes) : [] };
  }
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const F = filesNotif_(NOTIF_SUBS_), x = F.files.filter((o) => o.endpoint === ep)[0];
    if (req.action === 'notificacions_baixa') { if (x) F.sh.deleteRow(x._fila); return { ok: true, subscrit: false }; }
    const p256dh = String(req.p256dh || ''), auth = String(req.auth || '');
    if (!/^[A-Za-z0-9_-]{40,200}=*$/.test(p256dh) || !/^[A-Za-z0-9_-]{8,64}=*$/.test(auth)) return { ok: false, error: 'subscripcio_invalida' };
    const temes = (Array.isArray(req.temes) ? req.temes : []).filter((t) => CURSOS_NOTIF_.some((c) => c[0] === t)).filter((t, i, a) => a.indexOf(t) === i);
    const idioma = ['ca', 'es', 'en'].indexOf(req.idioma) >= 0 ? req.idioma : 'ca';
    const fila = (o) => F.cap.map((k) => (k in o ? String(o[k]) : ''));
    if (x) {
      F.sh.getRange(x._fila, 1, 1, F.cap.length).setValues([fila(Object.assign({}, x, { p256dh: p256dh, auth: auth, temes: temes.join('|'), idioma: idioma, actualitzada: ara_() }))]);
    } else {
      if (F.files.length >= MAX_SUBS_NOTIF_) return { ok: false, error: 'massa_subscripcions' };
      F.sh.appendRow(fila({ id: 'SUB-' + Utilities.getUuid().slice(0, 13), endpoint: ep, p256dh: p256dh, auth: auth, temes: temes.join('|'), idioma: idioma, creada: ara_(), actualitzada: ara_() }));
    }
    return { ok: true, subscrit: true, temes: temes };
  } finally { lock.releaseLock(); }
}
// Mòdul NOTIFICACIONS: subscripcions (només recomptes) i avisos enviats
function notifDades_(ctx) {
  if (!pot_(ctx, 'notificacions', 'consulta')) return { ok: false, error: 'sense_permis' };
  const base = { ok: true, nivell: ctx.nivell('notificacions'), obert: obert_(ctx), pot_enviar: pot_(ctx, 'notificacions', 'admin') && obert_(ctx),
    cursos: CURSOS_NOTIF_.map((c) => ({ id: c[0], nom: c[1] })), configurat: !!idNotif_() };
  if (!base.configurat) return Object.assign(base, { recompte: { total: 0, nomes_centre: 0, per_curs: {} }, avisos: [] });
  const subs = filesNotif_(NOTIF_SUBS_).files, per = {}; CURSOS_NOTIF_.forEach((c) => { per[c[0]] = 0; });
  let nomes = 0; subs.forEach((o) => { const t = temesNotif_(o.temes); if (!t.length) nomes++; t.forEach((k) => { per[k]++; }); });
  const avisos = filesNotif_(NOTIF_MSG_).files.map((o) => { const r = {}; CAP_NOTIF_.avisos.forEach((k) => { r[k] = o[k] || ''; }); ['destinataris', 'lliurats', 'fallits', 'caducades', 'enviats'].forEach((k) => { r[k] = Number(r[k]) || 0; }); delete r.cursor; return r; })
    .sort((a, b) => String(b.data).localeCompare(String(a.data)) || String(b.id).localeCompare(String(a.id))).slice(0, 300);
  return Object.assign(base, { recompte: { total: subs.length, nomes_centre: nomes, per_curs: per, temes: subs.map((o) => temesNotif_(o.temes).join('|')) }, avisos: avisos });
}
// PAS 83 · ENVIAMENT PER TROSSOS. Una funció de Netlify té 10 s com a màxim: amb molts dispositius (p. ex. 2.000) no
// hi cap tot l'enviament. GESTIO el fa en trossos de 400: notificacions_prepara registra l'avís («enviant»), cada
// notificacions_tros dona els 400 dispositius següents (per ordre de codi, a partir del «cursor») i notificacions_resultat
// en desa el resultat i avança el cursor. Si l'enviament s'interromp, es pot continuar sense repetir ningú, o aturar.
// Mentre un avís és «enviant», no se'n pot enviar cap altre. Destinataris: els subscrits quan es va crear l'avís.
const TROS_NOTIF_ = 400;
function subsAvis_(x, subs) {
  const temes = String(x.temes || '').split('|').filter(Boolean);
  return subs.filter((o) => String(o.creada || '') <= String(x.data) && repNotif_(temesNotif_(o.temes), temes)).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
const avisNotif_ = (F, id) => F.files.filter((o) => o.id === String(id || ''))[0];
const desaAvisNotif_ = (F, x, canvis) => { const o = Object.assign({}, x, canvis); F.sh.getRange(x._fila, 1, 1, F.cap.length).setValues([F.cap.map((k) => (k in o ? String(o[k]) : ''))]); return o; };
// Valida l'avís i el registra («enviant»); l'enviament el fa la funció de Netlify tros a tros
function notifPrepara_(ctx, req) {
  if (!pot_(ctx, 'notificacions', 'admin')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  if (!idNotif_()) return { ok: false, error: 'notificacions_no_configurat' };
  const titol = String(req.titol || '').replace(/\s+/g, ' ').trim(), text = String(req.text || '').replace(/[ \t]+/g, ' ').trim(), url = String(req.url || '').trim();
  const err = [];
  if (!titol || titol.length > 50) err.push('El títol ha de tenir entre 1 i 50 caràcters.');
  if (!text || text.length > 150) err.push('El text ha de tenir entre 1 i 150 caràcters.');
  if (url && (!/^\/[^\s<>"]*$/.test(url) || /^\/\//.test(url) || url.length > 200)) err.push('L\'enllaç ha de ser una pàgina del web (comença per /, p. ex. /calendari-escolar.html).');
  const tm = Array.isArray(req.temes) ? req.temes : [];
  const temes = tm.indexOf('tots') >= 0 ? ['tots'] : tm.filter((t) => CURSOS_NOTIF_.some((c) => c[0] === t)).filter((t, i, a) => a.indexOf(t) === i);
  if (!temes.length) err.push('Trieu els destinataris: tot el centre o algun curs.');
  if (err.length) return { ok: false, error: 'avis_invalid', errors: err };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const F = filesNotif_(NOTIF_MSG_), enCurs = F.files.filter((o) => o.estat === 'enviant')[0];
    if (enCurs) return { ok: false, error: 'avis_en_curs', id: enCurs.id };
    const o = { id: '', data: ara_(), titol: titol, text: text, url: url, temes: temes.join('|'), autor: ctx.email, destinataris: 0, lliurats: 0, fallits: 0, caducades: 0, estat: 'enviant', detall: '', enviats: 0, cursor: '' };
    const n = subsAvis_(o, filesNotif_(NOTIF_SUBS_).files).length;
    if (!n) return { ok: false, error: 'cap_destinatari' };
    o.id = 'AV-' + ('0000' + (F.files.reduce((m, x) => Math.max(m, Number(String(x.id).replace(/\D/g, '')) || 0), 0) + 1)).slice(-4);
    o.destinataris = n;
    F.sh.appendRow(F.cap.map((k) => (k in o ? String(o[k]) : '')));
    historial_(ctx.email, 'notificacio_envia', 'notificacions', o.id, titol + ' · ' + temes.join('|') + ' · ' + n);
    return { ok: true, id: o.id, destinataris: n };
  } finally { lock.releaseLock(); }
}
// Els dispositius següents d'un avís «enviant» (no avança: ho fa notificacions_resultat)
function notifTros_(ctx, req) {
  if (!pot_(ctx, 'notificacions', 'admin')) return { ok: false, error: 'sense_permis' };
  const F = filesNotif_(NOTIF_MSG_), x = avisNotif_(F, req.id);
  if (!x) return { ok: false, error: 'no_trobat' };
  if (x.estat !== 'enviant') return { ok: false, error: 'no_en_curs' };
  const mida = Math.min(Math.max(Number(req.mida) || TROS_NOTIF_, 1), 500);
  const l = subsAvis_(x, filesNotif_(NOTIF_SUBS_).files).filter((o) => !x.cursor || o.id > x.cursor).slice(0, mida);
  return { ok: true, id: x.id, avis: { titol: x.titol, text: x.text, url: x.url || '/' }, total: Number(x.destinataris) || 0, enviats: Number(x.enviats) || 0,
    subs: l.map((o) => ({ id: o.id, endpoint: o.endpoint, p256dh: o.p256dh, auth: o.auth })) };
}
// Esborra d'una sola vegada les subscripcions que ja no existeixen (abans, fila a fila)
function esborraSubsNotif_(endpoints) {
  if (!endpoints.length) return;
  const sh = fullNotif_(NOTIF_SUBS_), v = sh.getDataRange().getValues(), cap = v[0].map(norm_), je = cap.indexOf('endpoint'), fora = {};
  endpoints.forEach((e) => { fora[e] = 1; });
  const queden = v.slice(1).filter((r) => !fora[String(r[je])]);
  if (queden.length === v.length - 1) return;
  sh.getRange(2, 1, v.length - 1, v[0].length).clearContent();
  if (queden.length) sh.getRange(2, 1, queden.length, v[0].length).setValues(queden);
}
// Resultat d'un tros: suma lliurats i fallits, avança el cursor, esborra les caducades i, si no en queden, «enviat»
function notifResultat_(ctx, req) {
  if (!pot_(ctx, 'notificacions', 'admin')) return { ok: false, error: 'sense_permis' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  let o;
  try {
    const F = filesNotif_(NOTIF_MSG_), x = avisNotif_(F, req.id);
    if (!x) return { ok: false, error: 'no_trobat' };
    if (x.estat !== 'enviant') return { ok: false, error: 'no_en_curs' };
    const cad = (Array.isArray(req.caducades) ? req.caducades : []).filter(endpointOk_);
    const cursor = String(req.cursor || '') > String(x.cursor || '') ? String(req.cursor) : String(x.cursor || '');
    // els motius dels fallits de cada tros se sumen: «3× Apple 410 …» + «2× Apple 410 …» → «5× Apple 410 …»
    const comptes = {};
    String(x.detall || '').split(' · ').concat(String(req.detall || '').split(' · ')).filter(Boolean).forEach((t) => { const m = /^(\d+)× (.*)$/.exec(t); const k = m ? m[2] : t; comptes[k] = (comptes[k] || 0) + (m ? Number(m[1]) : 1); });
    const det = Object.keys(comptes).map((k) => (comptes[k] > 1 ? comptes[k] + '× ' : '') + k).join(' · ').slice(0, 400);
    esborraSubsNotif_(cad);
    const queden = subsAvis_(x, filesNotif_(NOTIF_SUBS_).files).filter((s) => s.id > cursor).length;
    o = desaAvisNotif_(F, x, { lliurats: (Number(x.lliurats) || 0) + (Number(req.lliurats) || 0), fallits: (Number(x.fallits) || 0) + (Number(req.fallits) || 0),
      caducades: (Number(x.caducades) || 0) + cad.length, enviats: (Number(x.enviats) || 0) + (Number(req.n) || 0), cursor: cursor, detall: det, estat: queden ? 'enviant' : 'enviat' });
    if (!queden) marcaVersio_('notificacions', ctx.email);
  } finally { lock.releaseLock(); }
  const r = { ok: true, id: o.id, acabat: o.estat === 'enviat', enviats: Number(o.enviats), total: Number(o.destinataris), lliurats: Number(o.lliurats), fallits: Number(o.fallits), caducades: Number(o.caducades), detall: o.detall };
  return r.acabat ? Object.assign(notifDades_(ctx), r) : r;
}
// Atura un avís que s'ha quedat «enviant» (els dispositius pendents ja no el rebran)
function notifAtura_(ctx, req) {
  if (!pot_(ctx, 'notificacions', 'admin')) return { ok: false, error: 'sense_permis' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const F = filesNotif_(NOTIF_MSG_), x = avisNotif_(F, req.id);
    if (!x) return { ok: false, error: 'no_trobat' };
    if (x.estat === 'enviant') { desaAvisNotif_(F, x, { estat: 'aturat' }); historial_(ctx.email, 'notificacio_atura', 'notificacions', x.id, (x.enviats || 0) + ' de ' + x.destinataris); }
  } finally { lock.releaseLock(); }
  return notifDades_(ctx);
}

// ------------------------------------------------------------------ PAS 169 · AVISOS INTERNS DE GESTIO
// Avisos breus (text amb enllaços) que surten a la finestra flotant de dalt a la dreta a TOTHOM qui entra a GESTIO, fins que
// cadascú marca «No tornis a mostrar l'avís». Només l'administració del mòdul AVISOS els gestiona (el professorat no hi té
// accés ni el veu: els avisos li arriben amb inici_). Puntuals (des d'una data) o periòdics (uns dies de la setmana: cada
// setmana és una ocurrència nova, que torna a sortir encara que s'hagi marcat la de la setmana anterior). Opcionalment, fins a
// una data. Fulls del nucli: avisos_gestio (un avís per fila) i avisos_vistos (qui ha marcat quina ocurrència). Les dates es
// desen com a text AAAA-MM-DD (format de text pla, perquè el full no les converteixi).
const FULL_AVIS_ = 'avisos_gestio', FULL_AVIS_VIST_ = 'avisos_vistos';
const CAP_AVIS_ = ['id_avis', 'text', 'tipus', 'data_inici', 'data_fi', 'dies', 'actiu', 'origen', 'creat', 'creat_per', 'data', 'desat_per'];
const CAP_AVIS_VIST_ = ['email', 'id_avis', 'ocurrencia', 'data'];
const MAX_TEXT_AVIS_ = 500;
const ISO_ = /^\d{4}-\d{2}-\d{2}$/;
const avuiIso_ = () => ara_().slice(0, 10);
const diaSetmanaIso_ = (iso) => { const d = new Date(iso + 'T12:00:00Z').getUTCDay(); return d === 0 ? 7 : d; };   // 1 = dilluns … 7 = diumenge
const sumaDiesIso_ = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// Un full de text pla amb la capçalera donada (es crea si no hi és; les columnes que falten s'afegeixen)
function fullText_(nom, cap) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(nom);
  if (!sh) {
    sh = ss.insertSheet(nom);
    sh.getRange(1, 1, sh.getMaxRows(), Math.max(cap.length, sh.getMaxColumns())).setNumberFormat('@');
    sh.getRange(1, 1, 1, cap.length).setValues([cap]).setFontWeight('bold'); sh.setFrozenRows(1);
    return sh;
  }
  const act = sh.getLastColumn() > 0 ? sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_) : [];
  const falten = cap.filter((k) => act.indexOf(k) < 0);
  if (falten.length) sh.getRange(1, act.length + 1, 1, falten.length).setValues([falten]).setFontWeight('bold');
  return sh;
}
function filesText_(nom, cap) {
  const sh = fullText_(nom, cap), v = sh.getDataRange().getDisplayValues(), c = v[0].map(norm_);
  return { sh: sh, cap: c, files: v.slice(1).map((r, i) => { const o = { _fila: i + 2 }; c.forEach((k, j) => { if (k) o[k] = String(r[j] == null ? '' : r[j]).trim(); }); return o; }) };
}
const filaText_ = (F, o) => F.cap.map((k) => (k in o && o[k] != null ? String(o[k]) : ''));
const diesAvis_ = (x) => String(x.dies || '').split('|').map(Number).filter((n) => n >= 1 && n <= 7);
// L'ocurrència vigent d'un avís (la data de l'última aparició, AAAA-MM-DD) o '' si avui no s'ha de mostrar
function ocurrenciaAvis_(x, avui) {
  if (norm_(x.actiu) === 'no' || !ISO_.test(x.data_inici) || x.data_inici > avui) return '';
  if (x.data_fi && ISO_.test(x.data_fi) && avui > x.data_fi) return '';
  if (x.tipus !== 'periodic') return x.data_inici;
  const D = diesAvis_(x);
  for (let k = 0; k < 7; k++) { const d = sumaDiesIso_(avui, -k); if (d < x.data_inici) return ''; if (D.indexOf(diaSetmanaIso_(d)) >= 0) return d; }
  return '';
}
// Avisos que ha de veure una persona (inici_): els vigents que encara no ha marcat
function avisosPersona_(ctx) {
  try {
    if (amagat_('avisos') && !ctx.dev) return [];   // PAS 169c: amb el mòdul Avisos amagat (Ocult), els avisos només els veu el desenvolupador
    const sh = SpreadsheetApp.getActive().getSheetByName(FULL_AVIS_); if (!sh || sh.getLastRow() < 2) return [];
    const avui = avuiIso_(), vig = llegeixFullSenseMemo_(sh).map((x) => Object.assign(x, { ocurrencia: ocurrenciaAvis_(x, avui) })).filter((x) => x.ocurrencia);
    if (!vig.length) return [];
    const shv = SpreadsheetApp.getActive().getSheetByName(FULL_AVIS_VIST_), vist = {};
    if (shv && shv.getLastRow() > 1) llegeixFullSenseMemo_(shv).forEach((r) => { if (String(r.email).toLowerCase() === ctx.email) vist[r.id_avis + '|' + r.ocurrencia] = 1; });
    return vig.filter((x) => !vist[x.id_avis + '|' + x.ocurrencia]).sort((a, b) => (b.ocurrencia > a.ocurrencia ? 1 : b.ocurrencia < a.ocurrencia ? -1 : 0))
      .map((x) => ({ id: x.id_avis, text: x.text, ocurrencia: x.ocurrencia, tipus: x.tipus === 'periodic' ? 'periodic' : 'puntual' }));
  } catch (e) { return []; }   // els avisos no han d'impedir entrar a GESTIO
}
// «No tornis a mostrar l'avís»: queda marcada l'ocurrència vigent (amb «Entra com a» no es desa res)
function avisosVist_(ctx, req) {
  if (!ctx.email || ctx.comA) return { ok: true };
  const id = String(req.id || ''), oc = String(req.ocurrencia || '');
  if (!/^AVI-\d+$/.test(id) || !ISO_.test(oc)) return { ok: false, error: 'peticio_invalida' };
  const lock = LockService.getScriptLock(); if (!lock.tryLock(10000)) return { ok: false, error: 'ocupat' };
  try {
    const F = filesText_(FULL_AVIS_VIST_, CAP_AVIS_VIST_);
    if (!F.files.some((r) => String(r.email).toLowerCase() === ctx.email && r.id_avis === id && r.ocurrencia === oc)) F.sh.appendRow(filaText_(F, { email: ctx.email, id_avis: id, ocurrencia: oc, data: ara_() }));
  } finally { lock.releaseLock(); }
  return { ok: true };
}
// Mòdul AVISOS (administració): tots els avisos, amb l'ocurrència vigent i quantes persones l'han marcat
function avisosDades_(ctx) {
  if (!pot_(ctx, 'avisos', 'consulta')) return { ok: false, error: 'sense_permis' };
  const avui = avuiIso_(), A = filesText_(FULL_AVIS_, CAP_AVIS_).files.filter((x) => x.id_avis);
  const vist = {}; filesText_(FULL_AVIS_VIST_, CAP_AVIS_VIST_).files.forEach((r) => { const k = r.id_avis + '|' + r.ocurrencia; vist[k] = (vist[k] || 0) + 1; });
  const avisos = A.map((x) => { const oc = ocurrenciaAvis_(x, avui);
    return { id: x.id_avis, text: x.text, tipus: x.tipus === 'periodic' ? 'periodic' : 'puntual', data_inici: x.data_inici, data_fi: x.data_fi, dies: diesAvis_(x), actiu: norm_(x.actiu) !== 'no',
      origen: x.origen, creat: x.creat, creat_per: x.creat_per, data: x.data, desat_per: x.desat_per, ocurrencia: oc, vistos: oc ? vist[x.id_avis + '|' + oc] || 0 : 0 }; })
    .sort((a, b) => (b.data_inici > a.data_inici ? 1 : b.data_inici < a.data_inici ? -1 : 0) || (b.id > a.id ? 1 : -1));
  return { ok: true, esquema: ESQUEMA, nivell: ctx.nivell('avisos'), obert: obert_(ctx), pot_gestionar: pot_(ctx, 'avisos', 'admin') && obert_(ctx), avui: avui, avisos: avisos, visibles: avisosPersona_(ctx) };
}
// Valida un avís; torna [errors, objecte normalitzat]
function validaAvis_(req) {
  const err = [], text = String(req.text || '').replace(/\r/g, '').trim(), tipus = req.tipus === 'periodic' ? 'periodic' : 'puntual';
  const di = String(req.data_inici || ''), df = String(req.data_fi || ''), dies = (Array.isArray(req.dies) ? req.dies : []).map(Number).filter((n, i, a) => n >= 1 && n <= 7 && a.indexOf(n) === i).sort();
  if (!text) err.push('Cal el text de l\'avís.');
  if (text.length > MAX_TEXT_AVIS_) err.push('El text pot tenir com a molt ' + MAX_TEXT_AVIS_ + ' caràcters.');
  if (/<\s*\/?\s*[a-z]/i.test(text)) err.push('El text no pot contenir HTML: els enllaços s\'escriuen [text](https://…) o amb l\'adreça sola.');
  (text.match(/\]\(([^)]*)\)/g) || []).forEach((m) => { if (!/^\]\(https:\/\/[^\s()<>"]+\)$/.test(m)) err.push('Enllaç no vàlid: ' + m.slice(1) + ' (ha de començar per https://).'); });
  if (!ISO_.test(di)) err.push('Cal la data ' + (tipus === 'periodic' ? 'd\'inici' : 'de l\'avís') + '.');
  if (df && (!ISO_.test(df) || df < di)) err.push('La data «fins al» ha de ser posterior o igual a la d\'inici.');
  if (tipus === 'periodic' && !dies.length) err.push('Trieu algun dia de la setmana.');
  return [err, { text: text, tipus: tipus, data_inici: di, data_fi: df, dies: tipus === 'periodic' ? dies.join('|') : '', actiu: req.actiu === false ? 'no' : 'sí' }];
}
const nouIdAvis_ = (F) => 'AVI-' + String(F.files.reduce((m, x) => Math.max(m, Number(String(x.id_avis || '').replace(/^AVI-/, '')) || 0), 0) + 1).padStart(5, '0');
// Desa un avís (nou si no porta id). origen: '' o «butlleti:BUT-…» (el crea el mòdul BUTLLETINS)
function desaAvisGs_(ctx, req, origen) {
  const [err, o] = validaAvis_(req);
  if (err.length) return { ok: false, error: 'dades_invalides', errors: err };
  const F = filesText_(FULL_AVIS_, CAP_AVIS_), id = String(req.id || ''), x = id ? F.files.filter((r) => r.id_avis === id)[0] : null;
  if (id && !x) return { ok: false, error: 'no_trobat' };
  if (x) { const n = Object.assign({}, x, o, { data: ara_(), desat_per: ctx.email }); F.sh.getRange(x._fila, 1, 1, F.cap.length).setValues([filaText_(F, n)]); return { ok: true, id: x.id_avis }; }
  const nid = nouIdAvis_(F);
  F.sh.appendRow(filaText_(F, Object.assign({ id_avis: nid, origen: origen || '', creat: ara_(), creat_per: ctx.email, data: ara_(), desat_per: ctx.email }, o)));
  return { ok: true, id: nid };
}
function avisosAccio_(ctx, req) {
  if (!pot_(ctx, 'avisos', 'admin')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (req.action === 'avisos_desa') {
      const r = desaAvisGs_(ctx, req, '');
      if (!r.ok) return r;
      historial_(ctx.email, req.id ? 'avis_edita' : 'avis_nou', FULL_AVIS_, r.id, String(req.text || '').slice(0, 120));
    } else if (req.action === 'avisos_esborra') {
      const F = filesText_(FULL_AVIS_, CAP_AVIS_), x = F.files.filter((r) => r.id_avis === String(req.id || ''))[0];
      if (!x) return { ok: false, error: 'no_trobat' };
      F.sh.deleteRow(x._fila);
      const V = filesText_(FULL_AVIS_VIST_, CAP_AVIS_VIST_); V.files.filter((r) => r.id_avis === x.id_avis).map((r) => r._fila).sort((a, b) => b - a).forEach((f) => V.sh.deleteRow(f));
      historial_(ctx.email, 'avis_esborra', FULL_AVIS_, x.id_avis, x.text.slice(0, 120));
    } else return { ok: false, error: 'accio_desconeguda' };
  } finally { lock.releaseLock(); }
  return avisosDades_(ctx);
}

// ------------------------------------------------------------------ PAS 169 · BUTLLETINS
// Enllaços als butlletins del centre (un document de Drive amb els esdeveniments de les ~2 setmanes següents), associats a un
// curs escolar. El professorat (consulta) veu els PUBLICATS del curs triat (per defecte, l'actual), el darrer destacat;
// l'administració els dona d'alta, els modifica, els publica o els retira, els esborra i en fa l'«avís»: crea (o actualitza)
// un avís del mòdul AVISOS en una data (per defecte, el dilluns següent) amb l'enllaç al butlletí. Full: butlletins (nucli).
// Perquè el professorat el tingui de seguida, la llista publicada de cada curs es guarda a la memòria cau de l'script
// (es buida en desar) i el navegador en guarda una còpia que mostra mentre arriba la resposta.
const FULL_BUTLL_ = 'butlletins';
const CAP_BUTLL_ = ['id_butlleti', 'curs', 'titol', 'data_inici', 'data_fi', 'url', 'descripcio', 'estat', 'publicat', 'id_avis', 'creat', 'creat_per', 'data', 'desat_per', 'data_publicacio'];   // PAS 170: + data_publicacio (publicació programada)
const CURS_RE_BUTLL_ = /^\d{4}-\d{4}$/;
const clauCauButll_ = (c) => 'gestio_butll_' + c;
function butllPublicats_(curs) {
  let cache = null;
  try { cache = CacheService.getScriptCache(); const t = cache.get(clauCauButll_(curs)); if (t) return JSON.parse(t); } catch (e) { /* sense memòria cau */ }
  const ll = filesText_(FULL_BUTLL_, CAP_BUTLL_).files.filter((x) => x.id_butlleti && x.curs === curs && x.estat === 'publicat').map(vistaButll_).sort(ordreButll_);
  try { const t = JSON.stringify(ll); if (cache && t.length < 95000) cache.put(clauCauButll_(curs), t, 21600); } catch (e) { /* res */ }
  return ll;   // (inclou els programats: qui la fa servir els filtra per la data de publicació, visibleButll_)
}
const vistaButll_ = (x) => ({ id: x.id_butlleti, curs: x.curs, titol: x.titol, data_inici: x.data_inici, data_fi: x.data_fi, url: x.url, descripcio: x.descripcio, estat: x.estat === 'publicat' ? 'publicat' : 'esborrany', publicat: x.publicat, id_avis: x.id_avis, data_publicacio: ISO_.test(x.data_publicacio || '') ? x.data_publicacio : '' });
// PAS 170: el professorat veu un butlletí publicat a partir de la seva data de publicació (si en té)
const visibleButll_ = (b, avui) => b.estat === 'publicat' && (!b.data_publicacio || b.data_publicacio <= avui);
const ordreButll_ = (a, b) => (b.data_inici > a.data_inici ? 1 : b.data_inici < a.data_inici ? -1 : (b.id > a.id ? 1 : -1));
function butllDades_(ctx, req) {
  if (!pot_(ctx, 'butlletins', 'consulta')) return { ok: false, error: 'sense_permis' };
  const actual = String(ctx.cfg.curs || ''), curs = CURS_RE_BUTLL_.test(String(req.curs || '')) ? String(req.curs) : actual, adm = pot_(ctx, 'butlletins', 'admin');
  const base = { ok: true, nivell: ctx.nivell('butlletins'), obert: obert_(ctx), pot_gestionar: adm && obert_(ctx), curs: curs, curs_actual: actual, avui: avuiIso_() };
  if (!adm) {
    const ll = butllPublicats_(curs).filter((b) => visibleButll_(b, base.avui));
    // cursos amb algun butlletí publicat (es desa a la memòria cau amb la llista de l'actual)
    let cursos = null; try { const t = CacheService.getScriptCache().get('gestio_butll_cursos'); if (t) cursos = JSON.parse(t); } catch (e) { /* res */ }
    if (!cursos) { cursos = filesText_(FULL_BUTLL_, CAP_BUTLL_).files.filter((x) => x.estat === 'publicat').map((x) => x.curs).filter((c, i, a) => CURS_RE_BUTLL_.test(c) && a.indexOf(c) === i);
      try { CacheService.getScriptCache().put('gestio_butll_cursos', JSON.stringify(cursos), 21600); } catch (e) { /* res */ } }
    return Object.assign(base, { cursos: cursos.concat([actual]).filter((c, i, a) => c && a.indexOf(c) === i).sort().reverse(), butlletins: ll });
  }
  const tots = filesText_(FULL_BUTLL_, CAP_BUTLL_).files.filter((x) => x.id_butlleti);
  const cursos = tots.map((x) => x.curs).concat([actual, cursSeguent_(actual)]).filter((c, i, a) => CURS_RE_BUTLL_.test(c) && a.indexOf(c) === i).sort().reverse();
  const A = filesText_(FULL_AVIS_, CAP_AVIS_).files, avui = avuiIso_();
  const ll = tots.filter((x) => x.curs === curs).map((x) => { const v = vistaButll_(x), a = A.filter((y) => y.id_avis === x.id_avis)[0];
    v.avis = a ? { id: a.id_avis, data: a.data_inici, actiu: norm_(a.actiu) !== 'no', vigent: !!ocurrenciaAvis_(a, avui), text: a.text } : null; return v; }).sort(ordreButll_);
  return Object.assign(base, { cursos: cursos, butlletins: ll });
}
function validaButll_(req) {
  const err = [], o = { curs: String(req.curs || ''), titol: String(req.titol || '').replace(/\s+/g, ' ').trim(), data_inici: String(req.data_inici || ''), data_fi: String(req.data_fi || ''),
    url: String(req.url || '').trim(), descripcio: String(req.descripcio || '').replace(/\s+/g, ' ').trim(), estat: req.estat === 'publicat' ? 'publicat' : 'esborrany',
    data_publicacio: req.estat === 'publicat' ? String(req.data_publicacio || '') : '' };
  if (o.data_publicacio && !ISO_.test(o.data_publicacio)) err.push('La data de publicació no és vàlida.');
  if (o.data_publicacio && o.data_publicacio <= avuiIso_()) o.data_publicacio = '';   // avui o abans: es publica ara
  if (!CURS_RE_BUTLL_.test(o.curs)) err.push('Cal el curs escolar (aaaa-aaaa).');
  if (!o.titol || o.titol.length > 120) err.push('El títol ha de tenir entre 1 i 120 caràcters.');
  if (!ISO_.test(o.data_inici)) err.push('Cal la data d\'inici del període.');
  if (o.data_fi && (!ISO_.test(o.data_fi) || o.data_fi < o.data_inici)) err.push('La data de final ha de ser posterior o igual a la d\'inici.');
  if (!/^https:\/\/[^\s<>"]+$/.test(o.url) || o.url.length > 500) err.push('Cal l\'enllaç al document (https://…, p. ex. el de Google Drive).');
  if (o.descripcio.length > 300) err.push('La descripció pot tenir com a molt 300 caràcters.');
  return [err, o];
}
function butllAccio_(ctx, req) {
  if (!pot_(ctx, 'butlletins', 'admin')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  let curs = '';
  try {
    const F = filesText_(FULL_BUTLL_, CAP_BUTLL_), id = String(req.id || ''), x = id ? F.files.filter((r) => r.id_butlleti === id)[0] : null;
    if (id && !x) return { ok: false, error: 'no_trobat' };
    const escriu = (o) => F.sh.getRange(o._fila, 1, 1, F.cap.length).setValues([filaText_(F, o)]);
    if (req.action === 'butlletins_desa') {
      const [err, o] = validaButll_(req);
      if (err.length) return { ok: false, error: 'dades_invalides', errors: err };
      if (o.estat === 'publicat' && !(x && x.estat === 'publicat')) o.publicat = ara_();
      if (x) { escriu(Object.assign({}, x, o, { data: ara_(), desat_per: ctx.email })); curs = o.curs; if (x.curs !== o.curs) buidaCauButll_(x.curs); }
      else {
        const nid = 'BUT-' + String(F.files.reduce((m, r) => Math.max(m, Number(String(r.id_butlleti || '').replace(/^BUT-/, '')) || 0), 0) + 1).padStart(4, '0');
        F.sh.appendRow(filaText_(F, Object.assign({ id_butlleti: nid, creat: ara_(), creat_per: ctx.email, data: ara_(), desat_per: ctx.email, publicat: o.estat === 'publicat' ? ara_() : '' }, o)));
        curs = o.curs; req.id = nid;
      }
      historial_(ctx.email, id ? 'butlleti_edita' : 'butlleti_nou', FULL_BUTLL_, req.id, o.titol + ' · ' + o.estat);
    } else if (req.action === 'butlletins_publica') {
      if (!x) return { ok: false, error: 'no_trobat' };
      const pub = req.publicat !== false;
      escriu(Object.assign({}, x, { estat: pub ? 'publicat' : 'esborrany', publicat: pub ? (x.publicat || ara_()) : x.publicat, data_publicacio: '', data: ara_(), desat_per: ctx.email }));   // PAS 170: Publica = ara
      curs = x.curs; historial_(ctx.email, pub ? 'butlleti_publica' : 'butlleti_retira', FULL_BUTLL_, x.id_butlleti, x.titol);
      if (!pub && x.id_avis) desactivaAvisButll_(x.id_avis);   // retirat: el seu avís ja no surt
    } else if (req.action === 'butlletins_esborra') {
      if (!x) return { ok: false, error: 'no_trobat' };
      F.sh.deleteRow(x._fila); curs = x.curs;
      if (x.id_avis) desactivaAvisButll_(x.id_avis);
      historial_(ctx.email, 'butlleti_esborra', FULL_BUTLL_, x.id_butlleti, x.titol);
    } else if (req.action === 'butlletins_avis') {
      // Crea o actualitza l'avís del butlletí (mòdul AVISOS): puntual, des de la data triada i fins al final del període
      if (!x) return { ok: false, error: 'no_trobat' };
      if (x.estat !== 'publicat') return { ok: false, error: 'butlleti_no_publicat' };
      const data = String(req.data || '');
      if (ISO_.test(x.data_publicacio || '') && ISO_.test(data) && data < x.data_publicacio) return { ok: false, error: 'avis_abans_publicacio' };   // PAS 170
      const text = String(req.text || '').trim() || ('📰 Nou butlletí: ' + x.titol + ' · [Obre el butlletí](' + x.url + ')');
      const r = desaAvisGs_(ctx, { id: x.id_avis && filesText_(FULL_AVIS_, CAP_AVIS_).files.some((a) => a.id_avis === x.id_avis) ? x.id_avis : '', text: text, tipus: 'puntual', data_inici: data,
        data_fi: x.data_fi && x.data_fi >= data ? x.data_fi : '', actiu: true }, 'butlleti:' + x.id_butlleti);
      if (!r.ok) return r;
      escriu(Object.assign({}, x, { id_avis: r.id, data: ara_(), desat_per: ctx.email })); curs = x.curs;
      historial_(ctx.email, 'butlleti_avis', FULL_BUTLL_, x.id_butlleti, r.id + ' · ' + data);
    } else return { ok: false, error: 'accio_desconeguda' };
  } finally { lock.releaseLock(); }
  buidaCauButll_(curs);
  return Object.assign(butllDades_(ctx, { curs: curs || req.curs }), { visibles: avisosPersona_(ctx) });   // la pròpia finestra d'avisos, al dia
}
function buidaCauButll_(curs) { try { CacheService.getScriptCache().removeAll([clauCauButll_(curs), 'gestio_butll_cursos']); } catch (e) { /* res */ } }
function desactivaAvisButll_(idAvis) {
  const F = filesText_(FULL_AVIS_, CAP_AVIS_), a = F.files.filter((r) => r.id_avis === idAvis)[0];
  if (a && norm_(a.actiu) !== 'no') F.sh.getRange(a._fila, 1, 1, F.cap.length).setValues([filaText_(F, Object.assign({}, a, { actiu: 'no', data: ara_() }))]);
}

// ------------------------------------------------------------------ PAS 89 · CÀRRECS (Currículum › Assignacions › Càrrecs)
// Un sol lloc per als càrrecs: els departaments/àmbits i els seus caps, el tutor/a de cada grup-classe (la matèria Tutoria del
// Currículum o, si el grup no la té, config › tutories_sense_materia) i la resta de càrrecs (llista de config › carrecs). El
// camp «Càrrec» del professorat el calcula sincronitzaCarrecs_ i ja no s'edita al Professorat ni a l'Ocupació.
const AUTO_CARREC_ = /^(Tutor\/a |Cap de )/;
// PAS 89c: «Cap d'Estudis» i «Cap d’estudis» són el mateix càrrec (majúscules, apòstrofs i espais no compten)
const clauCarrec_ = (c) => String(c || '').toLowerCase().replace(/[’`´]/g, "'").replace(/\s+/g, ' ').trim();
function tutorsExtra_(cfg) {
  try { const o = JSON.parse(String((cfg || CTX_CFG_ || llegeixConfig_()).tutories_sense_materia || '{}')); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; }
}
const ambCarrecs_ = (r, cal) => { if (cal && r && r.ok) { try { const n = sincronitzaCarrecs_(); if (n) r.carrecs_actualitzats = n; } catch (e) { r.carrecs_error = String(e && e.message || e); } } return r; };
// Qui té càrrec: el professorat de la planificació i les fitxes de prova (com els caps)
function personesCarrec_() { const ids = {}; capsPossibles_().forEach((p) => { ids[p.id] = 1; }); return ids; }
// Escriu el camp «carrec» de cada persona: altres càrrecs + «Tutor/a <grup>» + «Cap de <departament/àmbit>».
// altres: {id_professor: [càrrecs]} (si no hi és, es mantenen els que ja tenia que no són de tutoria ni de cap).
function sincronitzaCarrecs_(altres) {
  const sh = fullModul_(MODULS.professorat, campsDe_('professorat', true)), vals = sh.getDataRange().getValues(), cap = vals[0].map(norm_);
  const cC = cap.indexOf('carrec'); if (cC < 0) return 0;
  const qui = personesCarrec_(), tut = tutoriesCurriculum_(), caps = {};
  departaments_().forEach((d) => { if (d.cap) (caps[d.cap] = caps[d.cap] || []).push(d.nom); });
  let n = 0;
  vals.slice(1).forEach((r, i) => {
    const o = {}; cap.forEach((k, j) => { o[k] = r[j]; }); const id = String(o.id_professor || '');
    if (!id || !o.nom || !qui[id]) return;   // els de baixa (o substituïts) es deixen com estaven
    const c0 = String(o.carrec || '').trim();
    const mant = altres && Array.isArray(altres[id]) ? altres[id] : partsCarrec_(c0).filter((x) => !AUTO_CARREC_.test(x));
    const auto = (tut[nomCognoms_(o)] || []).map((x) => 'Tutor/a ' + x.grup).concat((caps[id] || []).map((d) => 'Cap de ' + d));
    const nou = mant.concat(auto).map((x) => String(x).trim()).filter((x, k, a) => x && a.indexOf(x) === k).join(' · ');
    if (nou !== c0) { sh.getRange(i + 2, cC + 1).setValue(nou); n++; }
  });
  if (n) marcaVersio_('professorat', 'càrrecs');
  return n;
}
const potCarrecs_ = (ctx) => pot_(ctx, 'curriculum', 'edicio');
function carrecsDades_(ctx) {
  if (!potCarrecs_(ctx)) return { ok: false, error: 'sense_permis' };
  const cfg = ctx.cfg || llegeixConfig_(), GN = grupsNivell_(cfg), ex = tutorsExtra_(cfg);
  const profs = capsPossibles_().sort((a, b) => normNom_(a.nom).localeCompare(normNom_(b.nom), 'ca')), perId = {}, perNom = {};
  profs.forEach((p) => { perId[p.id] = p; perNom[normNom_(p.nom)] = p; });
  // Tutories: una fila per cada fila de Tutoria del Currículum; els grups-classe sense Tutoria, una fila «sense matèria»
  const tutoria = llegeix_(FULL.curg).filter((r) => /^tutoria/i.test(String(r.materia || '')) && r.id_assignacio), perGrup = {};
  tutoria.forEach((r) => { (perGrup[r.grup] = perGrup[r.grup] || []).push(r); });
  const grups = []; NIVELLS_ESO.concat(NIVELLS_BAT).forEach((n) => (GN[n] || []).forEach((g) => grups.push({ nivell: n, grup: g })));
  Object.keys(perGrup).forEach((g) => { if (!grups.some((x) => x.grup === g)) grups.push({ nivell: perGrup[g][0].nivell, grup: g }); });
  const tutories = []; grups.forEach((x) => {
    if (perGrup[x.grup]) perGrup[x.grup].forEach((r) => { const p = perNom[normNom_(r.professor)]; tutories.push({ id: r.id_assignacio, nivell: x.nivell, grup: x.grup, materia: r.materia, professor: p ? p.id : '', professor_nom: r.professor || '' }); });
    else tutories.push({ id: '', nivell: x.nivell, grup: x.grup, materia: '', professor: perId[ex[x.grup]] ? ex[x.grup] : '', professor_nom: perId[ex[x.grup]] ? perId[ex[x.grup]].nom : '' });
  });
  // Altres càrrecs: la llista (config › carrecs) i qui en té cadascun (els que no són a la llista s'hi afegeixen)
  const llista = carrecsLlista_(cfg), assignacions = {}, fora = [], perClau = {};
  llista.forEach((c) => { if (!perClau[clauCarrec_(c)]) perClau[clauCarrec_(c)] = c; });
  llegeix_(FULL.prof).forEach((p) => { if (!perId[p.id_professor]) return; partsCarrec_(p.carrec).filter((c0) => !AUTO_CARREC_.test(c0)).forEach((c0) => {
    let c = perClau[clauCarrec_(c0)]; if (!c) { c = String(c0).replace(/\s+/g, ' ').trim(); perClau[clauCarrec_(c0)] = c; fora.push(c); }   // escrit diferent → el nom de la llista
    if (!assignacions[c]) assignacions[c] = []; if (assignacions[c].indexOf(p.id_professor) < 0) assignacions[c].push(p.id_professor); }); });
  return { ok: true, obert: obert_(ctx), pot_departaments: pot_(ctx, 'curriculum', 'admin') || pot_(ctx, 'desiderata', 'admin') || pot_(ctx, 'departaments', 'admin'),
    departaments: departaments_().map((d) => ({ id: d.id, nom: d.nom, especialitats: d.especialitats, cap: d.cap, cap_nom: perId[d.cap] ? perId[d.cap].nom : '' })),
    professorat: profs.map((p) => ({ id: p.id, nom: p.nom, especialitat: p.especialitat || '' })), tutories: tutories,
    carrecs: llista.concat(fora), fora_llista: fora, per_defecte: !String(cfg.carrecs || '').trim(), assignacions: assignacions };
}
// req: {tutories: [{id (id_assignacio) o grup, professor (id)}], carrecs: [llista], assignacions: {càrrec: [id_professor]}}
function carrecsDesa_(ctx, req) {
  if (!potCarrecs_(ctx)) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const perId = {}; capsPossibles_().forEach((p) => { perId[p.id] = p; });
  const llista = [], vist = {}; (Array.isArray(req.carrecs) ? req.carrecs : []).forEach((c) => { const x = String(c || '').replace(/\s+/g, ' ').replace(/·/g, '-').trim().slice(0, 80);
    if (x && !AUTO_CARREC_.test(x) && !vist[clauCarrec_(x)]) { vist[clauCarrec_(x)] = x; llista.push(x); } });
  if (llista.length > 200) return { ok: false, error: 'massa_carrecs' };
  const A = req.assignacions && typeof req.assignacions === 'object' ? req.assignacions : {}, altres = {};
  Object.keys(perId).forEach((id) => { altres[id] = []; });
  for (const c0 of Object.keys(A)) { const c = vist[clauCarrec_(c0)]; if (!c) return { ok: false, error: 'carrec_desconegut', detall: c0 };   // PAS 89c: escrit diferent → el de la llista
    (Array.isArray(A[c0]) ? A[c0] : []).forEach((id) => { if (altres[id] && altres[id].indexOf(c) < 0) altres[id].push(c); }); }
  const tut = Array.isArray(req.tutories) ? req.tutories.slice(0, 300) : [];
  for (const t of tut) if (t.professor && !perId[t.professor]) return { ok: false, error: 'professor_desconegut', detall: String(t.grup || t.id || '') };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  let nTut = 0;
  try {
    // Tutories amb matèria: el professor/a de la fila del Currículum (com si es canviés a la graella)
    const ambId = tut.filter((t) => t.id);
    if (ambId.length) {
      const sh = SpreadsheetApp.getActive().getSheetByName(FULL.curg), v = sh.getDataRange().getValues(), cap = v[0].map(norm_), cI = cap.indexOf('id_assignacio'), cP = cap.indexOf('professor');
      const fila = {}; v.forEach((r, i) => { if (i) fila[String(r[cI])] = i; });
      ambId.forEach((t) => { const i = fila[String(t.id)]; if (i === undefined || !/^tutoria/i.test(String(v[i][cap.indexOf('materia')] || ''))) return;
        const nom = t.professor ? perId[t.professor].nom : ''; if (String(v[i][cP] || '') === nom) return; sh.getRange(i + 1, cP + 1).setValue(nom); nTut++; });
      if (nTut) marcaVersio_('curriculum_grups', ctx.email);
    }
    // Tutories sense matèria: config › tutories_sense_materia
    const sense = tut.filter((t) => !t.id && t.grup);
    if (sense.length) { const ex = tutorsExtra_(ctx.cfg); let canvi = false;
      sense.forEach((t) => { const g = String(t.grup); if ((ex[g] || '') === (t.professor || '')) return; canvi = true; nTut++; if (t.professor) ex[g] = t.professor; else delete ex[g]; });
      if (canvi) { posaConfig_('tutories_sense_materia', JSON.stringify(ex)); invalidaCtx_(); } }
    posaConfig_('carrecs', JSON.stringify(llista)); invalidaCtx_();
    const n = sincronitzaCarrecs_(altres);
    historial_(ctx.email, 'carrecs', FULL.prof, '', nTut + ' tutories · ' + n + ' docents amb el càrrec canviat');
    marcaVersio_('ocupacio', ctx.email);
  } finally { lock.releaseLock(); }
  return Object.assign(carrecsDades_(Object.assign({}, ctx, { cfg: llegeixConfig_() })), { tutories_canviades: nTut });
}
// Una sola vegada (configura): els «Tutor/a <grup>» escrits a mà al càrrec d'un grup sense Tutoria al Currículum passen a
// config › tutories_sense_materia (així no es perden quan el càrrec es calcula sol)
function migraCarrecs_() {
  const cfg = llegeixConfig_(); if (String(cfg.carrecs_migrats || '') === 'si') return;
  const ambMateria = {}; llegeix_(FULL.curg).forEach((r) => { if (/^tutoria/i.test(String(r.materia || ''))) ambMateria[r.grup] = 1; });
  const GN = grupsNivell_(cfg), grups = {}; Object.keys(GN).forEach((n) => GN[n].forEach((g) => { grups[normGrupAmon_(g)] = g; }));
  const ex = tutorsExtra_(cfg), qui = personesCarrec_(); let n = 0;
  llegeix_(FULL.prof).forEach((p) => { if (!qui[p.id_professor]) return; partsCarrec_(p.carrec).forEach((c) => { const m = /^tutor\/?a?\s+(.+)$/i.exec(c); if (!m) return;
    const g = grups[normGrupAmon_(m[1])]; if (g && !ambMateria[g] && !ex[g]) { ex[g] = p.id_professor; n++; } }); });
  if (n) posaConfig_('tutories_sense_materia', JSON.stringify(ex));
  posaConfig_('carrecs_migrats', 'si'); invalidaCtx_();
  const k = sincronitzaCarrecs_();
  Logger.log('Càrrecs: ' + n + ' tutories de grups sense matèria Tutoria recuperades del càrrec; ' + k + ' docents amb el càrrec recalculat.');
}

// ------------------------------------------------------------------ PAS 88 · LLIBRES DE TEXT (abans, el lloc separat «Llibres»)
// Les dades continuen al full joanmiro_db (config › db_llibres), amb les mateixes pestanyes: departaments, materies, llibres,
// observacions_generals, seguiment, historial i config (estat, termini, curs publicat, curs_gestio, opcio_A, opcio_B).
// Novetat: cada matèria té una ESPECIALITAT (columna nova «especialitat» de materies) i, per tant, un DEPARTAMENT/ÀMBIT de
// GESTIO (Currículum › Assignacions › Càrrecs). Només el CAP del departament/àmbit edita (nivell edició
// del mòdul, equip EQ-CAPS); l'administració del mòdul ho edita tot, fa el seguiment, les observacions, prepara cursos i
// configura. Sense codis d'accés: només el compte de l'institut. La pàgina pública és /llibres.html del web (publics › llibres).
// La pestanya «departaments» de joanmiro_db no es toca (la fa servir Programacions).
const LL_ = { dep: 'departaments', mat: 'materies', llib: 'llibres', conf: 'config', obs: 'observacions_generals', seg: 'seguiment', hist: 'historial' };
const LL_CAP_SEG_ = ['departament', 'curs', 'darrer_desat', 'desat_per', 'elements', 'acabat', 'data_acabat', 'acabat_per'];
const LL_NIVELLS_ = ['ESO 1r', 'ESO 2n', 'ESO 3r', 'ESO 4t', 'BAT 1r', 'BAT 2n'];
const LL_NIVELL_GESTIO_ = { 'ESO 1r': '1r ESO', 'ESO 2n': '2n ESO', 'ESO 3r': '3r ESO', 'ESO 4t': '4t ESO', 'BAT 1r': '1r BAT', 'BAT 2n': '2n BAT' };
const LL_MAX_LLIBRES_ = 2, LL_MAX_OBS_ = 10, LL_TIPUS_ = ['llibre', 'lectura', 'material'], LL_FORMATS_ = ['paper', 'digital', 'paper+digital'];
const LL_CFG_DEF_ = { estat: 'obert', termini: '', curs: '2026-2027', curs_gestio: '2026-2027',
  opcio_A: 'Comprar-los a ABACUS, fer reciclatge al centre o comprar-los al distribuïdor de llibres de text que es consideri.',
  opcio_B: 'Comprar-los a ABACUS o comprar-los al distribuïdor de llibres de text que es consideri.' };
const idLlibres_ = () => (String((CTX_CFG_ || llegeixConfig_()).db_llibres || '').match(/[-\w]{25,}/) || [''])[0];
function ssLlibres_() {
  const id = idLlibres_(); if (!id) throw new Error('llibres_no_configurat');
  return SS_OBERTS_[id] || (SS_OBERTS_[id] = SpreadsheetApp.openById(id));
}
const llNorm_ = (s) => String(s || '').toLowerCase().replace(/\(.*?\)/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
const llText_ = (v, max) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
const llCursValid_ = (c) => /^\d{4}-\d{4}$/.test(String(c || '').trim());
const llCursAnterior_ = (c) => { const a = Number(String(c).slice(0, 4)); return a ? (a - 1) + '-' + a : ''; };
const llIsbn_ = (v) => String(v == null ? '' : v).replace(/[^0-9Xx]/g, '').toUpperCase();
const llOpcio_ = (nou) => { const n = String(nou == null ? '' : nou).toLowerCase(); return n === 'si' ? 'B' : n === 'no' ? 'A' : ''; };
const llSiNo_ = (v, tipus) => { if (tipus === 'material') return ''; const s = String(v == null ? '' : v).toLowerCase(); return s === 'si' || s === 'no' ? s : (tipus === 'material' ? '' : 'no'); };
function llFormat_(v, tipus) {
  if (tipus === 'material') return '';   // als materials, Nou, Format i On comprar-lo queden en blanc
  const s = String(v == null ? '' : v).toLowerCase().replace(/\s+/g, '').replace('í', 'i');
  if (LL_FORMATS_.indexOf(s) >= 0) return s; if (s === 'digital+paper') return 'paper+digital';
  if (s === 'si') return 'digital'; if (s === 'no') return 'paper';
  return tipus === 'material' ? '' : 'paper';
}
function llFull_(nom, cap) {
  const ss = ssLlibres_(); let sh = ss.getSheetByName(nom);
  if (!sh && cap) { sh = ss.insertSheet(nom); sh.getRange(1, 1, 1, cap.length).setValues([cap]).setFontWeight('bold'); }
  return sh;
}
const llCap_ = (sh) => (sh && sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(llNorm_) : []);
function llTaula_(nom) {
  const sh = ssLlibres_().getSheetByName(nom); if (!sh || sh.getLastRow() < 1) return { sh: sh, cap: [], files: [], idx: () => -1 };
  const v = sh.getDataRange().getDisplayValues(), cap = v[0].map(llNorm_);
  return { sh: sh, cap: cap, files: v.slice(1).filter((r) => r.join('') !== ''), idx: (k) => cap.indexOf(k) };
}
function llCfg_() {
  const cfg = Object.assign({}, LL_CFG_DEF_), sh = ssLlibres_().getSheetByName(LL_.conf);
  if (sh) sh.getDataRange().getValues().slice(1).forEach((r) => { const k = String(r[0] || '').trim(); if (k) cfg[k] = r[1] instanceof Date ? Utilities.formatDate(r[1], 'Europe/Madrid', 'dd/MM/yyyy') : String(r[1]).trim(); });
  return cfg;
}
function llObert_(cfg) {
  if (String(cfg.estat).toLowerCase() !== 'obert') return { obert: false, motiu: 'tancat' };
  const m = String(cfg.termini || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m && new Date() > new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 23, 59, 59)) return { obert: false, motiu: 'termini' };
  return { obert: true, motiu: '' };
}
function llMateries_(cfg) {
  const T = llTaula_(LL_.mat), v = (r, k) => (T.idx(k) >= 0 ? String(r[T.idx(k)] || '').trim() : '');
  return T.files.map((r) => ({ nivell: v(r, 'nivell'), materia: v(r, 'materia'), tipus: v(r, 'tipus'), departament: v(r, 'departament'), especialitat: v(r, 'especialitat'), curs: v(r, 'curs') || cfg.curs }))
    .filter((m) => m.nivell && m.materia).map((m) => Object.assign(m, { id_materia: m.nivell + ' - ' + m.materia }));
}
function llColsLlibres_(cap) {
  const b = function () { for (let i = 0; i < arguments.length; i++) { const j = cap.indexOf(arguments[i]); if (j >= 0) return j; } return -1; };
  return { departament: b('departament'), id_materia: b('id_materia', 'materia'), curs: b('curs'), tipus: b('tipus'), ordre: b('ordre'), titol: b('titol'), editorial: b('editorial'), isbn: b('isbn'),
    nou: b('nou'), format: b('format', 'digital'), on_comprar: b('on comprar-lo', 'on comprar', 'on_comprar'), observacions: b('observacions', 'obsevacions'), data: b('data'), desat_per: b('desat_per', 'desat per') };
}
function llLlibres_(cfg) {
  const sh = ssLlibres_().getSheetByName(LL_.llib); if (!sh || sh.getLastRow() < 2) return [];
  const cap = llCap_(sh), col = llColsLlibres_(cap), vals = sh.getRange(2, 1, sh.getLastRow() - 1, cap.length).getDisplayValues();
  const v = (r, k) => (col[k] >= 0 ? String(r[col[k]] || '').trim() : '');
  return vals.filter((r) => r.join('') !== '').map((r) => ({ departament: v(r, 'departament'), id_materia: v(r, 'id_materia'), curs: v(r, 'curs') || cfg.curs, tipus: v(r, 'tipus') || 'llibre',
    ordre: Number(v(r, 'ordre')) || 1, titol: v(r, 'titol'), editorial: v(r, 'editorial'), isbn: v(r, 'isbn'), nou: v(r, 'nou'), format: llFormat_(v(r, 'format'), v(r, 'tipus') || 'llibre'),
    observacions: v(r, 'observacions'), data: v(r, 'data'), desat_per: v(r, 'desat_per') }));
}
function llSeguiment_() {
  const T = llTaula_(LL_.seg), v = (r, k) => (T.idx(k) >= 0 ? String(r[T.idx(k)] || '').trim() : '');
  return T.files.map((r) => ({ departament: v(r, 'departament'), curs: v(r, 'curs'), darrer_desat: v(r, 'darrer_desat'), desat_per: v(r, 'desat_per'), elements: v(r, 'elements'),
    acabat: v(r, 'acabat') === 'si', data_acabat: v(r, 'data_acabat'), acabat_per: v(r, 'acabat_per') })).filter((x) => x.departament && x.curs);
}
function llObs_(curs, cfg) {
  const T = llTaula_(LL_.obs), res = {};
  T.files.map((r) => ({ n: String(r[T.idx('nivell')] || '').trim(), o: Number(r[T.idx('ordre')]) || 0, t: String(r[T.idx('text')] || '').trim(), c: (T.idx('curs') >= 0 && String(r[T.idx('curs')] || '').trim()) || cfg.curs }))
    .filter((x) => x.n && x.t && x.c === curs).sort((a, b) => a.o - b.o).forEach((x) => { (res[x.n] = res[x.n] || []).push(x.t); });
  return res;
}
// Especialitat → departament/àmbit de GESTIO
function llMapaDeps_() { const m = {}; departaments_().forEach((d) => d.especialitats.forEach((e) => { if (!m[e]) m[e] = d.id; })); return m; }
// Proposta d'especialitat d'una matèria a partir del Currículum (mateix nivell i nom; si no, el mateix nom a qualsevol nivell)
function llProposta_(cur) {
  const per = {}, nom = {}, net = (s) => llNorm_(s).replace(/[-–·].*$/, '').replace(/\b(optativa|opcio|modalitat)\b.*$/, '').trim();
  cur.forEach((c) => { if (!c.especialitat || !c.materia) return; per[c.nivell + '|' + net(c.materia)] = c.especialitat; const k = net(c.materia); if (nom[k] === undefined) nom[k] = c.especialitat; else if (nom[k] !== c.especialitat) nom[k] = ''; });
  return (m) => per[(LL_NIVELL_GESTIO_[m.nivell] || m.nivell) + '|' + net(m.materia)] || nom[net(m.materia)] || '';
}
// Qui pot editar un departament/àmbit: l'administració del mòdul, o el seu cap (amb nivell d'edició)
function llPot_(ctx, idDep) {
  if (pot_(ctx, 'llibres', 'admin')) return true;
  if (!pot_(ctx, 'llibres', 'edicio')) return false;
  const p = ctx.persona && String(ctx.persona.id || '');
  return !!p && departaments_().some((d) => d.id === idDep && d.cap === p);
}
function llibresDades_(ctx, req) {
  if (!pot_(ctx, 'llibres', 'consulta')) return { ok: false, error: 'sense_permis' };
  if (!idLlibres_()) return { ok: false, error: 'llibres_no_configurat' };
  const cfg = llCfg_(), admin = pot_(ctx, 'llibres', 'admin'), c = llCursValid_(req.curs) ? req.curs : (cfg.curs_gestio || cfg.curs);
  const noms = {}; llegeix_(FULL.prof).forEach((p) => { noms[p.id_professor] = [p.nom, p.cognom1, p.cognom2].filter(Boolean).join(' '); });
  const mapa = llMapaDeps_(), totesMat = llMateries_(cfg), totsLl = llLlibres_(cfg);
  let deps = departaments_().map((d) => ({ id: d.id, nom: d.nom, especialitats: d.especialitats, cap: noms[d.cap] || '', edita: llPot_(ctx, d.id) }));
  const meus = deps.filter((d) => d.edita);
  if (!admin && meus.length) deps = meus;   // el cap només veu els seus (com a la pàgina web dels departaments)
  const vis = {}; deps.forEach((d) => { vis[d.id] = 1; });
  const materies = totesMat.filter((m) => m.curs === c).map((m) => Object.assign({}, m, { dep: mapa[m.especialitat] || '' }))
    .filter((m) => admin || vis[m.dep]);
  const ids = {}; materies.forEach((m) => { ids[m.id_materia] = 1; });
  const ant = llCursAnterior_(c), anteriors = {};
  totsLl.filter((l) => l.curs === ant && l.tipus !== 'material' && ids[l.id_materia]).forEach((l) => { const i = llIsbn_(l.isbn); if (i) (anteriors[l.id_materia] = anteriors[l.id_materia] || []).push(i); });
  const cursos = {}; [cfg.curs, cfg.curs_gestio].concat(totesMat.map((m) => m.curs), totsLl.map((l) => l.curs)).forEach((x) => { if (llCursValid_(x)) cursos[x] = 1; });
  const ll = Object.keys(cursos).sort(); if (ll.length) { const a = Number(ll[ll.length - 1].slice(0, 4)) + 1; cursos[a + '-' + (a + 1)] = 1; }
  const o = llObert_(cfg), editable = admin || c === (cfg.curs_gestio || cfg.curs);
  const esps = {}; ESPECIALITATS.forEach((e) => { esps[e] = 1; }); departaments_().forEach((d) => d.especialitats.forEach((e) => { esps[e] = 1; }));
  const prop = admin ? llProposta_(llegeix_(FULL.cur)) : null;
  return { ok: true, nivell: ctx.nivell('llibres'), obert: obert_(ctx), admin: admin, curs: c, cursos: Object.keys(cursos).sort().reverse(), editable: editable && obert_(ctx),
    config: { obert: o.obert, motiu: o.motiu, estat: cfg.estat, termini: cfg.termini, curs: cfg.curs, curs_gestio: cfg.curs_gestio || cfg.curs, opcio_A: cfg.opcio_A, opcio_B: cfg.opcio_B, max_llibres: LL_MAX_LLIBRES_ },
    departaments: deps, materies: materies.map((m) => admin ? Object.assign(m, { proposta: m.especialitat ? '' : prop(m) }) : m), llibres: totsLl.filter((l) => l.curs === c && ids[l.id_materia]),
    anteriors: anteriors, te_anterior: totsLl.some((l) => l.curs === ant), curs_anterior: ant, hi_ha_materies: totesMat.some((m) => m.curs === c),
    seguiment: llSeguiment_().filter((x) => x.curs === c && vis[x.departament]), observacions: llObs_(c, cfg), nivells: LL_NIVELLS_, max_obs: LL_MAX_OBS_,
    especialitats: Object.keys(esps).sort((a, b) => a.localeCompare(b, 'ca')) };
}
// Desa els llibres de les matèries d'un departament/àmbit en un curs: substitueix les files d'aquestes matèries (i en guarda
// una còpia a historial)
function llibresDesa_(ctx, req) {
  if (!idLlibres_()) return { ok: false, error: 'llibres_no_configurat' };
  const dep = String(req.departament || ''); if (!llPot_(ctx, dep)) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const cfg = llCfg_(), admin = pot_(ctx, 'llibres', 'admin'), curs = String(req.curs || ''), o = llObert_(cfg);
  if (!o.obert && !admin) return { ok: false, error: 'llibres_tancat', motiu: o.motiu };
  if (!llCursValid_(curs)) return { ok: false, error: 'curs_no_valid' };
  if (!admin && curs !== (cfg.curs_gestio || cfg.curs)) return { ok: false, error: 'curs_nomes_lectura' };
  const mapa = llMapaDeps_(), matDep = llMateries_(cfg).filter((m) => m.curs === curs && mapa[m.especialitat] === dep), perId = {};
  matDep.forEach((m) => { perId[m.id_materia] = m; });
  if (!matDep.length) return { ok: false, error: 'departament_sense_materies' };
  const netes = [], compta = {}, ordres = {};
  for (const f of (Array.isArray(req.files) ? req.files : [])) {
    const id = String(f.id_materia || ''); if (!perId[id]) return { ok: false, error: 'materia_no_valida', detall: id };
    const tipus = LL_TIPUS_.indexOf(f.tipus) >= 0 ? f.tipus : 'llibre', titol = llText_(f.titol, 200); if (!titol) continue;
    if (tipus === 'llibre' && (compta[id] = (compta[id] || 0) + 1) > LL_MAX_LLIBRES_) return { ok: false, error: 'massa_llibres', detall: id };
    const ko = id + '|' + tipus; ordres[ko] = (ordres[ko] || 0) + 1;
    const nou = llSiNo_(f.nou, tipus);
    netes.push({ departament: perId[id].departament, id_materia: id, curs: curs, tipus: tipus, ordre: ordres[ko], titol: titol, editorial: llText_(f.editorial, 120), isbn: llIsbn_(llText_(f.isbn, 30)),
      nou: nou, format: llFormat_(f.format, tipus), on_comprar: llOpcio_(nou), observacions: llText_(f.observacions, 500) });
  }
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = ssLlibres_().getSheetByName(LL_.llib), cap = llCap_(sh), col = llColsLlibres_(cap), ult = sh.getLastRow();
    const abans = ult > 1 ? sh.getRange(2, 1, ult - 1, cap.length).getValues().filter((r) => r.join('') !== '') : [];
    const esMeva = (r) => ((col.curs >= 0 && String(r[col.curs] || '').trim()) || cfg.curs) === curs && !!perId[String(r[col.id_materia] || '').trim()];
    const ara = new Date(), qui = ctx.email;
    llHistorial_(cap, abans.filter(esMeva), ara, qui);
    const noves = netes.map((n) => { const r = cap.map(() => ''); Object.keys(col).forEach((k) => { if (col[k] >= 0 && k in n) r[col[k]] = n[k]; }); if (col.data >= 0) r[col.data] = ara; if (col.desat_per >= 0) r[col.desat_per] = qui; return r; });
    const totes = abans.filter((r) => !esMeva(r)).concat(noves);
    if (col.isbn >= 0) totes.forEach((r) => { r[col.isbn] = llIsbn_(r[col.isbn]); });
    if (ult > 1) sh.getRange(2, 1, ult - 1, cap.length).clearContent();
    if (totes.length) { if (col.isbn >= 0) sh.getRange(2, col.isbn + 1, totes.length, 1).setNumberFormat('@'); sh.getRange(2, 1, totes.length, cap.length).setValues(totes); if (col.data >= 0) sh.getRange(2, col.data + 1, totes.length, 1).setNumberFormat('dd/mm/yyyy hh:mm'); }
    llSeguimentDesa_(dep, curs, { darrer_desat: ara, desat_per: qui, elements: netes.length });
    marcaVersio_('llibres', ctx.email);
  } finally { lock.releaseLock(); }
  return Object.assign(llibresDades_(ctx, { curs: curs }), { desades: netes.length });
}
function llHistorial_(capLl, files, ara, qui) {
  if (!files.length) return;
  const sh = llFull_(LL_.hist, ['data_canvi', 'canvi_per'].concat(capLl)), capH = llCap_(sh);
  ['data_canvi', 'canvi_per'].concat(capLl).forEach((c) => { if (capH.indexOf(llNorm_(c)) < 0) { sh.getRange(1, capH.length + 1).setValue(c); capH.push(llNorm_(c)); } });
  const capN = capLl.map(llNorm_), noves = files.map((r) => capH.map((c) => (c === 'data_canvi' ? ara : c === 'canvi_per' ? qui : (capN.indexOf(c) >= 0 ? r[capN.indexOf(c)] : ''))));
  const fila = Math.max(sh.getLastRow(), 1) + 1, ii = capH.indexOf('isbn');
  if (ii >= 0) sh.getRange(fila, ii + 1, noves.length, 1).setNumberFormat('@');
  sh.getRange(fila, 1, noves.length, capH.length).setValues(noves);
}
function llSeguimentDesa_(dep, curs, camps) {
  const sh = llFull_(LL_.seg, LL_CAP_SEG_), cap = llCap_(sh), iD = cap.indexOf('departament'), iC = cap.indexOf('curs'), ult = sh.getLastRow();
  const vals = ult > 1 ? sh.getRange(2, 1, ult - 1, cap.length).getValues() : [];
  const i = vals.findIndex((r) => String(r[iD]).trim() === dep && String(r[iC]).trim() === curs);
  const f = i >= 0 ? vals[i] : cap.map(() => ''); f[iD] = dep; f[iC] = curs;
  Object.keys(camps).forEach((k) => { const j = cap.indexOf(k); if (j >= 0) f[j] = camps[k]; });
  const n = i >= 0 ? i + 2 : Math.max(ult, 1) + 1;
  sh.getRange(n, 1, 1, cap.length).setValues([f]);
  ['darrer_desat', 'data_acabat'].forEach((k) => { const j = cap.indexOf(k); if (j >= 0) sh.getRange(n, j + 1).setNumberFormat('dd/mm/yyyy hh:mm'); });
}
// «He acabat» o «Reobre» d'un departament/àmbit (el cap o l'administració)
function llibresAcabat_(ctx, req) {
  const dep = String(req.departament || ''); if (!llPot_(ctx, dep)) return { ok: false, error: 'sense_permis' };
  const cfg = llCfg_(), curs = String(req.curs || '');
  if (!llCursValid_(curs)) return { ok: false, error: 'curs_no_valid' };
  if (!pot_(ctx, 'llibres', 'admin') && curs !== (cfg.curs_gestio || cfg.curs)) return { ok: false, error: 'curs_nomes_lectura' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { llSeguimentDesa_(dep, curs, req.acabat ? { acabat: 'si', data_acabat: new Date(), acabat_per: ctx.email } : { acabat: 'no', data_acabat: '', acabat_per: '' }); } finally { lock.releaseLock(); }
  return { ok: true, seguiment: llSeguiment_().filter((x) => x.curs === curs && x.departament === dep)[0] || null };
}
// Administració: observacions generals, especialitat de les matèries, configuració i preparar un curs nou
function llibresAdmin_(ctx, req) {
  if (!pot_(ctx, 'llibres', 'admin')) return { ok: false, error: 'sense_permis' };
  if (!idLlibres_()) return { ok: false, error: 'llibres_no_configurat' };
  const cfg = llCfg_(), a = String(req.operacio || req.accio || ''), curs = String(req.curs || '');   // PAS 88d: «operacio» (el client fa servir «accio» per a l'acció de l'API)
  let nEsp = 0;
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (a === 'observacions') {
      if (!llCursValid_(curs)) return { ok: false, error: 'curs_no_valid' };
      const per = {};
      for (const o of (Array.isArray(req.observacions) ? req.observacions : [])) {
        const n = llText_(o && o.nivell, 20), t = llText_(o && o.text, 500); if (!t) continue;
        if (LL_NIVELLS_.indexOf(n) < 0) return { ok: false, error: 'peticio_invalida' };
        per[n] = per[n] || []; if (per[n].length >= LL_MAX_OBS_) return { ok: false, error: 'massa_observacions' }; per[n].push(t);
      }
      const sh = llFull_(LL_.obs, ['nivell', 'ordre', 'text', 'data', 'desat_per', 'curs']), cap = llCap_(sh), c = (k) => cap.indexOf(k), ult = sh.getLastRow(), ara = new Date();
      const resta = ult > 1 ? sh.getRange(2, 1, ult - 1, cap.length).getValues().filter((r) => r.join('') !== '' && ((c('curs') >= 0 && String(r[c('curs')] || '').trim()) || cfg.curs) !== curs) : [];
      const noves = []; LL_NIVELLS_.forEach((n) => (per[n] || []).forEach((t, i) => { const r = cap.map(() => ''); r[c('nivell')] = n; r[c('ordre')] = i + 1; r[c('text')] = t; if (c('data') >= 0) r[c('data')] = ara; if (c('desat_per') >= 0) r[c('desat_per')] = ctx.email; if (c('curs') >= 0) r[c('curs')] = curs; noves.push(r); }));
      const totes = resta.concat(noves);
      if (ult > 1) sh.getRange(2, 1, ult - 1, cap.length).clearContent();
      if (totes.length) sh.getRange(2, 1, totes.length, cap.length).setValues(totes);
    } else if (a === 'especialitats') {
      // [{nivell, materia, especialitat}]: s'aplica a totes les files (de tots els cursos) amb aquest nivell i matèria
      const sh = ssLlibres_().getSheetByName(LL_.mat); let cap = llCap_(sh);
      if (cap.indexOf('especialitat') < 0) { sh.getRange(1, cap.length + 1).setValue('especialitat').setFontWeight('bold'); cap = llCap_(sh); }
      const iN = cap.indexOf('nivell'), iM = cap.indexOf('materia'), iE = cap.indexOf('especialitat'), v = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), cap.length).getValues(), nou = {};
      (Array.isArray(req.assignacions) ? req.assignacions : []).forEach((x) => { nou[llText_(x.nivell, 20) + '|' + llText_(x.materia, 200)] = llText_(x.especialitat, 60); });
      let n = 0; for (let i = 1; i < v.length; i++) { const k = String(v[i][iN]).trim() + '|' + String(v[i][iM]).trim(); if (k in nou && String(v[i][iE] || '') !== nou[k]) { v[i][iE] = nou[k]; n++; } }
      nEsp = n;
      if (n) sh.getRange(2, iE + 1, v.length - 1, 1).setValues(v.slice(1).map((r) => [r[iE]]));   // PAS 88c: només la columna especialitat (no toca fórmules ni validacions de la resta)
    } else if (a === 'config') {
      const sh = ssLlibres_().getSheetByName(LL_.conf), v = sh.getDataRange().getValues();
      const nou = { estat: req.estat === 'tancat' ? 'tancat' : 'obert', termini: /^(\d{1,2}\/\d{1,2}\/\d{4})?$/.test(String(req.termini || '')) ? String(req.termini || '') : null,
        curs: llCursValid_(req.curs_publicat) ? req.curs_publicat : null, curs_gestio: llCursValid_(req.curs_gestio) ? req.curs_gestio : null };
      if (nou.termini === null || !nou.curs || !nou.curs_gestio) return { ok: false, error: 'peticio_invalida' };
      Object.keys(nou).forEach((k) => { const i = v.findIndex((r, j) => j > 0 && String(r[0]).trim() === k); if (i > 0) sh.getRange(i + 1, 2).setNumberFormat('@').setValue(nou[k]); else sh.appendRow([k, nou[k], '']); });
    } else if (a === 'copia_curs') {
      const origen = String(req.origen || ''), desti = curs, mats = llMateries_(cfg);
      if (!llCursValid_(origen) || !llCursValid_(desti) || origen === desti) return { ok: false, error: 'curs_no_valid' };
      if (mats.some((m) => m.curs === desti)) return { ok: false, error: 'desti_amb_dades' };
      if (!mats.some((m) => m.curs === origen)) return { ok: false, error: 'origen_buit' };
      const ara = new Date(), qui = 'còpia de ' + origen + ' (' + ctx.email + ')';
      [LL_.mat, LL_.llib].forEach((nom) => {   // la pestanya «departaments» és de Programacions: no es toca
        const sh = ssLlibres_().getSheetByName(nom); if (!sh) return; let cap = llCap_(sh), iC = cap.indexOf('curs');
        if (iC < 0) { sh.getRange(1, cap.length + 1).setValue('curs'); cap = llCap_(sh); iC = cap.length - 1; }
        const ult = sh.getLastRow(); if (ult < 2) return;
        const tot = sh.getRange(2, 1, ult - 1, cap.length).getValues(), cursDe = (r) => String(r[iC] || '').trim() || cfg.curs;
        let noves = tot.filter((r) => r.join('') !== '' && cursDe(r) === origen).map((r) => { const n = r.slice(); n[iC] = desti; return n; });
        if (nom === LL_.llib) { const col = llColsLlibres_(cap); noves.forEach((r) => { const t = String(r[col.tipus] || 'llibre'); if (col.nou >= 0 && t !== 'material') r[col.nou] = 'no'; if (col.on_comprar >= 0) r[col.on_comprar] = llOpcio_(r[col.nou]); if (col.data >= 0) r[col.data] = ara; if (col.desat_per >= 0) r[col.desat_per] = qui; if (col.isbn >= 0) r[col.isbn] = llIsbn_(r[col.isbn]); });
          if (col.isbn >= 0 && noves.length) sh.getRange(ult + 1, col.isbn + 1, noves.length, 1).setNumberFormat('@'); }
        if (noves.length) sh.getRange(ult + 1, 1, noves.length, cap.length).setValues(noves);
      });
    } else return { ok: false, error: 'peticio_invalida' };
    historial_(ctx.email, 'llibres_' + a, 'llibres', curs, '');
    marcaVersio_('llibres', ctx.email);
  } finally { lock.releaseLock(); }
  // PAS 88d: les especialitats tornen només el recompte (el navegador actualitza les seves dades); tornar a llegir-ho tot
  // podia passar del temps màxim de la funció de Netlify i sortia «Hi ha hagut un error» encara que s'hagués desat
  if (a === 'especialitats') return { ok: true, assignades: nEsp };
  return llibresDades_(ctx, { curs: a === 'copia_curs' || a === 'observacions' ? curs : req.curs_vista || curs });
}
// Pàgina pública (web › /llibres.html): matèries del curs publicat amb els seus llibres i les observacions de cada nivell
function llibresPublics_() {
  if (!idLlibres_()) return { ok: false, error: 'no_publicat' };
  const cfg = llCfg_(), curs = cfg.curs, ll = llLlibres_(cfg).filter((l) => l.curs === curs);
  return { ok: true, curs: curs, opcio_A: cfg.opcio_A || '', opcio_B: cfg.opcio_B || '', observacions: llObs_(curs, cfg),
    materies: llMateries_(cfg).filter((m) => m.curs === curs).map((m) => ({ id_materia: m.id_materia, nivell: m.nivell, materia: m.materia, tipus: m.tipus,
      items: ll.filter((l) => l.id_materia === m.id_materia).map((l) => ({ tipus: l.tipus, ordre: l.ordre, titol: l.titol, editorial: l.editorial, isbn: llIsbn_(l.isbn), nou: l.nou, format: l.format, on_comprar: llOpcio_(l.nou), observacions: l.observacions })) })) };
}
// Execució manual (o des de configura): posa l'especialitat a les matèries de joanmiro_db que encara no en tenen, a partir del
// Currículum (mateix nivell i nom). Les que no es troben, les assigna l'administració des del mòdul.
function vinculaLlibres() {
  if (!idLlibres_()) { Logger.log('Cal posar l\'URL de joanmiro_db a config › db_llibres.'); return; }
  const sh = ssLlibres_().getSheetByName(LL_.mat); let cap = llCap_(sh);
  if (cap.indexOf('especialitat') < 0) { sh.getRange(1, cap.length + 1).setValue('especialitat').setFontWeight('bold'); cap = llCap_(sh); }
  const prop = llProposta_(llegeix_(FULL.cur)), iN = cap.indexOf('nivell'), iM = cap.indexOf('materia'), iE = cap.indexOf('especialitat');
  const v = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), cap.length).getValues(); let n = 0, sense = 0;
  for (let i = 1; i < v.length; i++) { if (!String(v[i][iN]).trim() || String(v[i][iE] || '').trim()) continue; const e = prop({ nivell: String(v[i][iN]).trim(), materia: String(v[i][iM]).trim() }); if (e) { v[i][iE] = e; n++; } else sense++; }
  if (n) sh.getRange(2, iE + 1, v.length - 1, 1).setValues(v.slice(1).map((r) => [r[iE]]));   // PAS 88c: només la columna especialitat
  Logger.log('Llibres: ' + n + ' matèries amb l\'especialitat posada a partir del Currículum; ' + sense + ' sense trobar (assigneu-les a Llibres de text › Administració › Especialitats).');
}

// ------------------------------------------------------------------ PAS 181 · REVISTA
// Revista MésJoanmi: un text de presentació i una llista d'enllaços als números (documents PDF, p. ex. a Google Drive). Qui té el
// nivell «edició» (o més) del mòdul en fa l'alta, la baixa, la modificació i edita el text; «consulta», només ho veu. Tot el
// que es desa es publica sol a la pàgina pública Projectes › Revista MésJoanmi (/api/gestio-publics?quin=revista, PAS 181).
// Fulls (nucli): revista (enllaços) i revista_text (el text de presentació, clau «presentacio»).
const FULL_REV_ = 'revista';
const CAP_REV_ = ['id_enllac', 'titol', 'data_publicacio', 'url', 'descripcio', 'creat', 'creat_per', 'data', 'desat_per'];
const FULL_REV_TEXT_ = 'revista_text';
const CAP_REV_TEXT_ = ['clau', 'valor', 'data', 'desat_per'];
const MAX_REV_TEXT_ = 5000;
const CAU_REV_ = 'gestio_revista_pub';
const vistaRev_ = (x) => ({ id: x.id_enllac, titol: x.titol, data_publicacio: ISO_.test(x.data_publicacio || '') ? x.data_publicacio : '', url: x.url, descripcio: x.descripcio });
// Els més nous primer (per la data del número; els que no en tenen, al final, pel codi més nou)
const ordreRev_ = (a, b) => (a.data_publicacio !== b.data_publicacio ? (b.data_publicacio > a.data_publicacio ? 1 : -1) : (b.id > a.id ? 1 : -1));
function revistaContingut_() {
  const T = filesText_(FULL_REV_TEXT_, CAP_REV_TEXT_).files.filter((x) => x.clau === 'presentacio')[0] || {};
  const ll = filesText_(FULL_REV_, CAP_REV_).files.filter((x) => x.id_enllac).map(vistaRev_).sort(ordreRev_);
  return { text: T.valor || '', text_data: T.data || '', enllacos: ll };
}
function revistaDades_(ctx) {
  if (!pot_(ctx, 'revista', 'consulta')) return { ok: false, error: 'sense_permis' };
  return Object.assign({ ok: true, nivell: ctx.nivell('revista'), obert: obert_(ctx), pot_editar: pot_(ctx, 'revista', 'edicio') && obert_(ctx) }, revistaContingut_());
}
function validaRev_(req) {
  const err = [], o = { titol: String(req.titol || '').replace(/\s+/g, ' ').trim(), data_publicacio: String(req.data_publicacio || '').trim(), url: String(req.url || '').trim(),
    descripcio: String(req.descripcio || '').replace(/\s+/g, ' ').trim() };
  if (!o.titol || o.titol.length > 150) err.push('El títol ha de tenir entre 1 i 150 caràcters.');
  if (o.data_publicacio && !ISO_.test(o.data_publicacio)) err.push('La data no és vàlida.');
  if (!/^https:\/\/[^\s<>"]+$/.test(o.url) || o.url.length > 500) err.push('Cal l\'enllaç al document (https://…, p. ex. el de Google Drive).');
  if (o.descripcio.length > 300) err.push('La descripció pot tenir com a molt 300 caràcters.');
  return [err, o];
}
function revistaAccio_(ctx, req) {
  if (!pot_(ctx, 'revista', 'edicio')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (req.action === 'revista_text_desa') {
      const t = String(req.text == null ? '' : req.text).replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      if (t.length > MAX_REV_TEXT_) return { ok: false, error: 'dades_invalides', errors: ['El text pot tenir com a molt ' + MAX_REV_TEXT_ + ' caràcters.'] };
      const F = filesText_(FULL_REV_TEXT_, CAP_REV_TEXT_), x = F.files.filter((r) => r.clau === 'presentacio')[0], o = { clau: 'presentacio', valor: t, data: ara_(), desat_per: ctx.email };
      if (x) F.sh.getRange(x._fila, 1, 1, F.cap.length).setValues([filaText_(F, o)]); else F.sh.appendRow(filaText_(F, o));
      historial_(ctx.email, 'revista_text', FULL_REV_TEXT_, 'presentacio', t.length + ' caràcters');
    } else {
      const F = filesText_(FULL_REV_, CAP_REV_), id = String(req.id || ''), x = id ? F.files.filter((r) => r.id_enllac === id)[0] : null;
      if (id && !x) return { ok: false, error: 'no_trobat' };
      if (req.action === 'revista_desa') {
        const [err, o] = validaRev_(req);
        if (err.length) return { ok: false, error: 'dades_invalides', errors: err };
        if (x) F.sh.getRange(x._fila, 1, 1, F.cap.length).setValues([filaText_(F, Object.assign({}, x, o, { data: ara_(), desat_per: ctx.email }))]);
        else {
          const nid = 'REV-' + String(F.files.reduce((m, r) => Math.max(m, Number(String(r.id_enllac || '').replace(/^REV-/, '')) || 0), 0) + 1).padStart(4, '0');
          F.sh.appendRow(filaText_(F, Object.assign({ id_enllac: nid, creat: ara_(), creat_per: ctx.email, data: ara_(), desat_per: ctx.email }, o)));
          req.id = nid;
        }
        historial_(ctx.email, id ? 'revista_edita' : 'revista_nou', FULL_REV_, req.id, o.titol);
      } else if (req.action === 'revista_esborra') {
        if (!x) return { ok: false, error: 'no_trobat' };
        F.sh.deleteRow(x._fila);
        historial_(ctx.email, 'revista_esborra', FULL_REV_, x.id_enllac, x.titol + ' · ' + x.url);
      } else return { ok: false, error: 'accio_desconeguda' };
    }
    marcaVersio_('revista', ctx.email);
  } finally { lock.releaseLock(); }
  try { CacheService.getScriptCache().remove(CAU_REV_); } catch (e) { /* res */ }
  return Object.assign(revistaDades_(ctx), { id: req.id || '' });
}
// Per al web (sense sessió): el text i els enllaços, a la memòria cau de l'script fins que es desa res (màxim 6 h)
function revistaPublics_() {
  let cache = null;
  try { cache = CacheService.getScriptCache(); const t = cache.get(CAU_REV_); if (t) return JSON.parse(t); } catch (e) { /* sense memòria cau */ }
  const C = revistaContingut_();
  const r = { ok: true, text: C.text, enllacos: C.enllacos.map((e) => ({ titol: e.titol, data_publicacio: e.data_publicacio, url: e.url, descripcio: e.descripcio })), actualitzat: ara_() };
  try { const t = JSON.stringify(r); if (cache && t.length < 95000) cache.put(CAU_REV_, t, 21600); } catch (e) { /* res */ }
  return r;
}

// ------------------------------------------------------------------ PAS 186 · DESTACATS i NOTÍCIES del web
// Dos mòduls germans: «destacats» (la portada; en català i, opcionalment, en castellà i anglès) i «noticies» (en català, amb
// imatge opcional). Qui té «edició» (o més) en fa l'alta, la baixa i la modificació; «consulta», només ho veu. Es publiquen
// sols (/api/gestio-publics?quin=destacats|noticies): només els que tenen la data d'avui o anterior (es poden programar) i,
// els destacats, fins a la data «fins a» (si n'hi ha). El text admet paràgrafs (línia en blanc), línies «- » (llista),
// **negreta** i [text](https://…). Fulls (nucli): destacats i noticies.
const WEB_ = {
  destacats: { full: 'destacats', pre: 'DES-', cap: ['id', 'data', 'fins_a', 'titol_ca', 'text_ca', 'titol_es', 'text_es', 'titol_en', 'text_en', 'creat', 'creat_per', 'desat', 'desat_per'] },
  noticies: { full: 'noticies', pre: 'NOT-', cap: ['id', 'data', 'titol', 'text', 'imatge', 'creat', 'creat_per', 'desat', 'desat_per'] },
};
const MAX_WEB_TEXT_ = 4000;
const cauWeb_ = (q) => 'gestio_web_pub_' + q;
const avuiWeb_ = () => ara_().slice(0, 10);
const netTextWeb_ = (t) => String(t == null ? '' : t).replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
function vistaWeb_(q, x) {
  const o = { id: x.id, data: ISO_.test(x.data || '') ? x.data : '' };
  if (q === 'destacats') return Object.assign(o, { fins_a: ISO_.test(x.fins_a || '') ? x.fins_a : '', titol: { ca: x.titol_ca, es: x.titol_es, en: x.titol_en }, text: { ca: x.text_ca, es: x.text_es, en: x.text_en } });
  return Object.assign(o, { titol: x.titol, text: x.text, imatge: x.imatge });
}
// Els més nous primer (per la data); amb la mateixa data, el darrer creat
const ordreWeb_ = (a, b) => (a.data !== b.data ? (b.data > a.data ? 1 : -1) : (b.id > a.id ? 1 : -1));
function webLlista_(q) { return filesText_(WEB_[q].full, WEB_[q].cap).files.filter((x) => x.id).map((x) => vistaWeb_(q, x)).sort(ordreWeb_); }
function webDades_(ctx, q) {
  if (!WEB_[q]) return { ok: false, error: 'accio_desconeguda' };
  if (!pot_(ctx, q, 'consulta')) return { ok: false, error: 'sense_permis' };
  return { ok: true, nivell: ctx.nivell(q), obert: obert_(ctx), pot_editar: pot_(ctx, q, 'edicio') && obert_(ctx), avui: avuiWeb_(), files: webLlista_(q) };
}
function validaWeb_(q, req) {
  const err = [], net = (v) => String(v || '').replace(/\s+/g, ' ').trim();
  const o = { data: String(req.data || '').trim() };
  if (!ISO_.test(o.data)) err.push('Cal la data (AAAA-MM-DD).');
  const titol = (k, obl, nom) => { const t = net(req[k]); if ((obl && !t) || t.length > 150) err.push(nom + ': el títol ha de tenir ' + (obl ? 'entre 1 i ' : 'com a molt ') + '150 caràcters.'); o[k] = t; };
  const text = (k, obl, nom) => { const t = netTextWeb_(req[k]); if ((obl && !t) || t.length > MAX_WEB_TEXT_) err.push(nom + ': el text ' + (obl ? 'és obligatori i ' : '') + 'pot tenir com a molt ' + MAX_WEB_TEXT_ + ' caràcters.'); o[k] = t; };
  if (q === 'destacats') {
    o.fins_a = String(req.fins_a || '').trim();
    if (o.fins_a && (!ISO_.test(o.fins_a) || o.fins_a < o.data)) err.push('La data «fins a» ha de ser posterior a la data del destacat.');
    titol('titol_ca', true, 'Català'); text('text_ca', true, 'Català');
    ['es', 'en'].forEach((l) => { const nom = l === 'es' ? 'Castellà' : 'Anglès'; titol('titol_' + l, false, nom); text('text_' + l, false, nom);
      if (!!o['titol_' + l] !== !!o['text_' + l]) err.push(nom + ': cal el títol i el text (o cap dels dos).'); });
  } else {
    titol('titol', true, 'Notícia'); text('text', true, 'Notícia');
    o.imatge = String(req.imatge || '').trim();
    if (o.imatge && (!/^https:\/\/[^\s<>"]+$/.test(o.imatge) || o.imatge.length > 500)) err.push('L’enllaç de la imatge ha de començar per https://.');
  }
  return [err, o];
}
const webQ_ = (a) => String(a || '').split('_')[0].replace(/web$/, '');   // «destacatsweb_desa» → «destacats»
function webAccio_(ctx, req) {
  const q = webQ_(req.action), acc = String(req.action || '').split('_')[1], W = WEB_[q];
  if (!W) return { ok: false, error: 'accio_desconeguda' };
  if (!pot_(ctx, q, 'edicio')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const F = filesText_(W.full, W.cap), id = String(req.id || ''), x = id ? F.files.filter((r) => r.id === id)[0] : null;
    if (id && !x) return { ok: false, error: 'no_trobat' };
    if (acc === 'desa') {
      const [err, o] = validaWeb_(q, req);
      if (err.length) return { ok: false, error: 'dades_invalides', errors: err };
      if (x) F.sh.getRange(x._fila, 1, 1, F.cap.length).setValues([filaText_(F, Object.assign({}, x, o, { desat: ara_(), desat_per: ctx.email }))]);
      else {
        // el número no es reaprofita encara que s'esborri el darrer (comptador a les propietats de l'script)
        const PS = PropertiesService.getScriptProperties(), k = 'seq_web_' + q, nn = Math.max(Number(PS.getProperty(k)) || 0, F.files.reduce((m, r) => Math.max(m, Number(String(r.id || '').slice(W.pre.length)) || 0), 0)) + 1;
        PS.setProperty(k, String(nn)); req.id = W.pre + String(nn).padStart(4, '0');
        F.sh.appendRow(filaText_(F, Object.assign({ id: req.id, creat: ara_(), creat_per: ctx.email, desat: ara_(), desat_per: ctx.email }, o)));
      }
      historial_(ctx.email, q + (x ? '_edita' : '_nou'), W.full, req.id, o.titol_ca || o.titol);
    } else if (acc === 'esborra') {
      if (!x) return { ok: false, error: 'no_trobat' };
      F.sh.deleteRow(x._fila);
      historial_(ctx.email, q + '_esborra', W.full, x.id, x.titol_ca || x.titol);
    } else return { ok: false, error: 'accio_desconeguda' };
    marcaVersio_(q, ctx.email);
  } finally { lock.releaseLock(); }
  try { CacheService.getScriptCache().remove(cauWeb_(q)); } catch (e) { /* res */ }
  return Object.assign(webDades_(ctx, q), { id: req.id || '' });
}
// Per al web (sense sessió): els publicats avui (data ≤ avui i, els destacats, «fins a» ≥ avui). Memòria cau d'1 hora com a molt
// (i es buida en desar), perquè els programats surtin el seu dia
function webPublics_(q) {
  let cache = null;
  try { cache = CacheService.getScriptCache(); const t = cache.get(cauWeb_(q)); if (t) { const r = JSON.parse(t); if (r.avui === avuiWeb_()) return r; } } catch (e) { /* sense memòria cau */ }
  const avui = avuiWeb_(), L = webLlista_(q).filter((x) => x.data && x.data <= avui && (!x.fins_a || x.fins_a >= avui)).map((x) => { const o = Object.assign({}, x); delete o.id; delete o.fins_a; return o; });
  const r = { ok: true, avui: avui, files: L };
  try { const t = JSON.stringify(r); if (cache && t.length < 95000) cache.put(cauWeb_(q), t, 3600); } catch (e) { /* res */ }
  return r;
}
// La primera vegada (configura, PAS 186): els dos destacats i la notícia del PAS 186. Una sola vegada (propietat de l'script):
// si després s'esborren, no tornen.
function webInicial_() {
  const P = PropertiesService.getScriptProperties(); if (P.getProperty('web_inicial_186')) return;
  const avui = avuiWeb_(), ara = ara_(), qui = 'configura (PAS 186)';
  const D = filesText_(WEB_.destacats.full, WEB_.destacats.cap), N = filesText_(WEB_.noticies.full, WEB_.noticies.cap);
  if (!D.files.length) [
    { id: 'DES-0001', data: avui, titol_ca: 'Benvinguts i benvingudes al nou web', text_ca: 'Estrenem el nou web de l’Institut Joan Miró! Hi trobareu les notícies del centre, el calendari escolar, els tràmits de secretaria, els projectes i tota la informació de les nostres etapes educatives.\n\nEsperem que us sigui útil. Si hi trobeu cap error o teniu cap suggeriment, feu-nos-ho saber.',
      titol_es: 'Bienvenidos y bienvenidas a la nueva web', text_es: '¡Estrenamos la nueva web del Instituto Joan Miró! Encontraréis las noticias del centro, el calendario escolar, los trámites de secretaría, los proyectos y toda la información de nuestras etapas educativas.\n\nEsperamos que os sea útil. Si encontráis algún error o tenéis alguna sugerencia, hacédnoslo saber.',
      titol_en: 'Welcome to our new website', text_en: 'Institut Joan Miró has a brand-new website! Here you will find school news, the school calendar, administrative procedures, our projects and all the information about our educational stages.\n\nWe hope you find it useful. If you spot any error or have any suggestion, please let us know.' },
    { id: 'DES-0002', data: avui, fins_a: '2027-01-20', titol_ca: 'Reunió de famílies', text_ca: 'Dimecres 20 de gener, a les 17h, tindrà lloc la reunió de famílies de 2n batxillerat.',
      titol_es: 'Reunión de familias', text_es: 'El miércoles 20 de enero, a las 17h, tendrá lugar la reunión de familias de 2.º de bachillerato.',
      titol_en: 'Families meeting', text_en: 'On Wednesday, January 20, at 5 pm, the families’ meeting for 2nd year of Batxillerat will take place.' },
  ].forEach((o) => D.sh.appendRow(filaText_(D, Object.assign({ creat: ara, creat_per: qui, desat: ara, desat_per: qui }, o))));
  if (!N.files.length) N.sh.appendRow(filaText_(N, { id: 'NOT-0001', data: avui, titol: 'Inici de classes (després de Nadal)', text: 'Les classes després de Nadal comencen el divendres 8 de gener.', creat: ara, creat_per: qui, desat: ara, desat_per: qui }));
  P.setProperty('web_inicial_186', ara); P.setProperty('seq_web_destacats', '2'); P.setProperty('seq_web_noticies', '1');
  ['destacats', 'noticies'].forEach((q) => { try { CacheService.getScriptCache().remove(cauWeb_(q)); } catch (e) { /* res */ } });
}

// ------------------------------------------------------------------ PAS 193 · FOTOS del web (Viu el Miró › Fotos)
// Àlbums (data, títol en català i, si voleu, castellà i anglès, portada, estat) i les seves fotos. Les fotos es desen a una
// carpeta de Drive (config › carpeta_fotos; en blanc, «GESTIO · Fotos»), en dues mides que fa el navegador abans de pujar-les:
// «gran» (1800 px de costat llarg, per al carrusel) i «mini» (480×480, per a la graella i la portada). La carpeta NO es
// comparteix: el web les demana a la funció de Netlify /api/gestio-foto, que les llegeix d'aquí (foto_publica) només si
// l'àlbum està publicat. Abans (fins al PAS 192) eren a Sanity: «Importa de Sanity» les porta una sola vegada.
const FOTOS_ = {
  alb: { full: 'fotos_albums', pre: 'ALB-', cap: ['id', 'data', 'titol_ca', 'titol_es', 'titol_en', 'slug', 'portada', 'estat', 'origen', 'creat', 'creat_per', 'desat', 'desat_per'] },
  fot: { full: 'fotos', pre: 'FOT-', cap: ['id', 'id_album', 'gran', 'mini', 'ordre', 'origen', 'creat', 'creat_per'] },
};
const MAX_FOTOS_ALBUM_ = 300;
const CAU_FOTOS_ = 'gestio_web_pub_fotos';
function carpetaFotos_(cfg) {
  const id = (String((cfg || llegeixConfig_()).carpeta_fotos || '').match(/[-\w]{25,}/) || [''])[0];
  if (id) return DriveApp.getFolderById(id);
  const it = DriveApp.getFoldersByName('GESTIO · Fotos'); return it.hasNext() ? it.next() : DriveApp.createFolder('GESTIO · Fotos');
}
const oblidaFotos_ = () => { try { CacheService.getScriptCache().remove(CAU_FOTOS_); } catch (e) { /* res */ } };
function seqFotos_(F, W) {   // el número no es reaprofita encara que s'esborri el darrer
  const PS = PropertiesService.getScriptProperties(), k = 'seq_' + W.full, n = Math.max(Number(PS.getProperty(k)) || 0, F.files.reduce((m, r) => Math.max(m, Number(String(r.id || '').slice(W.pre.length)) || 0), 0)) + 1;
  PS.setProperty(k, String(n)); return W.pre + String(n).padStart(W === FOTOS_.fot ? 5 : 4, '0');
}
function fotosTot_() {
  const A = filesText_(FOTOS_.alb.full, FOTOS_.alb.cap), F = filesText_(FOTOS_.fot.full, FOTOS_.fot.cap), per = {};
  F.files.filter((x) => x.id).forEach((x) => { (per[x.id_album] = per[x.id_album] || []).push(x); });
  Object.keys(per).forEach((k) => per[k].sort((a, b) => (Number(a.ordre) || 0) - (Number(b.ordre) || 0) || (a.id > b.id ? 1 : -1)));
  return { A: A, F: F, per: per };
}
function vistaAlbum_(x, fotos) {
  const L = fotos || [], p = L.filter((f) => f.id === x.portada)[0] || L[0];
  return { id: x.id, data: ISO_.test(x.data || '') ? x.data : '', titol: { ca: x.titol_ca, es: x.titol_es, en: x.titol_en }, slug: x.slug, estat: x.estat === 'publicat' ? 'publicat' : 'esborrany',
    portada: p ? p.id : '', n: L.length, origen: x.origen || '' };
}
const ordreAlbums_ = (a, b) => (a.data !== b.data ? (b.data > a.data ? 1 : -1) : (b.id > a.id ? 1 : -1));
function fotosDades_(ctx) {
  if (!pot_(ctx, 'fotos', 'consulta')) return { ok: false, error: 'sense_permis' };
  const T = fotosTot_();
  return { ok: true, nivell: ctx.nivell('fotos'), obert: obert_(ctx), pot_editar: pot_(ctx, 'fotos', 'edicio') && obert_(ctx), avui: avuiWeb_(), max_fotos: MAX_FOTOS_ALBUM_,
    albums: T.A.files.filter((x) => x.id).map((x) => vistaAlbum_(x, T.per[x.id])).sort(ordreAlbums_) };
}
// Les miniatures d'un àlbum (base64) per a l'editor de GESTIO
function fotosAlbum_(ctx, req) {
  if (!pot_(ctx, 'fotos', 'consulta')) return { ok: false, error: 'sense_permis' };
  const T = fotosTot_(), x = T.A.files.filter((a) => a.id === String(req.id || ''))[0]; if (!x) return { ok: false, error: 'no_trobat' };
  const fotos = (T.per[x.id] || []).map((f) => { let b64 = ''; try { b64 = Utilities.base64Encode(DriveApp.getFileById(f.mini).getBlob().getBytes()); } catch (e) { b64 = ''; } return { id: f.id, ordre: Number(f.ordre) || 0, mini: b64 }; });
  return { ok: true, album: vistaAlbum_(x, T.per[x.id]), fotos: fotos };
}
function validaAlbum_(req, T, id) {
  const err = [], net = (v) => String(v || '').replace(/\s+/g, ' ').trim(), o = { data: String(req.data || '').trim() };
  if (!ISO_.test(o.data)) err.push('Cal la data (AAAA-MM-DD).');
  ['ca', 'es', 'en'].forEach((l) => { const t = net(req['titol_' + l]); if ((l === 'ca' && !t) || t.length > 120) err.push((l === 'ca' ? 'Cal el títol (català), ' : 'El títol (' + (l === 'es' ? 'castellà' : 'anglès') + ') pot tenir ') + 'com a molt 120 caràcters.'); o['titol_' + l] = t; });
  o.estat = req.estat === 'publicat' ? 'publicat' : 'esborrany';
  const base = slugDep_(req.slug || o.titol_ca).slice(0, 60).replace(/-+$/, '') || 'album'; let s = base, k = 2;
  while (T.A.files.some((a) => a.id && a.id !== id && a.slug === s)) s = base + '-' + (k++);
  o.slug = s;
  return [err, o];
}
function esborraFitxersFoto_(f) { [f.gran, f.mini].forEach((id) => { if (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { /* ja no hi és */ } } }); }
function fotosAccio_(ctx, req) {
  if (!pot_(ctx, 'fotos', 'edicio')) return { ok: false, error: 'sense_permis' };
  if (!obert_(ctx)) return { ok: false, error: 'tancat' };
  const acc = String(req.action || '').replace(/^fotos_/, '');
  if (acc === 'importa') return fotosImporta_(ctx, req);
  let carpeta = null;
  if (acc === 'puja') { try { carpeta = carpetaFotos_(ctx.cfg); } catch (e) { return { ok: false, error: 'carpeta_sense_acces' }; } }
  const lock = LockService.getScriptLock(); lock.waitLock(20000); let res = {};
  try {
    const T = fotosTot_(), idA = String(req.album || req.id || ''), x = T.A.files.filter((a) => a.id === idA)[0];
    if (acc !== 'album_desa' || idA) { if (!x) return { ok: false, error: 'no_trobat' }; }
    const L = x ? (T.per[x.id] || []) : [];
    if (acc === 'album_desa') {
      const [err, o] = validaAlbum_(req, T, x ? x.id : '');
      if (err.length) return { ok: false, error: 'dades_invalides', errors: err };
      if (o.estat === 'publicat' && !L.length) { if (!x) o.estat = 'esborrany'; else return { ok: false, error: 'dades_invalides', errors: ['Per publicar l’àlbum, primer cal pujar-hi fotos.'] }; }   // un àlbum nou sempre és esborrany
      if (x) T.A.sh.getRange(x._fila, 1, 1, T.A.cap.length).setValues([filaText_(T.A, Object.assign({}, x, o, { desat: ara_(), desat_per: ctx.email }))]);
      else { req.id = seqFotos_(T.A, FOTOS_.alb); T.A.sh.appendRow(filaText_(T.A, Object.assign({ id: req.id, creat: ara_(), creat_per: ctx.email, desat: ara_(), desat_per: ctx.email }, o))); }
      historial_(ctx.email, x ? 'fotos_album_edita' : 'fotos_album_nou', FOTOS_.alb.full, req.id || x.id, o.titol_ca);
      res.id = req.id || x.id;
    } else if (acc === 'album_esborra') {
      L.slice().sort((a, b) => b._fila - a._fila).forEach((f) => { esborraFitxersFoto_(f); T.F.sh.deleteRow(f._fila); });
      T.A.sh.deleteRow(x._fila); historial_(ctx.email, 'fotos_album_esborra', FOTOS_.alb.full, x.id, x.titol_ca + ' (' + L.length + ' fotos)');
    } else if (acc === 'puja') {
      const gran = String(req.gran || ''), mini = String(req.mini || '');
      if (!/^[A-Za-z0-9+/=]+$/.test(gran) || gran.length > 3500000 || !/^[A-Za-z0-9+/=]+$/.test(mini) || mini.length > 200000) return { ok: false, error: 'imatge_invalida' };
      if (L.length >= MAX_FOTOS_ALBUM_) return { ok: false, error: 'dades_invalides', errors: ['Un àlbum pot tenir com a molt ' + MAX_FOTOS_ALBUM_ + ' fotos.'] };
      const id = seqFotos_(T.F, FOTOS_.fot), nom = (x.slug || 'album') + '-' + id.toLowerCase();
      const fg = carpeta.createFile(Utilities.newBlob(Utilities.base64Decode(gran), 'image/jpeg', nom + '.jpg')), fm = carpeta.createFile(Utilities.newBlob(Utilities.base64Decode(mini), 'image/jpeg', nom + '-mini.jpg'));
      const ordre = L.reduce((m, f) => Math.max(m, Number(f.ordre) || 0), 0) + 1;
      T.F.sh.appendRow(filaText_(T.F, { id: id, id_album: x.id, gran: fg.getId(), mini: fm.getId(), ordre: ordre, origen: String(req.origen || '').slice(0, 300), creat: ara_(), creat_per: ctx.email }));
      res = { foto: { id: id, ordre: ordre } };
    } else if (acc === 'foto_esborra') {
      const f = L.filter((y) => y.id === String(req.foto || ''))[0]; if (!f) return { ok: false, error: 'no_trobat' };
      if (L.length === 1 && x.estat === 'publicat') return { ok: false, error: 'dades_invalides', errors: ['És l’única foto d’un àlbum publicat: primer passeu l’àlbum a esborrany (o esborreu l’àlbum).'] };
      esborraFitxersFoto_(f); T.F.sh.deleteRow(f._fila); historial_(ctx.email, 'fotos_foto_esborra', FOTOS_.fot.full, f.id, x.titol_ca);
    } else if (acc === 'ordre') {
      const ids = Array.isArray(req.ordre) ? req.ordre.map(String) : [], ci = T.F.cap.indexOf('ordre') + 1;
      if (ids.length !== L.length || L.some((f) => ids.indexOf(f.id) < 0)) return { ok: false, error: 'dades_invalides', errors: ['L’ordre no correspon a les fotos de l’àlbum (torneu a carregar).'] };
      L.forEach((f) => T.F.sh.getRange(f._fila, ci).setValue(ids.indexOf(f.id) + 1));
    } else if (acc === 'portada') {
      if (!L.some((f) => f.id === String(req.foto || ''))) return { ok: false, error: 'no_trobat' };
      T.A.sh.getRange(x._fila, T.A.cap.indexOf('portada') + 1).setValue(String(req.foto));
    } else return { ok: false, error: 'accio_desconeguda' };
    marcaVersio_('fotos', ctx.email);
  } finally { lock.releaseLock(); }
  oblidaFotos_();
  return Object.assign(fotosDades_(ctx), res);
}
// Per al web (sense sessió): els àlbums publicats (data ≤ avui) amb els identificadors de les fotos, en ordre
function fotosPublics_() {
  let cache = null; const avui = avuiWeb_();
  try { cache = CacheService.getScriptCache(); const t = cache.get(CAU_FOTOS_); if (t) { const r = JSON.parse(t); if (r.avui === avui) return r; } } catch (e) { /* sense memòria cau */ }
  const T = fotosTot_();
  const albums = T.A.files.filter((x) => x.id && x.estat === 'publicat' && ISO_.test(x.data || '') && x.data <= avui && (T.per[x.id] || []).length).map((x) => {
    const v = vistaAlbum_(x, T.per[x.id]); return { slug: v.slug, data: v.data, titol: v.titol, portada: v.portada, fotos: T.per[x.id].map((f) => f.id) }; }).sort((a, b) => (a.data !== b.data ? (b.data > a.data ? 1 : -1) : 0));
  const r = { ok: true, avui: avui, albums: albums };
  try { const t = JSON.stringify(r); if (cache && t.length < 95000) cache.put(CAU_FOTOS_, t, 3600); } catch (e) { /* res */ }
  return r;
}
// Una foto per a /api/gestio-foto (només amb el secret): només les dels àlbums publicats. m: «g» (gran) o «m» (mini)
function fotoPublica_(req) {
  const id = String(req.f || ''); if (!/^FOT-\d{5,}$/.test(id)) return { ok: false, error: 'peticio_invalida' };
  const P = fotosPublics_(); if (!P.albums.some((a) => a.fotos.indexOf(id) >= 0)) return { ok: false, error: 'no_trobat' };
  const f = filesText_(FOTOS_.fot.full, FOTOS_.fot.cap).files.filter((x) => x.id === id)[0]; if (!f) return { ok: false, error: 'no_trobat' };
  try { return { ok: true, tipus: 'image/jpeg', b64: Utilities.base64Encode(DriveApp.getFileById(req.m === 'g' ? f.gran : f.mini).getBlob().getBytes()) }; }
  catch (e) { return { ok: false, error: 'no_trobat' }; }
}
// «Importa de Sanity» (una sola vegada): els «Repositoris de fotos» del projecte de Sanity, públic (només lectura). pas «llista»:
// els àlbums que hi ha i si ja s'han importat; pas «album»: n'importa un (publicat, amb la data i el títol), en lots de 8 fotos
function fotosImporta_(ctx, req) {
  const pid = String(req.projecte || '').trim(), ds = String(req.dataset || 'production').trim();
  if (!/^[a-z0-9]{4,20}$/.test(pid) || !/^[a-z0-9_-]{1,40}$/.test(ds)) return { ok: false, error: 'dades_invalides', errors: ['El projecte i el conjunt de dades de Sanity no són vàlids.'] };
  const q = '*[_type == "repositoriFotos"] | order(date desc){title, "slug": slug.current, date, "portada": coverImage.asset->url, "fotos": gallery[].asset->url}';
  let L = [];
  try {
    const r = UrlFetchApp.fetch('https://' + pid + '.apicdn.sanity.io/v2024-01-01/data/query/' + ds + '?query=' + encodeURIComponent(q), { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return { ok: false, error: 'dades_invalides', errors: ['Sanity ha respost ' + r.getResponseCode() + '.'] };
    L = (JSON.parse(r.getContentText()).result || []).filter((a) => a && a.slug);
  } catch (e) { return { ok: false, error: 'dades_invalides', errors: ['No es pot llegir Sanity: ' + e.message] }; }
  const cdn = (u) => /^https:\/\/cdn\.sanity\.io\/images\/[\w/.-]+$/.test(String(u || ''));
  const T0 = fotosTot_(), fet = (s) => T0.A.files.some((a) => a.origen === 'sanity:' + s);
  if (req.pas !== 'album') return { ok: true, albums: L.map((a) => ({ slug: a.slug, titol: a.title || a.slug, data: a.date || '', n: (a.fotos || []).filter(cdn).length, importat: fet(a.slug) })) };
  const a = L.filter((y) => y.slug === String(req.slug || ''))[0]; if (!a) return { ok: false, error: 'no_trobat' };
  if (fet(a.slug)) return { ok: true, ja: true };
  const urls = (a.fotos || []).filter(cdn); if (cdn(a.portada) && urls.indexOf(a.portada) < 0) urls.unshift(a.portada);
  if (!urls.length) return { ok: false, error: 'dades_invalides', errors: ['L’àlbum «' + (a.title || a.slug) + '» no té fotos.'] };
  let carpeta; try { carpeta = carpetaFotos_(ctx.cfg); } catch (e) { return { ok: false, error: 'carpeta_sense_acces' }; }
  const fitxers = [];
  for (let i = 0; i < urls.length && i < MAX_FOTOS_ALBUM_; i += 8) {
    const lot = urls.slice(i, i + 8), peticions = [];
    lot.forEach((u) => { peticions.push({ url: u + '?w=1800&h=1800&fit=max&fm=jpg&q=85', muteHttpExceptions: true }); peticions.push({ url: u + '?w=480&h=480&fit=crop&fm=jpg&q=80', muteHttpExceptions: true }); });
    const R = UrlFetchApp.fetchAll(peticions);
    lot.forEach((u, j) => { const g = R[2 * j], m = R[2 * j + 1]; if (g.getResponseCode() === 200 && m.getResponseCode() === 200) fitxers.push({ u: u, g: g.getBlob(), m: m.getBlob() }); });
  }
  if (!fitxers.length) return { ok: false, error: 'dades_invalides', errors: ['No s’ha pogut baixar cap foto de l’àlbum «' + (a.title || a.slug) + '».'] };
  const lock = LockService.getScriptLock(); lock.waitLock(20000); let idA = '';
  try {
    const T = fotosTot_(); if (T.A.files.some((y) => y.origen === 'sanity:' + a.slug)) return { ok: true, ja: true };
    const [err, o] = validaAlbum_({ data: ISO_.test(a.date || '') ? a.date : avuiWeb_(), titol_ca: (a.title || a.slug).slice(0, 120), slug: a.slug, estat: 'publicat' }, T, '');
    if (err.length) return { ok: false, error: 'dades_invalides', errors: err };
    idA = seqFotos_(T.A, FOTOS_.alb); let portada = '';
    fitxers.forEach((x, k) => { const id = seqFotos_(T.F, FOTOS_.fot), nom = o.slug + '-' + id.toLowerCase();
      const fg = carpeta.createFile(x.g.setName(nom + '.jpg')), fm = carpeta.createFile(x.m.setName(nom + '-mini.jpg'));
      T.F.sh.appendRow(filaText_(T.F, { id: id, id_album: idA, gran: fg.getId(), mini: fm.getId(), ordre: k + 1, origen: x.u, creat: ara_(), creat_per: ctx.email }));
      T.F.files.push({ id: id }); if (x.u === a.portada) portada = id; });
    T.A.sh.appendRow(filaText_(T.A, Object.assign({ id: idA, portada: portada, origen: 'sanity:' + a.slug, creat: ara_(), creat_per: ctx.email, desat: ara_(), desat_per: ctx.email }, o)));
    historial_(ctx.email, 'fotos_importa', FOTOS_.alb.full, idA, o.titol_ca + ' (' + fitxers.length + ' fotos, de Sanity)');
    marcaVersio_('fotos', ctx.email);
  } finally { lock.releaseLock(); }
  oblidaFotos_();
  return Object.assign(fotosDades_(ctx), { id: idA, importades: fitxers.length, de: urls.length });
}

// POST /api/gestio/api  { accio, ... }  (cal sessió)
// Reenvia la petició a ijm_nucli_db amb el correu de la sessió. Qui pot fer què ho decideix l'Apps Script
// (equips → permisos per mòdul), de manera que aquí no hi ha cap regla de permisos duplicada.
import { sessio, json, cridaGestio } from '../lib/gestio.mjs';

const ACCIONS = ['inici', 'dades', 'desa', 'esborra', 'camps_desa', 'permisos', 'permisos_desa', 'equips', 'equips_desa', 'membres_desa', 'permisos_matriu_desa', 'tanca_curs', 'versio', 'nou_professor', 'alta_professor', 'entrada_alumnes', 'entrada_nova', 'historial_fila', 'retards_desa', 'sancio_desa', 'sancio_esborra', 'equip_esborra', 'amonestacio_form', 'amonestacio_nova', 'amonestacio_pdf', 'amonestacions_config', 'consell_pdf', 'consell_config', 'curriculum_genera', 'curriculum_subgrups_migra', 'curriculum_subgrups_dades', 'curriculum_subgrups_desa', 'curriculum_divideix', 'curriculum_suport', 'curriculum_balanc_desa', 'curriculum_classes_desa', 'curriculum_separa', 'desiderata_dades', 'desiderata_desa', 'desiderata_analisi', 'desiderata_config', 'curriculum_comprova_desiderata', 'departaments', 'departaments_desa', 'curriculum_aplica_desiderata', 'horaris_dades', 'horaris_marc_desa', 'horaris_exporta', 'horaris_aules_desa', 'horaris_regles_desa', 'horaris_subgrups_desa', 'horaris_sessions_desa', 'horaris_professorat_desa', 'horaris_guardies_desa', 'professorat_carrega_curriculum', 'curriculum_professorat', 'hores_lectives_desa', 'calendari_dades', 'calendari_desa', 'calendari_dates_desa', 'calendari_publica', 'calendari_importa', 'ocupacio_dades', 'ocupacio_desa', 'ocupacio_organigrama', 'ocupacio_carrecs_desa', 'horaris_reunions_desa', 'horari_editor_dades', 'horari_editor_importa', 'horari_editor_desa', 'matricula_dades', 'matricula_importa', 'matricula_desa', 'matricula_esborra', 'matricula_convoca', 'matricula_formulari', 'matricula_formulari_desa', 'nou_alumne', 'alta_alumne', 'departaments_web_dades', 'departaments_web_desa', 'departaments_web_imatge', 'departaments_publica', 'departaments_estat', 'departaments_admin', 'entrada_estat', 'registre_estat', 'registre_estats', 'correus_llista', 'correus_accio', 'entrades_amonestacio', 'sancions_signatura', 'sancions_dades', 'dev_estat', 'c2_dades', 'c2_importa', 'c2_materies_desa', 'c2_agrupaments_desa', 'c2_fase', 'c2_carrecs_desa', 'c2_ec1_desa', 'c2_codo_desa', 'c2_ec3_desa', 'c2_ec4_desa', 'c2_grups_desa', 'h2_desa', 'c2_oferides_desa', 'c2_balanc_desa', 'd2_desa', 'd2_dades', 'moduls_ocults', 'alumnat_importa_4t', 'd2_fase', 'd2_admin', 'd2_repartiment', 'd2_forca', 'd2_aplica', 'd2_compacta', 'c2_pcc4_desa', 'notificacions_dades', 'destacats_desa', 'llibres_dades', 'llibres_desa', 'llibres_acabat', 'llibres_admin', 'carrecs_dades', 'carrecs_desa', 'horari_declaracio_dades', 'horari_consulta_dades', 'amonestacions_informes', 'treball_recerca_dades', 'treball_recerca_accio', 'rebuts', 'com_a_llista',
  'h2_dades', 'cursos_dades', 'cursos_prepara', 'cursos_treu',   // PAS 169: faltaven (PAS 160 i PAS 165)
  'avisos_dades', 'avisos_desa', 'avisos_esborra', 'avisos_vist', 'butlletins_dades', 'butlletins_desa', 'butlletins_publica', 'butlletins_esborra', 'butlletins_avis',   // PAS 169: Avisos i Butlletins   // PAS 106: «Entra com a» (el permís el comprova l'Apps Script)
  'revista_dades', 'revista_text_desa', 'revista_desa', 'revista_esborra',   // PAS 181: Revista
  'destacatsweb_dades', 'destacatsweb_desa', 'destacatsweb_esborra', 'noticiesweb_dades', 'noticiesweb_desa', 'noticiesweb_esborra',   // PAS 186: web
  // PAS 193: mòdul Fotos
  'fotos_dades', 'fotos_album', 'fotos_album_desa', 'fotos_album_esborra', 'fotos_puja', 'fotos_foto_esborra', 'fotos_ordre', 'fotos_portada', 'fotos_importa'];

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'metode_no_permes' }, 405);
  const s = sessio(req);
  if (!s) return json({ ok: false, error: 'sessio_no_valida' }, 401);
  let cos;
  try { cos = await req.json(); } catch { return json({ ok: false, error: 'peticio_invalida' }, 400); }
  const accio = String(cos.accio || '');
  if (!ACCIONS.includes(accio)) return json({ ok: false, error: 'accio_desconeguda' }, 400);
  const { accio: _a, email: _e, secret: _s, action: _x, ...dades } = cos;
  try {
    const r = await cridaGestio(accio, { ...dades, email: s.email });
    const status = r.ok ? 200 : (r.error === 'sense_acces' || r.error === 'sense_permis' ? 403 : r.error === 'conflicte' ? 409 : 400);
    return json(r, status);
  } catch (err) {
    console.error('[gestio-api]', accio, err.codi || '', err.message);
    return json({ ok: false, error: err.codi || 'error_servidor', detall: err.detall || (err.codi ? '' : err.message) }, 500);
  }
};

export const config = { path: '/api/gestio/api' };

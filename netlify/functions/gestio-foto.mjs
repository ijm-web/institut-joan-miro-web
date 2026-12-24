// PAS 193 · GET /api/gestio-foto?f=FOT-00001&m=m|g  →  una foto d'un àlbum publicat de GESTIO › Fotos (JPEG). «m»: la
// miniatura (480×480, graella i portada); «g»: la gran (carrusel). Les fotos són a una carpeta de Drive no compartida:
// l'Apps Script (foto_publica) només les dona si l'àlbum està publicat. Es guarden 1 dia al CDN de Netlify i 1 hora al
// navegador: si s'esborra una foto o un àlbum, pot trigar fins a un dia a desaparèixer del tot.
import { cridaGestio, json } from '../lib/gestio.mjs';

export default async (req) => {
  const u = new URL(req.url), f = u.searchParams.get('f') || '', m = u.searchParams.get('m') === 'g' ? 'g' : 'm';
  if (!/^FOT-\d{5,}$/.test(f)) return json({ ok: false, error: 'peticio_invalida' }, 400);
  try {
    const r = await cridaGestio('foto_publica', { f, m });
    if (!r.ok || !r.b64) return json({ ok: false, error: r.error || 'no_trobat' }, r.error === 'peticio_invalida' ? 400 : 404, { 'Cache-Control': 'public, max-age=60' });
    return new Response(Buffer.from(r.b64, 'base64'), { status: 200, headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600', 'Netlify-CDN-Cache-Control': 'public, s-maxage=86400', 'X-Content-Type-Options': 'nosniff' } });
  } catch (err) {
    console.error('[gestio-foto]', err.codi || '', err.message);
    return json({ ok: false, error: err.codi || 'error_servidor' }, 500);
  }
};

export const config = { path: '/api/gestio-foto' };

// PAS 128 · Abans de construir el web es descarrega l'organigrama publicat des de GESTIO › Càrrecs i Ocupació (botó
// «Publica l'organigrama») a .cache/organigrama-publicat.json. src/_data/organigramaWeb.js el combina amb
// src/_data/organigrama.json: les seccions publicades substitueixen les del fitxer, i els textos en castellà i anglès que
// no s'hagin escrit a GESTIO s'agafen del fitxer (o, si no hi són, el català). Sense connexió, sense les variables
// GESTIO_SCRIPT_URL / GESTIO_SCRIPT_SECRET o sense cap publicació, el web surt com fins ara (organigrama.json).
const fs = require("fs");
const path = require("path");

const FITXER = path.join(__dirname, "..", ".cache", "organigrama-publicat.json");

const persona = (p) => p && p.carrec && typeof p.carrec.ca === "string" && typeof p.nom === "string";
function valid(c) {
  if (!c || !c.publicat) return false;
  if (c.direccio && !(Array.isArray(c.direccio.equip) && c.direccio.equip.every(persona))) return false;
  if (!Array.isArray(c.coordinacions) || !c.coordinacions.every((g) => g && g.titol && Array.isArray(g.persones) && g.persones.every(persona))) return false;
  return Array.isArray(c.tutories) && c.tutories.every((n) => n && n.nivell && typeof n.nivell.ca === "string" && Array.isArray(n.grups));
}

async function descarrega() {
  const url = process.env.GESTIO_SCRIPT_URL, secret = process.env.GESTIO_SCRIPT_SECRET;
  if (!url || !secret) return;
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000);
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ secret, action: "publics", quin: "organigrama" }), redirect: "follow", signal: ctl.signal });
    const text = await r.text();
    clearTimeout(t);
    const c = JSON.parse(text);
    if (!c.ok || !valid(c)) { console.log("[organigrama] GESTIO: " + (c.error || "dades no vàlides") + " · es fa servir organigrama.json"); return; }
    fs.mkdirSync(path.dirname(FITXER), { recursive: true });
    fs.writeFileSync(FITXER, JSON.stringify(c));
    console.log("[organigrama] Organigrama publicat el " + c.publicat.data);
  } catch (e) {
    console.log("[organigrama] No s'ha pogut descarregar de GESTIO (" + e.message + ") · es fa servir organigrama.json");
  }
}

function llegeix() {
  try { const c = JSON.parse(fs.readFileSync(FITXER, "utf8")); return valid(c) ? c : null; } catch (e) { return null; }
}

module.exports = { descarrega, llegeix, valid, FITXER };

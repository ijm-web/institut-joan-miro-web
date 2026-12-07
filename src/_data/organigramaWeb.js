// PAS 128 · Dades de les pàgines de l'Organigrama: organigrama.json (fet a mà) amb les seccions publicades des de GESTIO ›
// Càrrecs i Ocupació a sobre (vegeu lib/organigrama-publicat.js). Els textos {ca, es, en} buits es completen amb els del
// fitxer que tinguin el mateix text en català i, si no n'hi ha, amb el català.
const base = require("./organigrama.json");
const publicat = require("../../lib/organigrama-publicat.js").llegeix();

// Traduccions conegudes: tot objecte {ca, es, en} del fitxer, per text en català
const tr = {};
(function recull(x) {
  if (!x || typeof x !== "object") return;
  if (typeof x.ca === "string" && (x.es || x.en)) tr[x.ca.trim().toLowerCase()] = x;
  Object.values(x).forEach(recull);
})(base);
const t = (o) => {
  if (!o || typeof o.ca !== "string") return o;
  const k = tr[o.ca.trim().toLowerCase()] || {};
  return { ca: o.ca, es: o.es || k.es || o.ca, en: o.en || k.en || o.ca };
};
const persona = (p) => ({ carrec: t(p.carrec), nom: p.nom });

const o = JSON.parse(JSON.stringify(base));
if (publicat) {
  const d = publicat.direccio;
  if (d) o.direccio = { directora: d.directora ? persona(d.directora) : null, equip: d.equip.map(persona), adjunt: d.adjunt ? persona(d.adjunt) : null };
  if (publicat.coordinacions.length) o.coordinacions = publicat.coordinacions.map((g) => ({ titol: t(g.titol), persones: g.persones.map(persona) }));
  if (publicat.tutories.length) o.tutories = publicat.tutories.map((n) => ({ nivell: t(n.nivell), coordinacio: n.coordinacio || "", grups: n.grups.map((g) => ({ grup: g.grup || "", tutor: g.tutor || "" })) }));
  o.publicat = publicat.publicat;
}
module.exports = o;

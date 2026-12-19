// PAS 169b · Versió de cada construcció del web (Eleventy). Va a l'adreça del gestio.js i del gestio.css (?v=…) perquè, després
// de cada desplegament, el navegador baixi la versió nova i no faci servir una còpia antiga de la memòria cau (amb una còpia
// antiga, un mòdul nou com Avisos responia «modul_desconegut»).
module.exports = { v: Date.now().toString(36) };

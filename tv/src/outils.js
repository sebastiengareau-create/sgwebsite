// Petits outils communs. Les télés de 2018 roulent sur de vieux navigateurs
// (Chromium 53 à 56) : pas de padStart, Object.entries, flat ni replaceAll.

export const MIN = 60;
export const HEURE = 3600;
export const JOUR = 86400;

const ENTITES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ENTITES[c]);
export const z2 = (n) => (n < 10 ? "0" : "") + n;
export const maintenant = () => Math.floor(Date.now() / 1000);
export const borner = (v, min, max) => Math.max(min, Math.min(max, v));
export const nombre = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };

// « 20 h 30 », « 20 h »
export function heure(ts) {
  const d = new Date(ts * 1000);
  return d.getHours() + " h" + (d.getMinutes() ? " " + z2(d.getMinutes()) : "");
}

const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const debutJour = (ts) => { const d = new Date(ts * 1000); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };

export function dateLongue(ts) {
  const d = new Date(ts * 1000);
  const j = d.getDate();
  return (j === 1 ? "1er" : j) + " " + MOIS[d.getMonth()] + " " + d.getFullYear();
}
// « Aujourd’hui », « Hier », « Demain », « Mardi 5 janvier »
export function jourRelatif(ts, ref = maintenant()) {
  const ecart = Math.round((debutJour(ts) - debutJour(ref)) / 86400000);
  if (ecart === 0) return "Aujourd’hui";
  if (ecart === -1) return "Hier";
  if (ecart === 1) return "Demain";
  const d = new Date(ts * 1000);
  const nom = JOURS[d.getDay()];
  return nom[0].toUpperCase() + nom.slice(1) + " " + (d.getDate() === 1 ? "1er" : d.getDate()) + " " + MOIS[d.getMonth()];
}
const COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juill.", "août", "sept.", "oct.", "nov.", "déc."];
// « 5 janv. 2027 »
export function dateCourte(ts) {
  const d = new Date(ts * 1000);
  return (d.getDate() === 1 ? "1er" : d.getDate()) + " " + COURTS[d.getMonth()] + " " + d.getFullYear();
}
// « 1 h 42 », « 42 min »
export function duree(s) {
  const m = Math.max(0, Math.round(s / 60));
  return m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + z2(m % 60) : "");
}
// « 1:02:03 », « 2:03 »
export function chrono(s) {
  s = Math.max(0, Math.floor(s || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return (h ? h + ":" + z2(m) : m) + ":" + z2(s % 60);
}

// « Full HD » d'après l'image reçue ; un film en 1920 × 800 est aussi en Full HD
export const qualite = (l, h) => (l >= 3000 || h >= 2000 ? "4K" : l >= 1800 || h >= 1000 ? "Full HD" : l >= 1200 || h >= 700 ? "HD" : "SD");

// Recherche : accents, majuscules et ponctuation confondus
export const cle = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export function chercher(liste, texte, max = 30) {
  const mots = cle(texte).split(" ").filter(Boolean);
  if (!mots.length) return [];
  const debut = [], reste = [];
  for (let i = 0; i < liste.length && debut.length < max; i++) {
    const c = cle(liste[i].nom);
    if (!mots.every((m) => c.indexOf(m) >= 0)) continue;
    if (c.indexOf(mots[0]) === 0) debut.push(liste[i]);
    else if (reste.length < max) reste.push(liste[i]);
  }
  return debut.concat(reste).slice(0, max);
}

// Première ligne à montrer d'une longue liste : la ligne choisie reste visible
// avec une ligne de contexte, et la liste ne bouge que quand il le faut.
export function fenetre(choisi, visibles, total, debut = 0) {
  const marge = visibles > 2 ? 1 : 0;
  if (choisi < debut + marge) debut = choisi - marge;
  if (choisi > debut + visibles - 1 - marge) debut = choisi - visibles + 1 + marge;
  return borner(debut, 0, Math.max(0, total - visibles));
}

// Met un conteneur à jour sans recréer ce qui n'a pas changé (les logos ne
// clignotent pas). lignes : [{ cle, html, classe, style, data }]
export function accorder(conteneur, lignes) {
  const avant = conteneur._lignes || {};
  const apres = {};
  let suivant = conteneur.firstChild;
  lignes.forEach((l) => {
    let e = avant[l.cle];
    if (!e) { e = { noeud: document.createElement("div") }; }
    if (e.html !== l.html) { e.noeud.innerHTML = l.html; e.html = l.html; }
    if (e.classe !== l.classe) { e.noeud.className = l.classe || ""; e.classe = l.classe; }
    if (e.style !== l.style) { e.noeud.style.cssText = l.style || ""; e.style = l.style; }
    if (e.data !== l.data) { e.noeud.setAttribute("data-a", l.data); e.data = l.data; }
    if (e.noeud === suivant) suivant = suivant.nextSibling;
    else conteneur.insertBefore(e.noeud, suivant);
    apres[l.cle] = e;
  });
  while (suivant) { const n = suivant.nextSibling; conteneur.removeChild(suivant); suivant = n; }
  conteneur._lignes = apres;
}

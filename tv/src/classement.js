// Ordre des chaînes, des films et des séries dans une catégorie : celui du
// fournisseur, par numéro, nom ou date, ou le sien (déplacés à la main).
export const TRIS = { fournisseur: "Ordre du fournisseur", numero: "Par numéro", nom: "Par nom, de A à Z", perso: "Mon ordre" };
export const TRIS_VIDEOS = {
  film: { fournisseur: TRIS.fournisseur, nom: TRIS.nom, sortie: "Date de sortie, plus récents d’abord", ajout: "Date d’ajout, plus récents d’abord", perso: TRIS.perso },
  serie: { fournisseur: TRIS.fournisseur, nom: TRIS.nom, sortie: "Date de sortie, plus récentes d’abord", ajout: "Dernier épisode ajouté", perso: TRIS.perso },
};

const parRang = (l) => { const r = {}; l.forEach((id, i) => { r[id] = i; }); return r; };
// Accents, majuscules et ponctuation confondus, « 2 » avant « 10 » ; les autres
// alphabets restent. Une clé par titre : bien plus vite que comparer des
// dizaines de milliers de titres un à un sur un Fire Stick.
const cleTri = (nom) => String(nom).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/[\u0000-\u002f\u003a-\u0060\u007b-\u00bf\u2000-\u206f]+/g, " ").trim().replace(/\d+/g, (n) => ("0000000" + n).slice(-Math.max(8, n.length)));

// Rend une nouvelle liste. À égalité, l'ordre reçu reste : le tri des vieilles
// télés ne le garantit pas.
export function classer(liste, tri, ordre) {
  let cle;
  if (tri === "numero") cle = (c) => c.num;
  else if (tri === "nom") cle = (c) => cleTri(c.nom);
  // Le plus récent d'abord ; sans date, à la fin
  else if (tri === "sortie" || tri === "ajout") cle = (c) => -(c[tri] || 0);
  // Ce que le fournisseur a ajouté depuis va à la fin
  else if (tri === "perso" && ordre) { const r = parRang(ordre); cle = (c) => (r[c.id] == null ? ordre.length : r[c.id]); }
  else return liste;
  return liste.map((c, i) => ({ c, i, k: cle(c) })).sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : a.i - b.i)).map((x) => x.c);
}
export function deplacer(liste, de, a) {
  const l = liste.slice(), x = l.splice(de, 1)[0];
  l.splice(a, 0, x);
  return l;
}
// Après un déplacement : ce qui est montré dans son nouvel ordre, ce qui est
// masqué restant à sa place parmi eux. Tout en identifiants.
export function reporter(complet, montrees) {
  const connues = parRang(complet), suite = montrees.filter((id) => connues[id] != null), vues = parRang(suite);
  let n = 0;
  return complet.map((id) => (vues[id] == null ? id : suite[n++]));
}
// Ce qu'on tient en le déplaçant : il suit les flèches, OK le dépose, Retour
// annule. min : premières places prises (Favoris…) ; colonnes : pour des affiches.
export function creerPorteur(liste, i, { min = 0, page, colonnes = 1 }) {
  const P = { liste, i };
  P.aller = (a) => { a = Math.max(min, Math.min(P.liste.length - 1, a)); P.liste = deplacer(P.liste, P.i, a); P.i = a; };
  P.touche = (t) => {
    if (t === "haut" || t === "bas") { const a = P.i + (t === "haut" ? -colonnes : colonnes); if (colonnes === 1 || (a >= min && a < P.liste.length)) P.aller(a); }
    else if (t === "chaine+" || t === "arriere") P.aller(P.i - page);
    else if (t === "chaine-" || t === "avance") P.aller(P.i + page);
    else if (t === "gauche") P.aller(colonnes > 1 ? P.i - 1 : min);
    else if (t === "droite" && colonnes > 1) P.aller(P.i + 1);
    return t === "ok" ? "depose" : t === "retour" ? "annule" : "porte";
  };
  return P;
}

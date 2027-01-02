// Ordre des chaînes dans une catégorie : celui du fournisseur, par numéro, par
// nom, ou le sien (chaînes déplacées à la main, gardées par catégorie).
export const TRIS = { fournisseur: "Ordre du fournisseur", numero: "Par numéro", nom: "Par nom, de A à Z", perso: "Mon ordre" };

const noms = typeof Intl === "undefined" ? null : new Intl.Collator("fr", { numeric: true, sensitivity: "base", ignorePunctuation: true });
const comparer = noms ? noms.compare : (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const parRang = (l) => { const r = {}; l.forEach((id, i) => { r[id] = i; }); return r; };

// Rend une nouvelle liste. À égalité, l'ordre reçu reste : le tri des vieilles
// télés ne le garantit pas.
export function classer(liste, tri, ordre) {
  if (tri !== "numero" && tri !== "nom" && !(tri === "perso" && ordre)) return liste;
  const r = tri === "perso" ? parRang(ordre) : null;
  // Une chaîne ajoutée par le fournisseur depuis va à la fin
  const rang = (c) => (r[c.id] == null ? ordre.length : r[c.id]);
  return liste.map((c, i) => ({ c, i })).sort((a, b) =>
    (r ? rang(a.c) - rang(b.c) : tri === "numero" ? a.c.num - b.c.num : comparer(a.c.nom, b.c.nom)) || a.i - b.i).map((x) => x.c);
}
export function deplacer(liste, de, a) {
  const l = liste.slice(), x = l.splice(de, 1)[0];
  l.splice(a, 0, x);
  return l;
}
// Après un déplacement : les chaînes montrées dans leur nouvel ordre, les
// masquées restant à leur place parmi elles. Tout en identifiants.
export function reporter(complet, montrees) {
  const connues = parRang(complet), suite = montrees.filter((id) => connues[id] != null), vues = parRang(suite);
  let n = 0;
  return complet.map((id) => (vues[id] == null ? id : suite[n++]));
}

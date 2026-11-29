// Visuel de l'accueil de l'inventaire, sans base de données : les rayons du
// magasin de pièces (un rayon par catégorie, des boîtes selon le nombre de
// pièces, celles sous leur minimum à l'étiquette rouge — en-tête,
// app/secretaire/inventaire/MagasinPieces.js), la couleur de chaque
// catégorie et la phrase de l'en-tête.

import { argent } from "./format";

// Couleurs des catégories, dans l'ordre de la liste des catégories ; au-delà,
// gris ardoise (le nom de la catégorie est toujours écrit à côté). Le rouge
// reste réservé aux pièces sous leur minimum.
export const COULEURS_CATEGORIES = ["#3b74c9", "#2f9e57", "#d08a12", "#8b5cf6", "#0e9aa7", "#a16207"];
export const COULEUR_AUTRE = "#64748b";
export const COULEUR_BAS = "#e5484d";

export function couleurCategorie(code, categories) {
  const i = categories.findIndex((c) => c.code === code);
  return i >= 0 && i < COULEURS_CATEGORIES.length ? COULEURS_CATEGORIES[i] : COULEUR_AUTRE;
}

// Une pièce est « basse » à son minimum ou moins (même règle que la liste)
export const estBasse = (p) => p.qte <= p.qteMin;

// Rayons du magasin : les catégories qui ont des pièces actives, la plus
// garnie d'abord. boites : nombre de boîtes du rayon, proportionnel à la
// catégorie la plus garnie (`boites` pour elle, au moins une) ; rouges :
// la part de ces boîtes sous le minimum (au moins une s'il y en a).
// pieces : actives, sans les kits ; categories : [{ code, nom }]
export function rayonsInventaire(pieces, categories, { boites = 12 } = {}) {
  const parCode = new Map();
  for (const p of pieces) {
    const r = parCode.get(p.categorie) || { code: p.categorie, nb: 0, bas: 0, valeur: 0 };
    r.nb += 1;
    if (estBasse(p)) r.bas += 1;
    r.valeur += p.qte * (p.coutant || 0);
    parCode.set(p.categorie, r);
  }
  const rayons = [...parCode.values()].sort((a, b) => b.nb - a.nb || a.code.localeCompare(b.code));
  const max = Math.max(1, ...rayons.map((r) => r.nb));
  return rayons.map((r) => {
    const nbBoites = Math.max(1, Math.round((r.nb / max) * boites));
    const rouges = r.bas ? Math.min(nbBoites, Math.max(1, Math.round((r.bas / r.nb) * nbBoites))) : 0;
    return {
      ...r,
      nom: categories.find((c) => c.code === r.code)?.nom || r.code,
      couleur: couleurCategorie(r.code, categories),
      boites: nbBoites,
      rouges,
    };
  });
}

// Phrase de l'en-tête : le stock et ce qui est sous le minimum
// bas : pièces sous leur minimum ; basEnCommande : celles-là déjà commandées
export function phraseInventaire({ nbPieces, valeur, bas, basEnCommande }) {
  if (!nbPieces) return "Aucune pièce en stock pour l'instant : ajoute la première ou scanne une boîte.";
  const stock = `${nbPieces} pièce${nbPieces > 1 ? "s" : ""} en stock pour ${argent(valeur)}`;
  if (!bas) return `${stock} · rien sous le minimum.`;
  const commande = basEnCommande ? `, dont ${basEnCommande} déjà en commande` : "";
  return `${stock} · ${bas} sous ${bas > 1 ? "leur" : "son"} minimum${commande}.`;
}

// Visuel de la fiche d'un fournisseur, sans base de données : ses achats par
// année (historique des factures) et la phrase de l'en-tête
// (app/gerant/fournisseurs/[id]/LivraisonFournisseur.js).

import { argent } from "./format";
import { graine } from "./immobilierVisuel";

// Couleur d'un fournisseur, tirée de son identifiant : la même sur son
// enseigne dans l'accueil, sur sa fiche et dans la liste
const COULEURS = ["#2f6fbf", "#2f9e57", "#c2410c", "#8b5cf6", "#0e9aa7", "#b45309", "#be185d"];
export function couleurFournisseur(id) {
  const alea = graine(`fournisseur-${id}`);
  return COULEURS[Math.floor(alea() * COULEURS.length)];
}

// Fournisseurs de l'accueil, les plus actifs d'abord : en retard, puis à
// payer, puis commandes en route, puis achats de l'année. Les désactivés
// n'y sont pas.
export function parcFournisseurs(fournisseurs) {
  return fournisseurs
    .filter((f) => f.actif)
    .sort((a, b) => (b.enRetard > 0.005) - (a.enRetard > 0.005) || b.aPayer - a.aPayer || (b.enRoute || 0) - (a.enRoute || 0) || (b.achatsAnnee || 0) - (a.achatsAnnee || 0) || a.nom.localeCompare(b.nom, "fr"));
}

// Phrase de l'accueil : les fournisseurs, ce qu'on leur doit et les commandes
export function phraseFournisseurs({ nbActifs, aPayer = 0, nbAPayer = 0, enRetard = 0, enRoute = 0 }) {
  if (!nbActifs) return "Aucun fournisseur actif : ajoute le premier.";
  let phrase = `${nbActifs} fournisseur${nbActifs > 1 ? "s" : ""} actif${nbActifs > 1 ? "s" : ""}`;
  phrase += nbAPayer > 0 ? ` · ${argent(aPayer)} à payer à ${nbAPayer}${enRetard > 0.005 ? `, dont ${argent(enRetard)} en retard` : ""}` : " · rien à payer";
  if (enRoute > 0) phrase += ` · ${enRoute} commande${enRoute > 1 ? "s" : ""} en route`;
  return `${phrase}.`;
}

const ANNEE = new Intl.DateTimeFormat("fr-CA", { year: "numeric", timeZone: "America/Toronto" });
export const anneeFacture = (d) => ANNEE.format(new Date(d));

// Achats par année, la plus récente d'abord : [{ annee, nb, total }]
// depenses : [{ dateFacture, montant }] — toutes ses factures
export function achatsParAnnee(depenses) {
  const parAnnee = new Map();
  for (const d of depenses) {
    const a = anneeFacture(d.dateFacture);
    const v = parAnnee.get(a) || { annee: a, nb: 0, total: 0 };
    v.nb += 1;
    v.total += d.montant || 0;
    parAnnee.set(a, v);
  }
  return [...parAnnee.values()].sort((x, y) => y.annee.localeCompare(x.annee));
}

const factures = (n) => `${n} facture${n > 1 ? "s" : ""}`;

// Phrase de l'en-tête : ce qu'on lui doit, ce qui est en retard, et les
// commandes en route
export function phraseFournisseur({ soldeDu = 0, nbImpayees = 0, enRetard = 0, nbEnRetard = 0, achatsAnnee = 0, enRoute = 0 }) {
  let phrase;
  if (nbEnRetard > 0) phrase = `${argent(soldeDu)} à payer, dont ${argent(enRetard)} en retard (${factures(nbEnRetard)}).`;
  else if (nbImpayees > 0) phrase = `${argent(soldeDu)} à payer (${factures(nbImpayees)}), rien en retard.`;
  else phrase = `Compte à jour · ${argent(achatsAnnee)} d'achats depuis le 1er janvier.`;
  if (enRoute > 0) phrase += ` ${enRoute} commande${enRoute > 1 ? "s" : ""} en route.`;
  return phrase;
}

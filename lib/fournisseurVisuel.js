// Visuel de la fiche d'un fournisseur, sans base de données : ses achats par
// année (historique des factures) et la phrase de l'en-tête
// (app/gerant/fournisseurs/[id]/LivraisonFournisseur.js).

import { argent } from "./format";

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

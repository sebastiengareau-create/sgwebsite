// Copropriété reliée à la comptabilité — option du forfait, activée seulement
// par le développeur ou le super-administrateur (Administrateur → Modules,
// sous Copropriété : Parametre « module_copropriete_comptabilite »),
// inactive par défaut : sans elle, la Copropriété reste autonome, comme
// avant. Le client règle ensuite la date de départ et le compte de banque
// (Copropriété → Comptabilité). Active (et le module Comptabilité aussi), à
// partir de la date de départ, pour les livres du syndicat :
//
//   1. Cotisations aux charges communes (ChargeCopro « COTISATION ») : débit
//      « Cotisations à recevoir », crédit réparti entre le fonds
//      d'exploitation, le fonds de prévoyance et le fonds d'autoassurance
//      dans la proportion du budget de l'exercice de son bâtiment (BudgetCopro). Cotisations
//      spéciales, frais d'usage des stationnements et rangements, et autres
//      charges à leur propre compte de revenus. Un crédit fait l'inverse.
//   2. Paiements des copropriétaires (PaiementCopro) : débit du compte de
//      trésorerie choisi (conciliation bancaire), crédit « Cotisations à
//      recevoir ».
//   3. Bons de travail terminés avec un coût réel, ou dont la facture du
//      fournisseur est inscrite (n°, date, montant — « Facture du
//      fournisseur » de la fiche du bon) : facture aux comptes à payer
//      (Depense, origine COPRO_TRAVAIL), datée de la facture, au poste choisi
//      sur le bon, sinon au poste des travaux du fonds de prévoyance si le
//      bon est coché « payé par le fonds de prévoyance », sinon selon la
//      catégorie (posteTravail, lib/coproprieteCalculs.js).
//   4. Dépenses du syndicat (DepenseCopro : assurances, électricité,
//      déneigement, entretien ménager, gestion… — Charges → Dépenses) :
//      facture aux comptes à payer (Depense, origine COPRO_DEPENSE) à leur
//      poste « Copropriété — … », « déjà payée » à la saisie au besoin ;
//      modifiées seulement dans la Copropriété.
//
// Taxes : un syndicat de copropriété résidentiel ne récupère pas la TPS ni la
// TVQ ; elles restent dans le coût de la facture, notées à part
// (« non récupérables »). Un syndicat inscrit règle la part récupérable
// (Copropriété → Comptabilité ; lib/taxesTravaux.js).
//
// Moteur commun avec l'Immobilier : lib/lienCompta.js (synchronisation,
// périodes verrouillées, écritures conciliées, factures payées détachées).
// Réglages du client : Parametre « copro_comptabilite » (JSON). Aucun
// réglage de profil.

import { prisma } from "./prisma";
import { creerLienCompta, arrondi, court, partRecuperable } from "./lienCompta";
import { partagerTaxes } from "./taxesTravaux";
import { TYPES_CHARGE, POSTES_COPRO, libelle, budgetDuGroupe, seulGroupe, posteTravail, filtreCoutsTravaux, dateCoutTravail } from "./coproprieteCalculs";

export { statutsFactures } from "./lienCompta";

export const ORIGINE_TRAVAIL = "COPRO_TRAVAIL";
export const ORIGINE_DEPENSE = "COPRO_DEPENSE";
const SOURCE_CHARGE = "COPRO_CHARGE";
const SOURCE_PAIEMENT = "COPRO_PAIEMENT";

const COMPTES = {
  aRecevoir: { numero: "1160", nom: "Cotisations à recevoir", type: "ACTIF" },
  exploitation: { numero: "4700", nom: "Cotisations — fonds d'exploitation", type: "REVENU" },
  prevoyance: { numero: "4710", nom: "Cotisations — fonds de prévoyance", type: "REVENU" },
  autoAssurance: { numero: "4720", nom: "Cotisations — fonds d'autoassurance", type: "REVENU" },
  speciales: { numero: "4730", nom: "Cotisations spéciales", type: "REVENU" },
  usage: { numero: "4740", nom: "Frais d'usage (stationnements, rangements)", type: "REVENU" },
  autres: { numero: "4750", nom: "Autres revenus du syndicat", type: "REVENU" },
};

// Postes des comptes à payer du syndicat (POSTES_COPRO, lib/coproprieteCalculs.js)
const POSTES = POSTES_COPRO.map((p) => ({ code: p.code, numero: p.numero, nom: `Copropriété — ${p.label.charAt(0).toLowerCase()}${p.label.slice(1)}` }));

const COMPTE_SELON_TYPE = { SPECIALE: "speciales", ESPACE: "usage", AUTRE: "autres" };

// Parts d'une cotisation (montant m, positif ou négatif) selon le budget :
// { exploitation, prevoyance, autoAssurance } — le reste à l'exploitation,
// pour que la somme fasse toujours m
export function partsCotisation(m, budget) {
  const total = (budget?.chargesCourantes || 0) + (budget?.fondsPrevoyance || 0) + (budget?.fondsAutoAssurance || 0);
  if (!(total > 0)) return { exploitation: arrondi(m), prevoyance: 0, autoAssurance: 0 };
  const prevoyance = arrondi((m * (budget.fondsPrevoyance || 0)) / total);
  const autoAssurance = arrondi((m * (budget.fondsAutoAssurance || 0)) / total);
  return { exploitation: arrondi(m - prevoyance - autoAssurance), prevoyance, autoAssurance };
}

const UNITE = { select: { numero: true, batimentId: true, batiment: { select: { nom: true } } } };
const lieuDe = (u) => (u ? `unité ${u.numero}${u.batiment ? `, ${u.batiment.nom}` : ""}` : "");
const moisDe = (date) => new Date(date).toISOString().slice(0, 7);

async function preparer({ depuis, comptes, postes, encaissement, payer, taxes, fournisseurNomme }) {
  // 1. Cotisations et autres charges
  const [charges, budgets, groupes] = await Promise.all([
    prisma.chargeCopro.findMany({ where: { date: { gte: depuis } }, include: { unite: UNITE }, orderBy: { date: "asc" } }),
    prisma.budgetCopro.findMany(),
    prisma.uniteCopro.findMany({ select: { batimentId: true }, distinct: ["batimentId"] }),
  ]);
  // Budget du bâtiment de l'unité (100 % des quotes-parts par bâtiment)
  const seul = seulGroupe(groupes);
  const voulusCharges = charges.filter((c) => arrondi(c.montant) !== 0).map((c) => {
    const m = arrondi(c.montant);
    const description = court(`${c.description || libelle(TYPES_CHARGE, c.type)} — ${lieuDe(c.unite)}`);
    const credits = c.type === "COTISATION"
      ? Object.entries(partsCotisation(m, budgetDuGroupe(budgets, c.periode || moisDe(c.date), c.unite?.batimentId, seul))).filter(([, v]) => v !== 0).map(([fonds, v]) => [comptes[fonds], v])
      : [[comptes[COMPTE_SELON_TYPE[c.type] || "autres"], m]];
    // Montant positif : débit à recevoir, crédit aux revenus ; négatif : l'inverse
    const lignes = [
      m > 0 ? { compteNumero: comptes.aRecevoir, debit: m, description } : { compteNumero: comptes.aRecevoir, credit: -m, description },
      ...credits.map(([compte, v]) => (v > 0 ? { compteNumero: compte, credit: v, description } : { compteNumero: compte, debit: -v, description })),
    ];
    return { id: c.id, date: c.date, description, lignes };
  });

  // 2. Paiements des copropriétaires
  const paiements = await prisma.paiementCopro.findMany({ where: { date: { gte: depuis } }, include: { unite: UNITE }, orderBy: { date: "asc" } });
  const voulusPaiements = paiements.filter((p) => arrondi(p.montant) > 0).map((p) => {
    const m = arrondi(p.montant);
    const description = court(`Paiement des charges communes${p.reference ? ` (réf. ${p.reference})` : ""} — ${lieuDe(p.unite)}`);
    return { id: p.id, date: p.date, description, lignes: [{ compteNumero: encaissement.compteNumero, debit: m, description }, { compteNumero: comptes.aRecevoir, credit: m, description }] };
  });

  // 3. Bons de travail terminés avec un coût réel → comptes à payer
  const travaux = await prisma.travailCopro.findMany({
    // Terminé avec son coût réel, ou facture du fournisseur déjà inscrite
    // (n° et montant) même avant la fin ; jamais un bon annulé
    where: filtreCoutsTravaux({ gte: depuis }),
    include: { batiment: { select: { nom: true } }, unite: { select: { numero: true } } },
  });
  const voulusTravaux = [];
  for (const t of travaux) {
    let fournisseurId = t.fournisseurId;
    if (!fournisseurId) {
      fournisseurId = await fournisseurNomme(null);
      await prisma.travailCopro.update({ where: { id: t.id }, data: { fournisseurId } });
    }
    const tx = t.tps == null && t.tvq == null ? null : partagerTaxes({ tps: t.tps, tvq: t.tvq }, partRecuperable(taxes));
    const ou = t.unite ? `unité ${t.unite.numero}` : t.batiment?.nom || t.emplacement || "parties communes";
    voulusTravaux.push({
      id: t.id, date: dateCoutTravail(t), montant: arrondi(t.coutReel), fournisseurId,
      ...(tx ? { tps: tx.tps, tvq: tx.tvq, tpsNR: tx.tpsNonRecuperable, tvqNR: tx.tvqNonRecuperable } : {}),
      description: court(`${t.numero} ${t.titre} — ${ou}${t.numeroFacture ? ` (facture ${t.numeroFacture})` : ""}`),
      posteId: postes[posteTravail(t)] || postes.REPARATIONS,
      payer: payer[t.id] ? { ...encaissement, mode: payer[t.id].mode } : null,
    });
  }

  // 4. Dépenses du syndicat (Charges → Dépenses) → comptes à payer
  const depenses = await prisma.depenseCopro.findMany({ where: { date: { gte: depuis } }, include: { batiment: { select: { nom: true } } } });
  const voulusDepenses = [];
  for (const d of depenses.filter((x) => arrondi(x.montant) > 0)) {
    let fournisseurId = d.fournisseurId;
    if (!fournisseurId) {
      fournisseurId = await fournisseurNomme(d.payeA);
      await prisma.depenseCopro.update({ where: { id: d.id }, data: { fournisseurId } });
    }
    const tx = d.tps == null && d.tvq == null ? null : partagerTaxes({ tps: d.tps, tvq: d.tvq }, partRecuperable(taxes));
    const quoi = d.description || libelle(POSTES_COPRO, d.poste);
    voulusDepenses.push({
      id: d.id, date: d.date, montant: arrondi(d.montant), fournisseurId,
      ...(tx ? { tps: tx.tps, tvq: tx.tvq, tpsNR: tx.tpsNonRecuperable, tvqNR: tx.tvqNonRecuperable } : {}),
      description: court(`${quoi}${d.batiment ? ` — ${d.batiment.nom}` : ""}${d.reference ? ` (réf. ${d.reference})` : ""}`),
      posteId: postes[d.poste] || postes.AUTRES,
      payer: payer[d.id] ? { ...encaissement, mode: payer[d.id].mode } : null,
    });
  }

  return { [SOURCE_CHARGE]: voulusCharges, [SOURCE_PAIEMENT]: voulusPaiements, [ORIGINE_TRAVAIL]: voulusTravaux, [ORIGINE_DEPENSE]: voulusDepenses };
}

const lien = creerLienCompta({
  nom: "Copropriété",
  retireDe: "retirée de la Copropriété",
  cleModule: "module_copropriete",
  cleOption: "module_copropriete_comptabilite",
  cle: "copro_comptabilite",
  cleDernier: "copro_comptabilite_dernier",
  comptes: COMPTES,
  postes: POSTES,
  prefixePoste: "COPRO_",
  fournisseurDivers: "Divers — copropriété",
  groupes: [
    { genre: "ecritures", source: SOURCE_CHARGE, libelle: "cotisations", libelleEtat: "Écritures de cotisations et de frais" },
    { genre: "ecritures", source: SOURCE_PAIEMENT, libelle: "paiements", libelleEtat: "Écritures de paiements" },
    { genre: "factures", origine: ORIGINE_TRAVAIL, libelle: "travaux" },
    { genre: "factures", origine: ORIGINE_DEPENSE, libelle: "dépenses" },
  ],
  preparer,
});

export const lireLienComptaCopro = lien.lire;
export const lienComptaCoproActif = lien.actif;
export const enregistrerLienComptaCopro = lien.enregistrer;
export const dernierResultatComptaCopro = lien.dernier;
export const periodeCoproBloquee = lien.periodeBloquee;
export const synchroniserComptaCopro = lien.synchroniser;
export const etatLienComptaCopro = lien.etat;

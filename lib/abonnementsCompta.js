// Abonnements reliés à la comptabilité — option du forfait, activée seulement
// par le développeur ou le super-administrateur (Administrateur → Modules,
// sous Abonnements : Parametre « module_abonnements_comptabilite »). Le
// client règle ensuite la date de départ et le compte de banque par défaut
// (Abonnements → Comptabilité). Active (et le module Comptabilité aussi), à
// partir de la date de départ :
//
//   1. Factures d'abonnement émises (FactureAbonnement, pas les annulées) :
//      débit « Comptes clients », crédit « Revenus d'abonnements » — et
//      « TPS à payer » / « TVQ à payer » si l'entreprise perçoit les taxes
//      (le rapport TPS-TVQ les reprend).
//   2. Paiements reçus (PaiementAbonnement) : débit du compte de trésorerie
//      du paiement (sinon celui choisi dans les réglages), crédit « Comptes
//      clients » — prêts pour la conciliation bancaire.
//   3. Dépenses engagées pour des clients (DepenseAbonnement) : facture du
//      fournisseur aux comptes à payer (Depense, origine ABO_DEPENSE), au
//      poste « Abonnements — … » de sa catégorie, payée là comme les autres
//      — ou tout de suite, « déjà payée » à la saisie. TPS et TVQ
//      récupérables seulement si l'entreprise est inscrite aux taxes (saisies
//      sur la dépense) ; sinon elles restent dans le montant. La fiche du
//      fournisseur et le grand livre la reprennent ; la répartition entre
//      les clients reste dans le module (rentabilité par client).
//
// Le module reste la source (moteur commun lib/lienCompta.js) : une facture
// annulée ou un paiement retiré disparaît des livres, une correction suit ;
// rien n'est touché dans une période verrouillée ou fermée, ni une écriture
// conciliée — l'écart est signalé. Réglages du client : Parametre
// « abo_comptabilite » (JSON).

import { prisma } from "./prisma";
import { creerLienCompta, arrondi, court } from "./lienCompta";
import { CATEGORIES_DEPENSE_ABO, libelle, coutDepense } from "./abonnementsCalculs";

const SOURCE_FACTURE = "ABO_FACTURE";
const SOURCE_PAIEMENT = "ABO_PAIEMENT";
export const ORIGINE_DEPENSE = "ABO_DEPENSE";

// Les comptes clients et les taxes à payer du plan comptable de base (repris
// tels quels, même numéro et même nom) ; le compte de revenus est propre au module
const COMPTES = {
  aRecevoir: { numero: "1100", nom: "Comptes clients", type: "ACTIF" },
  revenus: { numero: "4700", nom: "Revenus d'abonnements", type: "REVENU" },
  tps: { numero: "2000", nom: "TPS à payer", type: "PASSIF" },
  tvq: { numero: "2010", nom: "TVQ à payer", type: "PASSIF" },
};

// Postes des comptes à payer : un par catégorie de dépense du module
const POSTES = [
  { code: "HEBERGEMENT", numero: "5400", nom: "Abonnements — hébergement et serveurs" },
  { code: "SERVICES", numero: "5410", nom: "Abonnements — services en ligne" },
  { code: "DOMAINE", numero: "5420", nom: "Abonnements — noms de domaine" },
  { code: "LOGICIELS", numero: "5430", nom: "Abonnements — logiciels et licences" },
  { code: "SOUS_TRAITANCE", numero: "5440", nom: "Abonnements — sous-traitance" },
  { code: "MATERIEL", numero: "5450", nom: "Abonnements — matériel" },
  { code: "DEPLACEMENT", numero: "5460", nom: "Abonnements — déplacements et formation" },
  { code: "AUTRE", numero: "5470", nom: "Abonnements — autres coûts" },
];

// « Gestion Untel », « 3 clients », « frais généraux » — « … et frais
// généraux » quand une partie n'est attribuée à personne
function pourQui(d) {
  if (!d.parts.length) return "frais généraux";
  const qui = d.parts.length === 1 ? d.parts[0].client.nom : `${d.parts.length} clients`;
  const reste = coutDepense(d) - d.parts.reduce((s, p) => s + p.montant, 0);
  return reste > 0.004 ? `${qui} et frais généraux` : qui;
}

async function preparer({ depuis, comptes, postes, encaissement, payer, fournisseurNomme }) {
  const factures = await prisma.factureAbonnement.findMany({
    where: { dateEmission: { gte: depuis }, statut: { not: "ANNULEE" } },
    include: { client: { select: { nom: true } } },
    orderBy: { dateEmission: "asc" },
  });
  const voulusFactures = factures.filter((f) => arrondi(f.total) > 0).map((f) => {
    const description = court(`Facture ${f.numero} — ${f.client.nom}`);
    return {
      id: f.id, date: f.dateEmission, description,
      lignes: [
        { compteNumero: comptes.aRecevoir, debit: arrondi(f.total), description },
        { compteNumero: comptes.revenus, credit: arrondi(f.sousTotal), description },
        ...(arrondi(f.tpsMontant) > 0 ? [{ compteNumero: comptes.tps, credit: arrondi(f.tpsMontant), description }] : []),
        ...(arrondi(f.tvqMontant) > 0 ? [{ compteNumero: comptes.tvq, credit: arrondi(f.tvqMontant), description }] : []),
      ],
    };
  });

  const paiements = await prisma.paiementAbonnement.findMany({
    where: { date: { gte: depuis }, facture: { statut: { not: "ANNULEE" } } },
    include: { facture: { select: { numero: true, client: { select: { nom: true } } } } },
    orderBy: { date: "asc" },
  });
  const ids = [...new Set(paiements.map((p) => p.compteTresorerieId).filter(Boolean))];
  const tresoreries = ids.length ? await prisma.compteTresorerie.findMany({ where: { id: { in: ids } }, include: { compte: { select: { numero: true } } } }) : [];
  const numeroDe = Object.fromEntries(tresoreries.map((t) => [t.id, t.compte.numero]));
  const voulusPaiements = paiements.filter((p) => arrondi(p.montant) > 0).map((p) => {
    const m = arrondi(p.montant);
    const description = court(`Paiement${p.reference ? ` (réf. ${p.reference})` : ""} — facture ${p.facture.numero}, ${p.facture.client.nom}`);
    const banque = numeroDe[p.compteTresorerieId] || encaissement.compteNumero;
    return { id: p.id, date: p.date, description, lignes: [{ compteNumero: banque, debit: m, description }, { compteNumero: comptes.aRecevoir, credit: m, description }] };
  });

  // 3. Dépenses engagées pour des clients → comptes à payer
  const depenses = await prisma.depenseAbonnement.findMany({
    where: { date: { gte: depuis } },
    include: { parts: { include: { client: { select: { nom: true } } } } },
    orderBy: { date: "asc" },
  });
  const voulusDepenses = [];
  for (const d of depenses.filter((x) => arrondi(x.montant) > 0)) {
    let fournisseurId = d.fournisseurId;
    if (!fournisseurId) {
      fournisseurId = await fournisseurNomme(d.payeA);
      await prisma.depenseAbonnement.update({ where: { id: d.id }, data: { fournisseurId } });
    }
    const quoi = d.description || libelle(CATEGORIES_DEPENSE_ABO, d.categorie);
    voulusDepenses.push({
      id: d.id, date: d.date, montant: arrondi(d.montant), tps: arrondi(d.tpsPayee), tvq: arrondi(d.tvqPayee), fournisseurId,
      description: court(`${quoi} — ${pourQui(d)}${d.reference ? ` (réf. ${d.reference})` : ""}`),
      posteId: postes[d.categorie] || postes.AUTRE,
      payer: payer[d.id] ? { ...encaissement, mode: payer[d.id].mode } : null,
    });
  }

  return { [SOURCE_FACTURE]: voulusFactures, [SOURCE_PAIEMENT]: voulusPaiements, [ORIGINE_DEPENSE]: voulusDepenses };
}

const lien = creerLienCompta({
  nom: "Abonnements",
  retireDe: "retirée des Abonnements",
  cleModule: "module_abonnements",
  cleOption: "module_abonnements_comptabilite",
  cle: "abo_comptabilite",
  cleDernier: "abo_comptabilite_dernier",
  comptes: COMPTES,
  postes: POSTES,
  prefixePoste: "ABO_",
  fournisseurDivers: "Divers — abonnements",
  groupes: [
    { genre: "ecritures", source: SOURCE_FACTURE, libelle: "factures", libelleEtat: "Écritures de factures" },
    { genre: "ecritures", source: SOURCE_PAIEMENT, libelle: "paiements", libelleEtat: "Écritures de paiements" },
    { genre: "factures", origine: ORIGINE_DEPENSE, libelle: "dépenses" },
  ],
  preparer,
});

export const lireLienComptaAbo = lien.lire;
export const lienComptaAboActif = lien.actif;
export const enregistrerLienComptaAbo = lien.enregistrer;
export const dernierResultatComptaAbo = lien.dernier;
export const periodeAboBloquee = lien.periodeBloquee;
export const synchroniserComptaAbo = lien.synchroniser;
export const etatLienComptaAbo = lien.etat;
export { statutsFactures } from "./lienCompta";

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
//
// Le module reste la source (moteur commun lib/lienCompta.js) : une facture
// annulée ou un paiement retiré disparaît des livres, une correction suit ;
// rien n'est touché dans une période verrouillée ou fermée, ni une écriture
// conciliée — l'écart est signalé. Réglages du client : Parametre
// « abo_comptabilite » (JSON).

import { prisma } from "./prisma";
import { creerLienCompta, arrondi, court } from "./lienCompta";

const SOURCE_FACTURE = "ABO_FACTURE";
const SOURCE_PAIEMENT = "ABO_PAIEMENT";

// Les comptes clients et les taxes à payer du plan comptable de base (repris
// tels quels, même numéro et même nom) ; le compte de revenus est propre au module
const COMPTES = {
  aRecevoir: { numero: "1100", nom: "Comptes clients", type: "ACTIF" },
  revenus: { numero: "4700", nom: "Revenus d'abonnements", type: "REVENU" },
  tps: { numero: "2000", nom: "TPS à payer", type: "PASSIF" },
  tvq: { numero: "2010", nom: "TVQ à payer", type: "PASSIF" },
};

async function preparer({ depuis, comptes, encaissement }) {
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

  return { [SOURCE_FACTURE]: voulusFactures, [SOURCE_PAIEMENT]: voulusPaiements };
}

const lien = creerLienCompta({
  nom: "Abonnements",
  retireDe: "retirée des Abonnements",
  cleModule: "module_abonnements",
  cleOption: "module_abonnements_comptabilite",
  cle: "abo_comptabilite",
  cleDernier: "abo_comptabilite_dernier",
  comptes: COMPTES,
  postes: [],
  prefixePoste: "ABO_",
  fournisseurDivers: "Divers — abonnements",
  groupes: [
    { genre: "ecritures", source: SOURCE_FACTURE, libelle: "factures", libelleEtat: "Écritures de factures" },
    { genre: "ecritures", source: SOURCE_PAIEMENT, libelle: "paiements", libelleEtat: "Écritures de paiements" },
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

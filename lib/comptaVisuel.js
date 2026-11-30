// Visuel de l'accueil de la Comptabilité, sans base de données : les piles
// de pièces des 12 derniers mois (revenus et dépenses, en-tête illustré
// app/gerant/comptabilite/PilesDuMois.js), la phrase du mois, la liste
// « À faire » et le calendrier comptable du Québec (conseil du mois).
// Moment de la journée et saison : lib/immobilierVisuel.js (momentQuebec).

import { argent } from "./format";

export const NOMS_MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juill.", "août", "sept.", "oct.", "nov.", "déc."];

const C = "/gerant/comptabilite";

// Les 12 mois se terminant au mois (annee, mois), du plus ancien au plus récent
export function douzeDerniersMois(annee, mois) {
  const liste = [];
  for (let i = 11; i >= 0; i--) {
    let a = annee;
    let m = mois - i;
    while (m < 1) { m += 12; a -= 1; }
    liste.push({ annee: a, mois: m });
  }
  return liste;
}

// Piles de pièces : historique [{ annee, mois, revenus, depenses }] → même
// liste avec le bénéfice et le nombre de pièces de chaque pile, proportionnel
// au plus grand montant des 12 mois (`pieces` pour celui-là). Un montant
// positif a toujours au moins une pièce ; un montant nul ou négatif, aucune.
export function pilesDesMois(historique, { pieces = 20 } = {}) {
  const max = Math.max(0, ...historique.flatMap((m) => [m.revenus, m.depenses]));
  const nb = (v) => (v > 0.005 && max > 0 ? Math.max(1, Math.round((v / max) * pieces)) : 0);
  return historique.map((m) => ({
    ...m,
    benefice: m.revenus - m.depenses,
    piecesRevenus: nb(m.revenus),
    piecesDepenses: nb(m.depenses),
    libelle: MOIS_COURTS[m.mois - 1],
  }));
}

// Phrase de l'en-tête sur le mois affiché (enCours : le mois n'est pas fini)
export function phraseMois({ mois, revenus, depenses, enCours }) {
  const nom = NOMS_MOIS[mois - 1];
  const Nom = nom[0].toUpperCase() + nom.slice(1);
  if (Math.abs(revenus) < 0.005 && Math.abs(depenses) < 0.005) {
    return `${Nom} : aucun revenu ni aucune dépense aux livres ${enCours ? "pour l'instant" : "ce mois-là"}.`;
  }
  const b = revenus - depenses;
  const resultat = b >= 0 ? `un bénéfice de ${argent(b)}` : `une perte de ${argent(-b)}`;
  return `${Nom}${enCours ? " jusqu'ici" : ""} : ${argent(revenus)} de revenus et ${argent(depenses)} de dépenses, ${resultat}.`;
}

const NIVEAUX = { urgent: 0, attention: 1, info: 2 };
const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;

// Ce qui attend dans les livres, le plus pressant d'abord. Chaque élément :
// { cle, niveau (urgent, attention, info), icone, texte, href, lien }.
//   aExaminer : transactions bancaires importées pas encore examinées
//   comptesBanque : nombre de comptes de banque ; derniereConciliation : Date
//     de la dernière conciliation (ou null) ; aujourdhui : Date
//   depensesEchues, facturesEnRetard : { nombre, montant }
//   taxes : TPS et TVQ nettes à remettre ; retenues : retenues sur la paie
//   periodePrecedente : { mois, ouverte, ecritures } — le mois passé
//   hrefFactures : liste des factures des clients (null sans la section)
export function aFaireCompta({
  aExaminer = 0, comptesBanque = 0, derniereConciliation = null, aujourdhui = new Date(),
  depensesEchues = { nombre: 0, montant: 0 }, facturesEnRetard = { nombre: 0, montant: 0 },
  taxes = 0, retenues = 0, periodePrecedente = null, hrefFactures = null,
}) {
  const liste = [];
  if (depensesEchues.nombre > 0) {
    liste.push({
      cle: "echues", niveau: "urgent", icone: "document",
      texte: `${pluriel(depensesEchues.nombre, "facture de fournisseur échue", "factures de fournisseurs échues")} : ${argent(depensesEchues.montant)}`,
      href: `${C}/comptes-a-payer?tranche=retard`, lien: "Comptes à payer",
    });
  }
  if (aExaminer > 0) {
    liste.push({
      cle: "transactions", niveau: "attention", icone: "echange",
      texte: `${pluriel(aExaminer, "transaction bancaire à examiner", "transactions bancaires à examiner")}`,
      href: `${C}/transactions-bancaires`, lien: "Examiner",
    });
  }
  if (comptesBanque > 0) {
    const jours = derniereConciliation ? Math.floor((aujourdhui - derniereConciliation) / 86400000) : null;
    if (jours === null || jours > 45) {
      liste.push({
        cle: "conciliation", niveau: "attention", icone: "liste",
        texte: jours === null ? "Aucune conciliation bancaire encore" : `Dernière conciliation bancaire il y a ${jours} jours`,
        href: `${C}/rapprochement`, lien: "Concilier",
      });
    }
  }
  if (facturesEnRetard.nombre > 0) {
    liste.push({
      cle: "retard", niveau: "attention", icone: "horloge",
      texte: `${pluriel(facturesEnRetard.nombre, "facture de client impayée", "factures de clients impayées")} depuis plus de 30 jours : ${argent(facturesEnRetard.montant)}`,
      href: hrefFactures, lien: hrefFactures ? "Factures" : null,
    });
  }
  if (retenues > 0.005) {
    liste.push({
      cle: "retenues", niveau: "attention", icone: "banque",
      texte: `Retenues sur la paie à remettre : ${argent(retenues)}`,
      href: `${C}/remise-gouvernementale`, lien: "Remises",
    });
  }
  if (taxes > 0.005) {
    liste.push({
      cle: "taxes", niveau: "info", icone: "banque",
      texte: `TPS et TVQ perçues à remettre : ${argent(taxes)}`,
      href: `${C}/remise-gouvernementale`, lien: "Remises",
    });
  }
  if (periodePrecedente?.ouverte && periodePrecedente.ecritures > 0) {
    liste.push({
      cle: "fermeture", niveau: "info", icone: "cadenas",
      texte: `${NOMS_MOIS[periodePrecedente.mois - 1][0].toUpperCase()}${NOMS_MOIS[periodePrecedente.mois - 1].slice(1)} n'est pas encore fermé`,
      href: `${C}/procedure`, lien: "Procédure de fermeture",
    });
  }
  return liste.sort((a, b) => NIVEAUX[a.niveau] - NIVEAUX[b.niveau]);
}

// Le calendrier comptable d'une petite entreprise au Québec : un rappel par
// mois (exercice qui suit l'année civile ; TPS et TVQ produites par
// trimestre : déclaration due un mois après la fin du trimestre)
export const CONSEILS_MOIS_COMPTA = [
  { texte: "Avant de fermer décembre : entre les dernières factures de l'an dernier et concilie le relevé du 31 décembre.", href: `${C}/procedure`, lien: "Procédure de fermeture" },
  { texte: "Les T4 et les relevés 1 se remettent au plus tard le dernier jour de février : les retenues de l'an dernier doivent toutes être remises.", href: `${C}/remise-gouvernementale`, lien: "Remises à payer" },
  { texte: "Classe tes postes de dépenses en fixes ou variables (plan comptable, onglet Dépenses) : le seuil de rentabilité en dépend.", href: "#plan-comptable", lien: "Plan comptable" },
  { texte: "TPS et TVQ du premier trimestre : la déclaration est due au plus tard le 30 avril si tu les produis par trimestre.", href: `${C}/remise-gouvernementale`, lien: "Remises à payer" },
  { texte: "Concilie chaque compte de banque tous les mois : un écart repéré tôt se règle en cinq minutes.", href: `${C}/rapprochement`, lien: "Conciliation bancaire" },
  { texte: "Mi-année : compare l'état des résultats à celui de l'an dernier et ajuste tes prévisions pour l'automne.", href: `${C}/previsions`, lien: "Prévisions de trésorerie" },
  { texte: "TPS et TVQ du deuxième trimestre : la déclaration est due au plus tard le 31 juillet si tu les produis par trimestre.", href: `${C}/remise-gouvernementale`, lien: "Remises à payer" },
  { texte: "Même en vacances, les retenues sur la paie se remettent en général au plus tard le 15 du mois qui suit la paie.", href: `${C}/remise-gouvernementale`, lien: "Remises à payer" },
  { texte: "Rentrée : passe en revue les comptes à payer et les échéances de l'automne.", href: `${C}/comptes-a-payer`, lien: "Comptes à payer" },
  { texte: "TPS et TVQ du troisième trimestre : la déclaration est due au plus tard le 31 octobre si tu les produis par trimestre.", href: `${C}/remise-gouvernementale`, lien: "Remises à payer" },
  { texte: "Prépare la fin d'année : équipement acheté cette année inscrit aux immobilisations, amortissement à jour.", href: `${C}/immobilisations`, lien: "Immobilisations" },
  { texte: "Fin d'année : concilie chaque compte au 31 décembre et garde les relevés ; la fermeture viendra avec les dernières factures.", href: `${C}/rapprochement`, lien: "Conciliation bancaire" },
];

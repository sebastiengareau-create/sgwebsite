// Liste partagée entre les formulaires (composants client) et
// lib/comptabilite.js (description des écritures) — aucune dépendance à
// Prisma ici, donc importable telle quelle depuis un composant "use client".
const MODES_PAIEMENT = [
  { valeur: "COMPTANT", label: "💵 Comptant" },
  { valeur: "CARTE_DEBIT", label: "💳 Carte de débit" },
  { valeur: "CARTE_CREDIT", label: "💳 Carte de crédit" },
  { valeur: "VIREMENT", label: "🏦 Virement" },
  { valeur: "INTERAC", label: "📱 Virement Interac" },
  { valeur: "CHEQUE", label: "🖊️ Chèque" },
  { valeur: "AUTRE", label: "Autre" },
];

const LABEL_MODE_PAIEMENT = {
  ...Object.fromEntries(MODES_PAIEMENT.map((m) => [m.valeur, m.label])),
  // Facture d'un bon sur un véhicule à vendre, payée en augmentant le
  // coûtant du véhicule (lib/vehiculesAVendre.js) — jamais choisi à la main
  COUTANT_VEHICULE: "🚐 Ajoutée au coûtant du véhicule",
  // Facture payée en plusieurs paiements de modes différents
  // (lib/paiementsFactures.js) — le détail est dans ses paiements
  MULTIPLE: "Plusieurs modes",
  // Paiement de facture fait avec le crédit du client (lib/creditClient.js)
  // — jamais choisi dans la liste des modes
  CREDIT_CLIENT: "🎟️ Crédit client",
};

// Noms courts, sans icône : boutons et pastilles des Comptes à payer, les plus
// courants d'abord
const NOMS_COURTS_MODE = { VIREMENT: "Virement", CHEQUE: "Chèque", INTERAC: "Interac", COMPTANT: "Comptant", CARTE_CREDIT: "Crédit", CARTE_DEBIT: "Débit", AUTRE: "Autre" };

module.exports = { MODES_PAIEMENT, LABEL_MODE_PAIEMENT, NOMS_COURTS_MODE };

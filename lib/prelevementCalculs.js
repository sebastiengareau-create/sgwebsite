// Prélèvement bancaire préautorisé (DPA) — calculs purs, communs au serveur
// (lib/prelevements.js) et aux écrans. Vérifiés par npm run test:copropriete.
//
// Règle du montant : chaque mois, le jour de l'échéance, on prélève les
// charges de ce mois (cotisation et frais, ou loyer et frais), moins ce qui
// est déjà payé d'avance — jamais un ancien retard, qui reste à régler
// autrement. Le prélèvement part le jour de l'échéance ou, si l'appli
// n'a pas pu le faire ce jour-là, dans les jours qui suivent (au plus
// JOURS_RATTRAPAGE), une seule fois par mois.

export const JOURS_RATTRAPAGE = 5;

export const STATUTS_PRELEVEMENT = [
  { code: "OUVERT", label: "Adhésion commencée", couleur: "#8A8A8A" },
  { code: "VERIFICATION", label: "Compte à vérifier", couleur: "#C98A1B" },
  { code: "ACTIF", label: "Actif", couleur: "#3E8E5A" },
  { code: "ANNULE", label: "Annulé", couleur: "#8A8A8A" },
  { code: "ECHEC", label: "Échec de la vérification", couleur: "#C2453B" },
  { code: "EXPIRE", label: "Adhésion abandonnée", couleur: "#8A8A8A" },
];

export const STATUTS_DEBIT = [
  { code: "EN_COURS", label: "En cours", couleur: "#2F6FB0" },
  { code: "REUSSI", label: "Reçu", couleur: "#3E8E5A" },
  { code: "ECHOUE", label: "Refusé par la banque", couleur: "#C2453B" },
];

const arrondir = (n) => Math.round(n * 100) / 100;

// Montant à prélever : les charges du mois, limitées au solde dû (un compte
// payé d'avance en paie une partie) → 0 si rien à prélever
export function montantAPrelever(chargesDuMois, solde) {
  const total = arrondir((chargesDuMois || []).reduce((s, c) => s + (Number(c.montant) || 0), 0));
  const du = arrondir(Math.min(total, Number(solde) || 0));
  return du >= 0.5 ? du : 0; // Stripe : 0,50 $ au minimum
}

// Le prélèvement du mois peut-il partir aujourd'hui ? Échéance (« AAAA-MM-JJ »)
// arrivée, au plus JOURS_RATTRAPAGE jours plus tôt
export function prelevementDu(echeance, aujourdhui) {
  if (!echeance || !aujourdhui) return false;
  const e = new Date(`${String(echeance).slice(0, 10)}T12:00:00Z`);
  const a = new Date(`${String(aujourdhui).slice(0, 10)}T12:00:00Z`);
  const jours = Math.round((a - e) / 86400000);
  return jours >= 0 && jours <= JOURS_RATTRAPAGE;
}

// Description de l'accord de DPA (« interval_description » de Stripe)
export function descriptionMandat(module, lieu) {
  return module === "COPRO"
    ? `Chaque mois, à la date d'échéance des charges communes : les charges du mois facturées pour ${lieu} (cotisation et frais), moins ce qui est déjà payé.`
    : `Chaque mois, à la date d'échéance du loyer : le loyer et les frais du mois facturés pour ${lieu}, moins ce qui est déjà payé.`;
}

// Compte de banque lisible d'un moyen de paiement « acss_debit » de Stripe
export function banqueLisible(pm) {
  const a = pm?.acss_debit;
  if (!a) return null;
  return [a.bank_name || (a.institution_number ? `Institution ${a.institution_number}` : null), a.last4 ? `compte ···${a.last4}` : null].filter(Boolean).join(" · ") || null;
}

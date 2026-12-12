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
  if (module === "ABO") return `À la date d'échéance de chaque facture de ${lieu} : le solde de la facture (forfait et options prévus à l'entente de service), moins ce qui est déjà payé.`;
  return module === "COPRO"
    ? `Chaque mois, à la date d'échéance des charges communes : les charges du mois facturées pour ${lieu} (cotisation et frais), moins ce qui est déjà payé.`
    : `Chaque mois, à la date d'échéance du loyer : le loyer et les frais du mois facturés pour ${lieu}, moins ce qui est déjà payé.`;
}

// Nature de l'accord pour Stripe : un abonné est une entreprise, un
// copropriétaire ou un locataire, une personne
export const typeTransaction = (module) => (module === "ABO" ? "business" : "personal");

// ---------- Abonnements : une facture, un débit ----------
//
// Chaque facture de l'abonnement est prélevée à son échéance (son solde),
// une seule fois, si elle est due depuis l'adhésion : une facture échue
// avant que le prélèvement soit actif reste à payer autrement (ou se prélève
// d'un clic, « Prélever maintenant »). Jamais pendant qu'un virement Interac
// déclaré attend sa confirmation, pour ne pas faire payer deux fois.

const jour = (d) => (d ? (d instanceof Date ? d.toISOString() : String(d)).slice(0, 10) : null);
// Journée au Québec d'un moment (l'adhésion activée à 22 h le 3 reste le 3)
const jourQuebec = (d) => (!d ? null : /^\d{4}-\d{2}-\d{2}$/.test(String(d)) ? String(d) : new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date(d)));
const temps = (d) => (d ? new Date(d).getTime() : 0);
const soldeDe = (f) => arrondir((Number(f.total) || 0) - (Number(f.montantPaye) || 0));

// Factures à prélever aujourd'hui → [{ facture, montant }]
//  factures : { id, numero, statut, total, montantPaye, dateEcheance }
//  debits   : débits déjà faits pour ce prélèvement ({ factureAboId })
//  interac  : ids des factures avec un virement Interac en attente
export function facturesAPrelever(factures, { aujourdhui, activeLe, debits = [], interac = [] } = {}) {
  const depuis = jourQuebec(activeLe);
  if (!depuis || !aujourdhui) return [];
  const faites = new Set(debits.map((d) => d.factureAboId).filter(Boolean));
  const attente = new Set(interac);
  return (factures || [])
    .filter((f) => f.statut === "IMPAYEE" && !faites.has(f.id) && !attente.has(f.id))
    .filter((f) => jour(f.dateEcheance) >= depuis && prelevementDu(jour(f.dateEcheance), aujourdhui))
    .map((f) => ({ facture: f, montant: montantAPrelever([{ montant: soldeDe(f) }], soldeDe(f)) }))
    .filter((x) => x.montant > 0)
    .sort((a, b) => jour(a.facture.dateEcheance).localeCompare(jour(b.facture.dateEcheance)));
}

// Clé du débit d'une facture (unique par prélèvement) : son numéro, puis
// « FA-012 (2) », « (3) »… s'il est repris après un refus
export function periodeDebit(numero, existantes = []) {
  const prises = new Set(existantes);
  if (!prises.has(numero)) return numero;
  let n = 2;
  while (prises.has(`${numero} (${n})`)) n += 1;
  return `${numero} (${n})`;
}

// Libellé d'un débit : le mois (« décembre 2026 ») ou le numéro de la facture
export function libelleDebit(periode) {
  if (!/^\d{4}-\d{2}$/.test(String(periode || ""))) return periode ? `Facture ${periode}` : "";
  return new Intl.DateTimeFormat("fr-CA", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${periode}-15T12:00:00Z`));
}

// Où en est le prélèvement d'une facture, pour sa page de paiement, son
// courriel et sa fiche → { code, date?, debit? } ou null (pas de prélèvement)
//  PREVU : sera prélevée à son échéance ; EN_COURS : débit lancé, quelques
//  jours ouvrables ; REUSSI : reçu ; ECHOUE : refusé, reste à payer ;
//  HORS : échue avant l'adhésion, à payer autrement
export function etatPrelevementFacture(facture, prelevement, debits = []) {
  if (!facture || !prelevement || prelevement.statut !== "ACTIF") return null;
  const siens = debits.filter((d) => d.factureAboId === facture.id && d.montant > 0).sort((a, b) => temps(b.creeLe) - temps(a.creeLe));
  const dernier = siens[0];
  // Un refus passé ne compte plus une fois la facture réglée autrement
  if (dernier && !(dernier.statut === "ECHOUE" && facture.statut !== "IMPAYEE")) return { code: dernier.statut, debit: dernier, date: jourQuebec(dernier.creeLe) };
  if (facture.statut !== "IMPAYEE" || !(soldeDe(facture) >= 0.5)) return null;
  const echeance = jour(facture.dateEcheance);
  return echeance >= jourQuebec(prelevement.activeLe) ? { code: "PREVU", date: echeance } : { code: "HORS", date: echeance };
}

// Compte de banque lisible d'un moyen de paiement « acss_debit » de Stripe
export function banqueLisible(pm) {
  const a = pm?.acss_debit;
  if (!a) return null;
  return [a.bank_name || (a.institution_number ? `Institution ${a.institution_number}` : null), a.last4 ? `compte ···${a.last4}` : null].filter(Boolean).join(" · ") || null;
}

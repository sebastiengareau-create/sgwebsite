// Taxes des factures de fournisseurs et statut des travaux — calculs communs
// à l'Immobilier (réparations, dépenses des immeubles) et à la Copropriété
// (bons de travail). Sans base de données : vérifiés par
// `npm run test:immobilier`.
//
// Taxes. Le montant d'une facture est taxes incluses ; la TPS et la TVQ qui
// y sont comprises sont notées à part (`tps`, `tvq` de la réparation, du bon
// ou de la dépense). Aux comptes à payer, seule la part récupérable
// (crédit et remboursement de taxe sur les intrants) va dans
// tpsPayee / tvqPayee et réduit les taxes à remettre ; le reste demeure dans
// la dépense (tpsNonRecuperable / tvqNonRecuperable, pour l'affichage). Un
// propriétaire de logements ou un syndicat résidentiel n'est pas inscrit
// (loyer résidentiel exonéré) : 0 % récupérable. Inscrit aux taxes (locaux
// commerciaux), la part récupérable de chaque immeuble se règle dans
// Immobilier → Comptabilité (Copropriété : une part pour le syndicat).

export const TAUX_TPS = 0.05;
export const TAUX_TVQ = 0.09975;

const cents = (x) => Math.round((Number(x) || 0) * 100) / 100;

// TPS et TVQ comprises dans un total taxes incluses (fournisseur qui
// facture les deux taxes) → { tps, tvq }
export function taxesIncluses(total) {
  const t = Number(total);
  if (!(t > 0)) return { tps: 0, tvq: 0 };
  const net = t / (1 + TAUX_TPS + TAUX_TVQ);
  return { tps: cents(net * TAUX_TPS), tvq: cents(net * TAUX_TVQ) };
}

// Part récupérable (0 à 100 %) des taxes payées → { tps, tvq } récupérables
// et { tpsNonRecuperable, tvqNonRecuperable } qui restent dans la dépense
export function partagerTaxes({ tps, tvq } = {}, pourcentage = 0) {
  const p = Math.min(100, Math.max(0, Number(pourcentage) || 0)) / 100;
  const tpsTotale = cents(tps);
  const tvqTotale = cents(tvq);
  const r = { tps: cents(tpsTotale * p), tvq: cents(tvqTotale * p) };
  return { ...r, tpsNonRecuperable: cents(tpsTotale - r.tps), tvqNonRecuperable: cents(tvqTotale - r.tvq) };
}

// Taxes d'une facture saisie : { avecTaxes, tps, tvq } du formulaire →
// { tps, tvq } à enregistrer (null : non indiquées), ou { erreur }
export function lireTaxesFacture(body, montant) {
  if (body.avecTaxes === false) return { tps: 0, tvq: 0 };
  const lire = (x) => (x === "" || x == null ? null : Number(String(x).replace(/\s/g, "").replace(",", ".")));
  let tps = lire(body.tps);
  let tvq = lire(body.tvq);
  if (tps == null && tvq == null) ({ tps, tvq } = taxesIncluses(montant));
  tps = cents(tps);
  tvq = cents(tvq);
  if (tps < 0 || tvq < 0 || !Number.isFinite(tps) || !Number.isFinite(tvq)) return { erreur: "Montant de taxe invalide." };
  if (tps + tvq >= montant) return { erreur: "Les taxes dépassent le montant de la facture." };
  return { tps, tvq };
}

// Part récupérable suggérée pour un immeuble d'une entreprise inscrite :
// la part de ses locaux commerciaux dans les loyers (sinon dans le nombre de
// logements). logements : [{ type, loyer? }] → 0 à 100
export function partSuggeree(logements = []) {
  const vrais = logements.filter((l) => l.type === "LOGEMENT" || l.type === "COMMERCIAL");
  if (vrais.length === 0) return 0;
  const somme = (liste) => liste.reduce((s, l) => s + (Number(l.loyer) || 0), 0);
  const commerciaux = vrais.filter((l) => l.type === "COMMERCIAL");
  const total = somme(vrais);
  const part = total > 0 ? somme(commerciaux) / total : commerciaux.length / vrais.length;
  return Math.round(part * 100);
}

// ---------- Statut des travaux ----------

// Noms des statuts de chaque module
export const STATUTS_AUTO = {
  immo: { nouveau: "NOUVELLE", planifie: "PLANIFIEE", enCours: "EN_COURS", termine: "TERMINEE", annule: "ANNULEE" },
  copro: { nouveau: "A_PLANIFIER", planifie: "PLANIFIE", enCours: "EN_COURS", termine: "TERMINE", annule: "ANNULE" },
};

const JOUR = 86400000;
function jourQuebec(date) {
  const [a, m, j] = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date(date)).split("-").map(Number);
  return Date.UTC(a, m - 1, j) / JOUR;
}

// Statut qui suit tout seul : planifié dès qu'une date est prévue ou que le
// bon de commande est envoyé ; en cours le jour prévu venu. Terminé et annulé
// ne bougent jamais tout seuls (la facture termine : statutApresFacture).
// t : { statut, datePrevue, bonEnvoyeLe }
export function statutAutomatique(t, noms, maintenant = new Date()) {
  let s = t.statut || noms.nouveau;
  if (s === noms.termine || s === noms.annule) return s;
  if (s === noms.nouveau && (t.datePrevue || t.bonEnvoyeLe)) s = noms.planifie;
  if (s === noms.planifie && t.datePrevue && jourQuebec(t.datePrevue) <= jourQuebec(maintenant)) s = noms.enCours;
  return s;
}

// Facture du fournisseur inscrite : terminé si les travaux le sont (case
// cochée par défaut), sinon en cours (facture d'acompte)
export function statutApresFacture(t, termines, noms, maintenant = new Date()) {
  if (t.statut === noms.annule) return t.statut;
  if (termines) return noms.termine;
  if (t.statut === noms.termine) return t.statut;
  const s = statutAutomatique(t, noms, maintenant);
  return s === noms.nouveau || s === noms.planifie ? noms.enCours : s;
}

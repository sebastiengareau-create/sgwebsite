// Calculs du module Abonnements (lib/abonnements.js), sans base de données :
// périodes de facturation, prorata de la première période, montants et
// taxes d'une facture, état d'une facture, revenu mensuel récurrent.
// Vérifiés par `npm run test:abonnements` (scripts/tester-abonnements.mjs).
//
// Les dates se manipulent en texte « 2026-12-01 » (jour du Québec) ; en base,
// elles sont à midi UTC (dateMidi), pour ne jamais glisser d'un jour.

export const FREQUENCES = [
  { code: "MENSUEL", label: "Mensuel", court: "mois", parAn: 12 },
  { code: "ANNUEL", label: "Annuel", court: "an", parAn: 1 },
];

export const STATUTS_ABONNEMENT = [
  { code: "ACTIF", label: "Actif", couleur: "#2f7a35" },
  { code: "SUSPENDU", label: "Suspendu", couleur: "#b7791f" },
  { code: "TERMINE", label: "Terminé", couleur: "#777777" },
];

export const MODES_PAIEMENT = [
  { code: "VIREMENT", label: "Virement bancaire" },
  { code: "INTERAC", label: "Virement Interac" },
  { code: "COMPTANT", label: "Comptant" },
  { code: "CHEQUE", label: "Chèque" },
  { code: "CARTE", label: "Carte de crédit" },
  { code: "AUTRE", label: "Autre" },
];

// État d'une facture, pour les pastilles et les filtres
export const ETATS_FACTURE = [
  { code: "EN_RETARD", label: "En retard", couleur: "#b42318" },
  { code: "PARTIELLE", label: "Payée en partie", couleur: "#2b6cb0" },
  { code: "A_RECEVOIR", label: "À recevoir", couleur: "#b7791f" },
  { code: "PAYEE", label: "Payée", couleur: "#2f7a35" },
  { code: "ANNULEE", label: "Annulée", couleur: "#777777" },
];

export const trouver = (liste, code) => liste.find((x) => x.code === code) || null;
export const libelle = (liste, code) => trouver(liste, code)?.label || code || "";

export const arrondi = (x) => Math.round(((Number(x) || 0) + Number.EPSILON) * 100) / 100;

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

// ---------- Dates ----------

const RE_JOUR = /^\d{4}-\d{2}-\d{2}$/;
export const jourValide = (t) => RE_JOUR.test(t || "") && !Number.isNaN(Date.parse(`${t}T12:00:00Z`)) && new Date(`${t}T12:00:00Z`).toISOString().slice(0, 10) === t;

// Date (ou texte) → « 2026-12-01 », lu en UTC (les dates sont à midi UTC)
export function jourISO(d) {
  if (typeof d === "string" && RE_JOUR.test(d)) return d;
  return new Date(d).toISOString().slice(0, 10);
}

// « 2026-12-01 » → Date à midi UTC
export const dateMidi = (t) => new Date(`${jourISO(t)}T12:00:00Z`);

// Aujourd'hui au Québec, « 2026-12-03 »
export const aujourdhuiQuebec = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date());

export function ajouterJours(t, n) {
  const d = dateMidi(t);
  d.setUTCDate(d.getUTCDate() + n);
  return jourISO(d);
}

const joursDansMois = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate(); // m : 1 à 12

// n mois plus tard, au jour donné (ramené au dernier jour du mois au besoin)
export function ajouterMois(t, n, jour) {
  const [a, m, j] = jourISO(t).split("-").map(Number);
  const total = a * 12 + (m - 1) + n;
  const an = Math.floor(total / 12);
  const mois = (total % 12) + 1;
  const voulu = Math.min(jour ?? j, joursDansMois(an, mois));
  return `${an}-${String(mois).padStart(2, "0")}-${String(voulu).padStart(2, "0")}`;
}

// Nombre de jours de a à b inclusivement
export const joursEntre = (a, b) => Math.round((dateMidi(b) - dateMidi(a)) / 86400000) + 1;

// « 1er décembre 2026 »
export function dateLongue(t) {
  if (!t) return "";
  const [a, m, j] = jourISO(t).split("-").map(Number);
  return `${j === 1 ? "1er" : j} ${MOIS[m - 1]} ${a}`;
}

// « 1er au 31 décembre 2026 », « 15 décembre 2026 au 14 janvier 2027 »
export function libellePeriode(debut, fin) {
  if (!debut) return "";
  if (!fin) return `à partir du ${dateLongue(debut)}`;
  const [a1, m1, j1] = jourISO(debut).split("-").map(Number);
  const [a2, m2] = jourISO(fin).split("-").map(Number);
  if (a1 === a2 && m1 === m2) return `${j1 === 1 ? "1er" : j1} au ${dateLongue(fin)}`;
  if (a1 === a2) return `${j1 === 1 ? "1er" : j1} ${MOIS[m1 - 1]} au ${dateLongue(fin)}`;
  return `${dateLongue(debut)} au ${dateLongue(fin)}`;
}

// « décembre 2026 » : période mensuelle complète du 1er au dernier jour
export function nomPeriode(debut, fin) {
  const [a, m, j] = jourISO(debut).split("-").map(Number);
  if (fin && j === 1 && jourISO(fin) === `${a}-${String(m).padStart(2, "0")}-${String(joursDansMois(a, m)).padStart(2, "0")}`) return `${MOIS[m - 1]} ${a}`;
  return libellePeriode(debut, fin);
}

// ---------- Périodes de facturation ----------

// Jour de facturation valide (1 à 28 : existe dans tous les mois)
export const jourFacturationValide = (j) => Number.isInteger(Number(j)) && Number(j) >= 1 && Number(j) <= 28;

// Prochaine date de facturation strictement après « debut » (abonnement mensuel)
function prochainJourFacturation(debut, jour) {
  const [a, m, j] = jourISO(debut).split("-").map(Number);
  return j < jour ? ajouterMois(`${a}-${String(m).padStart(2, "0")}-01`, 0, jour) : ajouterMois(`${a}-${String(m).padStart(2, "0")}-01`, 1, jour);
}

// Période qui commence à « debut » → { debut, fin, prochaine, facteur, jours, joursCycle }
//   Mensuel : jusqu'à la veille du prochain jour de facturation ; une
//   première période partielle (le service commence un autre jour) est
//   facturée au prorata des jours si abo.proratiser, sinon au plein montant.
//   Annuel : 12 mois, sans prorata.
export function periodeDepuis(debut, abo) {
  const d = jourISO(debut);
  if (abo.frequence === "ANNUEL") {
    const prochaine = ajouterMois(d, 12);
    return { debut: d, fin: ajouterJours(prochaine, -1), prochaine, facteur: 1, jours: joursEntre(d, ajouterJours(prochaine, -1)), joursCycle: null };
  }
  const jour = jourFacturationValide(abo.jourFacturation) ? Number(abo.jourFacturation) : 1;
  const prochaine = prochainJourFacturation(d, jour);
  const fin = ajouterJours(prochaine, -1);
  const jours = joursEntre(d, fin);
  // Cycle complet qui se termine à la même date : du même jour, un mois plus tôt
  const debutCycle = ajouterMois(prochaine, -1, jour);
  const joursCycle = joursEntre(debutCycle, fin);
  const partielle = jours < joursCycle;
  const facteur = partielle && abo.proratiser !== false ? jours / joursCycle : 1;
  return { debut: d, fin, prochaine, facteur, jours, joursCycle, partielle };
}

// Début de la période en cours au jour donné, pour un client déjà en
// service (date de début passée) : la première facture à émettre ici, sans
// refacturer les mois passés. Le début du service s'il est plus récent.
export function debutPeriodeCourante(abo, aujourdhui = aujourdhuiQuebec()) {
  const debut = jourISO(abo.dateDebut);
  if (debut >= aujourdhui) return debut;
  let p = periodeDepuis(debut, abo);
  for (let i = 0; i < 600 && p.prochaine <= aujourdhui; i++) p = periodeDepuis(p.prochaine, abo);
  return p.debut;
}

// La période est-elle à facturer au jour donné ? (abonnement actif, période
// commencée, avant la fin du service)
export function periodeDue(abo, aujourdhui) {
  if (abo.statut !== "ACTIF") return false;
  const debut = jourISO(abo.prochaineFacturation);
  if (debut > aujourdhui) return false;
  if (abo.dateFin && debut > jourISO(abo.dateFin)) return false;
  return true;
}

// Fin de période ramenée à la fin du service, au besoin (prorata recalculé)
export function periodeBornee(periode, abo) {
  if (!abo.dateFin) return periode;
  const fin = jourISO(abo.dateFin);
  if (fin >= periode.fin) return periode;
  const jours = joursEntre(periode.debut, fin);
  const base = periode.joursCycle || joursEntre(periode.debut, periode.fin);
  return { ...periode, fin, jours, facteur: abo.proratiser !== false ? (periode.facteur * jours) / periode.jours : periode.facteur, partielle: true, joursCycle: base };
}

// ---------- Montants ----------

export const montantLigne = (l) => arrondi((Number(l.quantite) || 0) * (Number(l.prixUnitaire) || 0));

// Montant d'une période complète de l'abonnement (avant taxes)
export const montantPeriode = (lignes) => arrondi((lignes || []).reduce((s, l) => s + montantLigne(l), 0));

// Revenu mensuel d'un abonnement (annuel ÷ 12)
export function revenuMensuel(abo) {
  const parAn = trouver(FREQUENCES, abo.frequence)?.parAn || 12;
  return arrondi((montantPeriode(abo.lignes) * parAn) / 12);
}

// Lignes de la facture d'une période : au prorata au besoin
export function lignesPeriode(lignes, periode) {
  const facteur = periode.facteur ?? 1;
  const partielle = facteur < 0.99999;
  return (lignes || [])
    .filter((l) => String(l.description || "").trim() && Number(l.prixUnitaire))
    .map((l, i) => {
      const plein = montantLigne(l);
      const montant = partielle ? arrondi(plein * facteur) : plein;
      const quantite = Number(l.quantite) || 1;
      return {
        ordre: i,
        description: partielle ? `${l.description} — prorata ${periode.jours}/${periode.joursCycle} jours` : l.description,
        quantite: partielle ? 1 : quantite,
        prixUnitaire: partielle ? montant : arrondi(Number(l.prixUnitaire)),
        montant,
      };
    });
}

// Totaux d'une facture. taxes : { tps, tvq } en % (0 si l'entreprise ne les perçoit pas)
export function totaux(lignes, taxes = { tps: 0, tvq: 0 }) {
  const sousTotal = arrondi((lignes || []).reduce((s, l) => s + (l.montant != null ? Number(l.montant) : montantLigne(l)), 0));
  const tpsTaux = Number(taxes.tps) || 0;
  const tvqTaux = Number(taxes.tvq) || 0;
  const tpsMontant = arrondi((sousTotal * tpsTaux) / 100);
  const tvqMontant = arrondi((sousTotal * tvqTaux) / 100);
  return { sousTotal, tpsTaux, tvqTaux, tpsMontant, tvqMontant, total: arrondi(sousTotal + tpsMontant + tvqMontant) };
}

// ---------- Factures ----------

export const soldeFacture = (f) => (f.statut === "ANNULEE" ? 0 : arrondi(f.total - (f.montantPaye || 0)));

// Statut enregistré d'après les paiements
export const statutSelonPaiements = (total, paye) => (arrondi(paye) >= arrondi(total) - 0.005 && arrondi(total) > 0 ? "PAYEE" : arrondi(total) <= 0 ? "PAYEE" : "IMPAYEE");

export function etatFacture(f, aujourdhui = aujourdhuiQuebec()) {
  if (f.statut === "ANNULEE") return "ANNULEE";
  const solde = soldeFacture(f);
  if (solde <= 0.005) return "PAYEE";
  if (jourISO(f.dateEcheance) < aujourdhui) return "EN_RETARD";
  if ((f.montantPaye || 0) > 0.005) return "PARTIELLE";
  return "A_RECEVOIR";
}

// Jours de retard (0 si pas en retard)
export function joursRetard(f, aujourdhui = aujourdhuiQuebec()) {
  if (etatFacture(f, aujourdhui) !== "EN_RETARD") return 0;
  return joursEntre(jourISO(f.dateEcheance), aujourdhui) - 1;
}

// Solde d'un client : factures non annulées moins paiements
export function soldeClient(factures) {
  return arrondi((factures || []).reduce((s, f) => s + soldeFacture(f), 0));
}

// Résumé pour le tableau de bord
export function resume(abonnements, factures, aujourdhui = aujourdhuiQuebec()) {
  const actifs = abonnements.filter((a) => a.statut === "ACTIF");
  const ouvertes = factures.filter((f) => f.statut === "IMPAYEE");
  const enRetard = ouvertes.filter((f) => etatFacture(f, aujourdhui) === "EN_RETARD");
  const mois = aujourdhui.slice(0, 7);
  const encaisseMois = arrondi(factures.flatMap((f) => f.paiements || []).filter((p) => jourISO(p.date).slice(0, 7) === mois).reduce((s, p) => s + p.montant, 0));
  const factureMois = arrondi(factures.filter((f) => f.statut !== "ANNULEE" && jourISO(f.dateEmission).slice(0, 7) === mois).reduce((s, f) => s + f.total, 0));
  return {
    actifs: actifs.length,
    revenuMensuel: arrondi(actifs.reduce((s, a) => s + revenuMensuel(a), 0)),
    aRecevoir: arrondi(ouvertes.reduce((s, f) => s + soldeFacture(f), 0)),
    nbOuvertes: ouvertes.length,
    enRetard: arrondi(enRetard.reduce((s, f) => s + soldeFacture(f), 0)),
    nbEnRetard: enRetard.length,
    encaisseMois,
    factureMois,
    aFacturer: actifs.filter((a) => periodeDue(a, aujourdhui)).length,
  };
}

// Montant saisi « 1 234,50 $ » → 1234.5 (NaN si illisible)
export function lireMontant(v) {
  if (typeof v === "number") return v;
  let t = String(v ?? "").replace(/[\s$]/g, "").replace(/−/g, "-");
  if (t === "") return NaN;
  // Virgule et point ensemble : le dernier est le séparateur décimal
  const virgule = t.lastIndexOf(","), point = t.lastIndexOf(".");
  if (virgule >= 0 && point >= 0) t = virgule > point ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  else t = t.replace(",", ".");
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
}

export function argent(n) {
  return new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" }).format(Number(n) || 0);
}

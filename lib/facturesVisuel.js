// Visuel de l'onglet Factures (Bons de commande / Factures,
// /secretaire/factures), sans base de données : l'état et l'échéance de
// chaque facture (30 jours après son émission), l'âge des impayées par
// tranche (0 à 30 jours, 31 à 60, 61 à 90, plus de 90), le choix Impayées /
// Payées / Annulées / Toutes avec ses sous-filtres, les douze derniers mois
// et la phrase. Vérifié par npm run test:garage.

import { argent } from "./format";
import { cleJourQuebec, cleMoisQuebec } from "./regroupementDates";

const JOUR = 86400000;
export const RETARD_JOURS = 30; // délai de paiement : au-delà, en retard

// Tranches d'âge des factures impayées (depuis leur émission)
export const TRANCHES_AGE = {
  J30: { min: 0, max: 30, court: "0–30 j", libelle: "Émise il y a 30 jours ou moins", couleur: "#d08a12" },
  J60: { min: 31, max: 60, court: "31–60 j", libelle: "En retard : émise il y a 31 à 60 jours", couleur: "#e0661f" },
  J90: { min: 61, max: 90, court: "61–90 j", libelle: "En retard : émise il y a 61 à 90 jours", couleur: "#d64545" },
  PLUS: { min: 91, max: Infinity, court: "90 j +", libelle: "En retard : émise il y a plus de 90 jours", couleur: "#a12f3a" },
};
export const ORDRE_TRANCHES = ["J30", "J60", "J90", "PLUS"];

// État d'une facture dans la liste
export const ETATS_FACTURE = {
  A_PAYER: { vue: "IMPAYEE", court: "À payer", libelle: `Impayée depuis ${RETARD_JOURS} jours ou moins`, couleur: "#d08a12" },
  RETARD: { vue: "IMPAYEE", court: "En retard", libelle: `Impayée depuis plus de ${RETARD_JOURS} jours`, couleur: "#d64545" },
  RETOUR: { vue: "IMPAYEE", court: "À remettre", libelle: "Facture de retour : le montant est à remettre au client, depuis le bon", couleur: "#7c5cc4" },
  PAYEE: { vue: "PAYEE", court: "Payée", libelle: "Payée au complet", couleur: "#2f9e57" },
  ANNULEE: { vue: "ANNULEE", court: "Annulée", libelle: "Facture annulée", couleur: "#8a8f98" },
};

// Les quatre vues du sélecteur, et les sous-filtres de chacune
export const VUES_FACTURES = {
  IMPAYEE: { libelle: "Impayées", couleur: "#d08a12", filtres: ["RETARD", ...ORDRE_TRANCHES, "PARTIEL", "RETOUR"] },
  PAYEE: { libelle: "Payées", couleur: "#2f9e57", filtres: [] },
  ANNULEE: { libelle: "Annulées", couleur: "#8a8f98", filtres: [] },
  TOUTES: { libelle: "Toutes", couleur: null, filtres: [] },
};
export const FILTRE_PARTIEL = { court: "Paiement partiel", libelle: "Une partie est déjà payée, il reste un solde", couleur: "#3b74c9" };

// Jours du calendrier (Québec) : émise hier soir, « il y a 1 jour » ce matin
const midi = (date) => Date.parse(`${cleJourQuebec(date)}T12:00:00Z`);
export const joursDepuis = (date, maintenant = new Date()) => Math.max(0, Math.round((midi(maintenant) - midi(date)) / JOUR));
export const echeanceFacture = (f) => new Date(midi(f.dateEmission) + RETARD_JOURS * JOUR);
export const joursRetard = (f, maintenant = new Date()) => Math.max(0, joursDepuis(f.dateEmission, maintenant) - RETARD_JOURS);
export const soldeFacture = (f) => Math.round(((Number(f.totalAvecTaxes) || 0) - (Number(f.montantPaye) || 0)) * 100) / 100;
export const estRetour = (f) => f.statut === "IMPAYEE" && (Number(f.totalAvecTaxes) || 0) < 0;
export const estPartielle = (f) => f.statut === "IMPAYEE" && !estRetour(f) && (Number(f.montantPaye) || 0) > 0.005;

export function trancheAge(jours) {
  return ORDRE_TRANCHES.find((t) => jours >= TRANCHES_AGE[t].min && jours <= TRANCHES_AGE[t].max) || "PLUS";
}

// f : { statut, totalAvecTaxes, montantPaye, dateEmission }
export function etatFacture(f, maintenant = new Date()) {
  if (f.statut === "PAYEE") return "PAYEE";
  if (f.statut === "ANNULEE") return "ANNULEE";
  if (estRetour(f)) return "RETOUR";
  return joursDepuis(f.dateEmission, maintenant) > RETARD_JOURS ? "RETARD" : "A_PAYER";
}

// Sous-filtre d'une impayée : en RETARD, tranche d'âge, PARTIEL ou RETOUR
export function correspondFiltre(f, filtre, maintenant = new Date()) {
  if (!filtre) return true;
  if (filtre === "RETOUR") return estRetour(f);
  if (filtre === "PARTIEL") return estPartielle(f);
  if (filtre === "RETARD") return etatFacture(f, maintenant) === "RETARD";
  if (TRANCHES_AGE[filtre]) return f.statut === "IMPAYEE" && !estRetour(f) && trancheAge(joursDepuis(f.dateEmission, maintenant)) === filtre;
  return true;
}

export function filtrerFactures(liste, { vue = "IMPAYEE", filtre = "" } = {}, maintenant = new Date()) {
  return liste.filter((f) => (vue === "TOUTES" || f.statut === vue) && correspondFiltre(f, filtre, maintenant));
}

// Impayées regroupées par tranche, la plus vieille d'abord (les factures
// de retour à part, à la fin) ; dans chaque groupe, les plus anciennes
// d'abord : [{ cle, libelle, couleur, elements, solde }]
export function groupesImpayees(liste, maintenant = new Date()) {
  const date = (f) => new Date(f.dateEmission).getTime();
  const groupes = [...ORDRE_TRANCHES].reverse().map((cle) => {
    const elements = liste.filter((f) => correspondFiltre(f, cle, maintenant)).sort((a, b) => date(a) - date(b));
    return { cle, libelle: TRANCHES_AGE[cle].libelle, couleur: TRANCHES_AGE[cle].couleur, elements, solde: elements.reduce((s, f) => s + soldeFacture(f), 0) };
  });
  const retours = liste.filter(estRetour).sort((a, b) => date(a) - date(b));
  groupes.push({ cle: "RETOUR", libelle: "Factures de retour — à remettre au client", couleur: ETATS_FACTURE.RETOUR.couleur, elements: retours, solde: retours.reduce((s, f) => s + soldeFacture(f), 0) });
  return groupes.filter((g) => g.elements.length > 0);
}

// Ordre de la liste de travail : la plus ancienne d'abord, les retours à la fin
export const ordonnerImpayees = (liste, maintenant = new Date()) => groupesImpayees(liste, maintenant).flatMap((g) => g.elements);

const r2 = (n) => Math.round(n * 100) / 100;

// Chiffres de l'en-tête et du sélecteur. factures : celles de la page
// (toutes les impayées, et toutes celles de ce mois) ; moisAnciens : le
// résumé des mois passés par statut ({ cle, statuts: { PAYEE: { nombre,
// total } } }, lib/listeFactures.js) — les impayées des mois passés y sont
// aussi, d'où leur compte tiré de la page seulement ; encaisse : paiements
// reçus ce mois-ci
export function resumeFactures(factures, moisAnciens = [], { encaisse = 0, maintenant = new Date() } = {}) {
  const moisCourant = cleMoisQuebec(maintenant);
  const r = {
    IMPAYEE: { n: 0, total: 0 }, PAYEE: { n: 0, total: 0 }, ANNULEE: { n: 0, total: 0 }, TOUTES: { n: 0, total: 0 },
    tranches: Object.fromEntries(ORDRE_TRANCHES.map((t) => [t, { n: 0, total: 0 }])),
    retard: { n: 0, total: 0 }, partiel: 0, retour: { n: 0, total: 0 },
    moisCourant: { n: 0, total: 0 }, encaisse: r2(encaisse),
  };
  for (const f of factures) {
    const duMois = cleMoisQuebec(f.dateEmission) === moisCourant;
    if (f.statut === "IMPAYEE") {
      r.IMPAYEE.n += 1;
      if (estRetour(f)) {
        r.retour.n += 1;
        r.retour.total += -soldeFacture(f);
      } else {
        const solde = Math.max(0, soldeFacture(f));
        r.IMPAYEE.total += solde;
        const tranche = trancheAge(joursDepuis(f.dateEmission, maintenant));
        r.tranches[tranche].n += 1;
        r.tranches[tranche].total += solde;
        if (tranche !== "J30") {
          r.retard.n += 1;
          r.retard.total += solde;
        }
        if (estPartielle(f)) r.partiel += 1;
      }
    } else if (duMois && r[f.statut]) {
      r[f.statut].n += 1;
      r[f.statut].total += f.totalAvecTaxes;
    }
    if (duMois) {
      r.TOUTES.n += 1;
      if (f.statut !== "ANNULEE") r.TOUTES.total += f.totalAvecTaxes;
      if (f.statut !== "ANNULEE") {
        r.moisCourant.n += 1;
        r.moisCourant.total += f.totalAvecTaxes;
      }
    }
  }
  for (const { statuts } of moisAnciens) {
    for (const [statut, { nombre, total }] of Object.entries(statuts)) {
      if (statut !== "IMPAYEE" && r[statut]) {
        r[statut].n += nombre;
        r[statut].total += total;
      }
      r.TOUTES.n += nombre;
      if (statut !== "ANNULEE") r.TOUTES.total += total;
    }
  }
  for (const k of ["IMPAYEE", "PAYEE", "ANNULEE", "TOUTES", "retard", "retour", "moisCourant"]) r[k].total = r2(r[k].total);
  for (const t of ORDRE_TRANCHES) r.tranches[t].total = r2(r.tranches[t].total);
  return r;
}

// Les douze derniers mois, celui-ci compris : { mois: [{ cle, total }],
// total, moyenne } — factures annulées exclues. moyenne : par mois depuis la
// première facture (une installation récente n'est pas diluée sur un an).
export function facturationAnnee(factures, moisAnciens = [], maintenant = new Date()) {
  const [an, mois] = cleMoisQuebec(maintenant).split("-").map(Number);
  const cles = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(an, mois - 12 + i, 1)).toISOString().slice(0, 7));
  const totaux = new Map(moisAnciens.map(({ cle, statuts }) => [cle, Object.entries(statuts).reduce((s, [statut, { total }]) => (statut === "ANNULEE" ? s : s + total), 0)]));
  totaux.set(cles[11], resumeFactures(factures, [], { maintenant }).moisCourant.total);
  const serie = cles.map((cle) => ({ cle, total: r2(totaux.get(cle) || 0) }));
  const total = r2(serie.reduce((s, m) => s + m.total, 0));
  const premier = serie.findIndex((m) => m.total !== 0);
  return { mois: serie, total, moyenne: premier < 0 ? 0 : r2(total / (12 - premier)) };
}

// Variation en % d'un mois à l'autre ; null s'il n'y a rien à comparer
export const variation = (valeur, precedent) => (precedent > 0.005 ? Math.round(((valeur - precedent) / precedent) * 100) : null);

const DATE = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", timeZone: "America/Toronto" });

// Phrase de l'en-tête : qui relancer en premier. premiere : la plus ancienne
// facture à encaisser (ordonnerImpayees), nom : son client
export function phraseFactures(r, premiere, nom, maintenant = new Date()) {
  const morceaux = [];
  const retard = premiere ? joursRetard(premiere, maintenant) : 0;
  if (!premiere) morceaux.push(r.TOUTES.n ? "Toutes les factures sont payées" : "Aucune facture pour le moment");
  else if (retard > 0) morceaux.push(`À relancer en premier : ${nom}, ${argent(soldeFacture(premiere), 0)} en retard de ${retard} jour${retard > 1 ? "s" : ""}`);
  else morceaux.push(`Aucune facture en retard. Prochaine échéance : ${nom}, ${argent(soldeFacture(premiere), 0)} le ${DATE.format(echeanceFacture(premiere))}`);
  if (r.retour.n) morceaux.push(`${r.retour.n} retour${r.retour.n > 1 ? "s" : ""} à remettre au client`);
  return `${morceaux.join(" · ")}.`;
}

// « 21 oct. », avec l'année si elle est loin (un an de retard, un vieux dossier)
const COURTE = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", timeZone: "America/Toronto" });
export function dateFacture(date, maintenant = new Date()) {
  const texte = COURTE.format(new Date(date)).replace(/^1(?=\s)/, "1er");
  return Math.abs(new Date(maintenant) - new Date(date)) > 330 * JOUR ? `${texte} ${cleJourQuebec(date).slice(0, 4)}` : texte;
}

// « aujourd'hui », « hier », « il y a 12 jours »
export function ageLisible(jours) {
  if (jours === 0) return "aujourd'hui";
  if (jours === 1) return "hier";
  return `il y a ${jours} jours`;
}

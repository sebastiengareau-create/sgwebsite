// Visuel de l'onglet Factures (Bons de commande / Factures,
// /secretaire/factures), sans base de données : l'état de chaque facture,
// l'âge des impayées par tranche (0 à 30 jours, 31 à 60, 61 à 90, plus de
// 90 — l'échéancier de l'en-tête, app/secretaire/factures/
// EcheancierFactures.js), le choix Impayées / Payées / Annulées / Toutes
// avec ses sous-filtres, et la phrase. Vérifié par npm run test:garage.

import { argent } from "./format";
import { numeroCourt } from "./bonsVisuel";
import { cleMoisQuebec } from "./regroupementDates";

const JOUR = 86400000;
export const RETARD_JOURS = 30; // impayée depuis plus longtemps : en retard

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
  A_PAYER: { vue: "IMPAYEE", court: "À payer", libelle: `Impayée depuis ${RETARD_JOURS} jours ou moins`, couleur: "#d08a12", icone: "🧾" },
  RETARD: { vue: "IMPAYEE", court: "En retard", libelle: `Impayée depuis plus de ${RETARD_JOURS} jours`, couleur: "#d64545", icone: "⏰" },
  RETOUR: { vue: "IMPAYEE", court: "À remettre", libelle: "Facture de retour : le montant est à remettre au client, depuis le bon", couleur: "#7c5cc4", icone: "↩" },
  PAYEE: { vue: "PAYEE", court: "Payée", libelle: "Payée au complet", couleur: "#2f9e57", icone: "✅" },
  ANNULEE: { vue: "ANNULEE", court: "Annulée", libelle: "Facture annulée", couleur: "#8a8f98", icone: "✕" },
};

// Les quatre vues du sélecteur, et les sous-filtres de chacune
export const VUES_FACTURES = {
  IMPAYEE: { libelle: "Impayées", icone: "🧾", couleur: "#d08a12", filtres: [...ORDRE_TRANCHES, "PARTIEL", "RETOUR"] },
  PAYEE: { libelle: "Payées", icone: "✅", couleur: "#2f9e57", filtres: [] },
  ANNULEE: { libelle: "Annulées", icone: "✕", couleur: "#8a8f98", filtres: [] },
  TOUTES: { libelle: "Toutes", icone: "📋", couleur: null, filtres: [] },
};
export const FILTRE_PARTIEL = { court: "Paiement partiel", libelle: "Une partie est déjà payée, il reste un solde", couleur: "#3b74c9", icone: "½" };

export const joursDepuis = (date, maintenant = new Date()) => Math.max(0, Math.floor((new Date(maintenant) - new Date(date)) / JOUR));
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

// Couleur d'une carte : celle de sa tranche si elle est impayée
export function couleurFacture(f, maintenant = new Date()) {
  const etat = etatFacture(f, maintenant);
  if (etat === "A_PAYER" || etat === "RETARD") return TRANCHES_AGE[trancheAge(joursDepuis(f.dateEmission, maintenant))].couleur;
  return ETATS_FACTURE[etat].couleur;
}

// Sous-filtre d'une impayée : tranche d'âge, PARTIEL ou RETOUR
export function correspondFiltre(f, filtre, maintenant = new Date()) {
  if (!filtre) return true;
  if (filtre === "RETOUR") return estRetour(f);
  if (filtre === "PARTIEL") return estPartielle(f);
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

const r2 = (n) => Math.round(n * 100) / 100;

// Chiffres de l'en-tête et du sélecteur. factures : celles de la page
// (toutes les impayées, et toutes celles de ce mois) ; moisAnciens : le
// résumé des mois passés par statut ({ cle, statuts: { PAYEE: { nombre,
// total } } }, lib/listeFactures.js) — les impayées des mois passés y sont
// aussi, d'où leur compte tiré de la page seulement ; encaisse : paiements
// reçus ce mois-ci ; moisPayees : factures émises ce mois-ci et payées
export function resumeFactures(factures, moisAnciens = [], { encaisse = 0, maintenant = new Date() } = {}) {
  const moisCourant = cleMoisQuebec(maintenant);
  const r = {
    IMPAYEE: { n: 0, total: 0 }, PAYEE: { n: 0, total: 0 }, ANNULEE: { n: 0, total: 0 }, TOUTES: { n: 0, total: 0 },
    tranches: Object.fromEntries(ORDRE_TRANCHES.map((t) => [t, { n: 0, total: 0 }])),
    retard: { n: 0, total: 0 }, partiel: 0, retour: { n: 0, total: 0 },
    moisCourant: { n: 0, total: 0 }, moisPayees: 0, encaisse: r2(encaisse),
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
      if (f.statut === "PAYEE") r.moisPayees += 1;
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

const MOIS = new Intl.DateTimeFormat("fr-CA", { month: "long", timeZone: "America/Toronto" });

// Phrase de l'en-tête
export function phraseFactures(r, maintenant = new Date()) {
  const mois = MOIS.format(new Date(maintenant));
  const morceaux = [];
  const aPayer = r.IMPAYEE.n - r.retour.n;
  if (aPayer > 0) {
    morceaux.push(`${aPayer} facture${aPayer > 1 ? "s" : ""} à encaisser (${argent(r.IMPAYEE.total, 0)})${r.retard.n ? `, dont ${r.retard.n} en retard de plus de ${RETARD_JOURS} jours (${argent(r.retard.total, 0)})` : ""}`);
  } else {
    morceaux.push("Toutes les factures sont payées");
  }
  if (r.retour.n) morceaux.push(`${r.retour.n} retour${r.retour.n > 1 ? "s" : ""} à remettre au client`);
  if (r.encaisse > 0.005) morceaux.push(`${argent(r.encaisse, 0)} encaissés en ${mois}`);
  else if (r.moisCourant.n) morceaux.push(`${argent(r.moisCourant.total, 0)} facturés en ${mois}`);
  return `${morceaux.join(" · ")}.`;
}

// Fiches de l'échéancier de l'en-tête : les impayées (sans les retours)
// par tranche, les plus anciennes d'abord :
// { J30: [{ id, bonId, court, client, solde, jours, partiel, texte }], … }
export function fichesEcheancier(factures, maintenant = new Date(), nomClient = (f) => f.client || "") {
  const out = Object.fromEntries(ORDRE_TRANCHES.map((t) => [t, []]));
  const impayees = factures.filter((f) => f.statut === "IMPAYEE" && !estRetour(f))
    .sort((a, b) => new Date(a.dateEmission) - new Date(b.dateEmission));
  for (const f of impayees) {
    const jours = joursDepuis(f.dateEmission, maintenant);
    const client = String(nomClient(f) || "").trim();
    const solde = Math.max(0, soldeFacture(f));
    const partiel = estPartielle(f);
    out[trancheAge(jours)].push({
      id: f.id, bonId: f.bon?.id || null, court: numeroCourt(f.numero), client: client.split(/\s+/)[0] || "", solde, jours, partiel,
      texte: [`Facture ${f.numero}`, client, `solde ${argent(solde)}`, jours === 0 ? "émise aujourd'hui" : `émise il y a ${jours} jour${jours > 1 ? "s" : ""}`, partiel ? "paiement partiel" : ""].filter(Boolean).join(" · "),
    });
  }
  return out;
}

// « aujourd'hui », « hier », « il y a 12 jours »
export function ageLisible(jours) {
  if (jours === 0) return "aujourd'hui";
  if (jours === 1) return "hier";
  return `il y a ${jours} jours`;
}

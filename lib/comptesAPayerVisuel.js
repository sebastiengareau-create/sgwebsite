// Visuel des Comptes à payer (/gerant/comptabilite/comptes-a-payer), sans
// base de données : l'échéance de chaque facture de fournisseur impayée par
// tranche (en retard, d'ici 7 jours, d'ici 30 jours, plus tard ou sans
// échéance — le casier à courrier de l'en-tête,
// app/gerant/comptabilite/comptes-a-payer/CasierAPayer.js), le choix
// À payer / Payées / Toutes, le solde dû par fournisseur et la phrase.
// Vérifié par npm run test:comptabilite.

import { argent } from "./format";

const JOUR_QC = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" });
const jourQuebec = (d) => JOUR_QC.format(new Date(d));

// Jours avant l'échéance, en journées civiles du Québec (négatif : en
// retard) ; null sans échéance — comme joursAvantEcheance (lib/echeance.js)
export function joursAvant(dateEcheance, maintenant = new Date()) {
  if (!dateEcheance) return null;
  const echeance = new Date(`${jourQuebec(dateEcheance)}T12:00:00Z`);
  const aujourdhui = new Date(`${jourQuebec(maintenant)}T12:00:00Z`);
  return Math.round((echeance - aujourdhui) / 86400000);
}

// Tranches d'échéance des factures impayées
export const TRANCHES_ECHEANCE = {
  RETARD: { court: "En retard", libelle: "Échéance passée", couleur: "#d64545", icone: "⏰" },
  SEMAINE: { court: "D'ici 7 jours", bref: "7 jours", libelle: "Due aujourd'hui ou dans les 7 prochains jours", couleur: "#d08a12", icone: "📅" },
  MOIS: { court: "D'ici 30 jours", bref: "30 jours", libelle: "Due dans 8 à 30 jours", couleur: "#3b74c9", icone: "🗓️" },
  PLUS_TARD: { court: "Plus tard", libelle: "Due dans plus de 30 jours, ou sans échéance", couleur: "#7c838c", icone: "📥" },
};
export const ORDRE_ECHEANCES = ["RETARD", "SEMAINE", "MOIS", "PLUS_TARD"];
export const COULEUR_PAYEE = "#2f9e57";

// Les vues du sélecteur
export const VUES_DEPENSES = {
  IMPAYEE: { libelle: "À payer", icone: "🧾", couleur: "#d08a12" },
  PAYEE: { libelle: "Payées", icone: "✅", couleur: COULEUR_PAYEE },
  TOUTES: { libelle: "Toutes", icone: "📋", couleur: null },
};

// Factures créées par un module relié à la comptabilité : elles se
// modifient dans ce module, seul leur paiement se fait ici
export const ORIGINES_DEPENSE = {
  IMMO_DEPENSE: { libelle: "Immobilier", de: "l'Immobilier", icone: "🏢" },
  IMMO_REPARATION: { libelle: "Immobilier", de: "l'Immobilier", icone: "🏢" },
  COPRO_TRAVAIL: { libelle: "Copropriété", de: "la Copropriété", icone: "🏙️" },
  COPRO_DEPENSE: { libelle: "Copropriété", de: "la Copropriété", icone: "🏙️" },
  ELEVAGE_ACHAT: { libelle: "Élevage", de: "l'Élevage", icone: "🐄" },
  ELEVAGE_FRAIS: { libelle: "Élevage", de: "l'Élevage", icone: "🐄" },
  ELEVAGE_ABATTAGE: { libelle: "Élevage", de: "l'Élevage", icone: "🐄" },
  ABO_DEPENSE: { libelle: "Abonnements", de: "la section Abonnements", icone: "🔁" },
};

export function trancheJours(jours) {
  if (jours === null || jours === undefined) return "PLUS_TARD";
  if (jours < 0) return "RETARD";
  if (jours <= 7) return "SEMAINE";
  if (jours <= 30) return "MOIS";
  return "PLUS_TARD";
}

// Tranche d'une facture impayée ; null si elle est payée
export const trancheDepense = (d, maintenant = new Date()) => (d.statut === "IMPAYEE" ? trancheJours(joursAvant(d.dateEcheance, maintenant)) : null);

// Couleur d'une carte : sa tranche, ou le vert des payées
export const couleurDepense = (d, maintenant = new Date()) => (d.statut === "IMPAYEE" ? TRANCHES_ECHEANCE[trancheDepense(d, maintenant)].couleur : COULEUR_PAYEE);

// La plus urgente d'abord : échéance, puis date de facture ; sans échéance
// après celles qui en ont une
export function trierParUrgence(a, b) {
  const ea = a.dateEcheance ? new Date(a.dateEcheance).getTime() : Infinity;
  const eb = b.dateEcheance ? new Date(b.dateEcheance).getTime() : Infinity;
  if (ea !== eb) return ea - eb;
  return new Date(a.dateFacture) - new Date(b.dateFacture);
}

// Filtre de la liste : vue (IMPAYEE, PAYEE, TOUTES), tranche d'échéance et
// fournisseur ; impayées les plus urgentes d'abord, payées les plus
// récentes d'abord
export function filtrerDepenses(liste, { vue = "IMPAYEE", tranche = "", fournisseurId = null } = {}, maintenant = new Date()) {
  const date = (d) => new Date(d.datePaiement || d.dateFacture).getTime();
  return liste
    .filter((d) => (vue === "TOUTES" || d.statut === vue)
      && (!tranche || trancheDepense(d, maintenant) === tranche)
      && (!fournisseurId || d.fournisseurId === fournisseurId))
    .sort((a, b) => (a.statut === "IMPAYEE") === (b.statut === "IMPAYEE")
      ? (a.statut === "IMPAYEE" ? trierParUrgence(a, b) : date(b) - date(a))
      : a.statut === "IMPAYEE" ? -1 : 1);
}

// Groupes de la liste : une tranche par groupe pour les impayées (la plus
// urgente d'abord), puis les payées : [{ cle, libelle, couleur, elements, total }]
export function groupesDepenses(liste, maintenant = new Date()) {
  const groupes = ORDRE_ECHEANCES.map((cle) => {
    const elements = liste.filter((d) => trancheDepense(d, maintenant) === cle);
    return { cle, libelle: TRANCHES_ECHEANCE[cle].court, couleur: TRANCHES_ECHEANCE[cle].couleur, elements };
  });
  groupes.push({ cle: "PAYEE", libelle: "Payées", couleur: COULEUR_PAYEE, elements: liste.filter((d) => d.statut !== "IMPAYEE") });
  return groupes
    .filter((g) => g.elements.length > 0)
    .map((g) => ({ ...g, total: Math.round(g.elements.reduce((s, d) => s + d.montant, 0) * 100) / 100 }));
}

const r2 = (n) => Math.round(n * 100) / 100;

// Chiffres de l'en-tête et du sélecteur. depenses : toutes les impayées et
// les dernières payées ; payees : { n, total } de toutes les payées ;
// payeMois : { n, total } des factures payées ce mois-ci
export function resumeComptesAPayer(depenses, { payees = null, payeMois = { n: 0, total: 0 }, maintenant = new Date() } = {}) {
  const r = {
    IMPAYEE: { n: 0, total: 0 }, PAYEE: { n: 0, total: 0 }, TOUTES: { n: 0, total: 0 },
    tranches: Object.fromEntries(ORDRE_ECHEANCES.map((t) => [t, { n: 0, total: 0 }])),
    fournisseurs: 0, payeMois: { n: payeMois.n || 0, total: r2(payeMois.total || 0) },
  };
  const fournisseurs = new Set();
  for (const d of depenses) {
    if (d.statut === "IMPAYEE") {
      r.IMPAYEE.n += 1;
      r.IMPAYEE.total += d.montant;
      const t = trancheDepense(d, maintenant);
      r.tranches[t].n += 1;
      r.tranches[t].total += d.montant;
      fournisseurs.add(d.fournisseurId);
    } else if (!payees) {
      r.PAYEE.n += 1;
      r.PAYEE.total += d.montant;
    }
  }
  if (payees) r.PAYEE = { n: payees.n || 0, total: payees.total || 0 };
  r.TOUTES = { n: r.IMPAYEE.n + r.PAYEE.n, total: r.IMPAYEE.total + r.PAYEE.total };
  r.fournisseurs = fournisseurs.size;
  for (const k of ["IMPAYEE", "PAYEE", "TOUTES"]) r[k].total = r2(r[k].total);
  for (const t of ORDRE_ECHEANCES) r.tranches[t].total = r2(r.tranches[t].total);
  return r;
}

const MOIS = new Intl.DateTimeFormat("fr-CA", { month: "long", timeZone: "America/Toronto" });
const factures = (n) => `${n} facture${n > 1 ? "s" : ""}`;

// Phrase de l'en-tête
export function phraseComptesAPayer(r, maintenant = new Date()) {
  const mois = MOIS.format(new Date(maintenant));
  const morceaux = [];
  if (r.IMPAYEE.n) {
    const retard = r.tranches.RETARD;
    morceaux.push(`${factures(r.IMPAYEE.n)} à payer à ${r.fournisseurs} fournisseur${r.fournisseurs > 1 ? "s" : ""} (${argent(r.IMPAYEE.total, 0)})${retard.n ? `, dont ${retard.n} en retard (${argent(retard.total, 0)})` : ""}`);
    if (r.tranches.SEMAINE.n) morceaux.push(`${argent(r.tranches.SEMAINE.total, 0)} à payer d'ici 7 jours`);
  } else {
    morceaux.push("Rien à payer : tous les fournisseurs sont à jour");
  }
  if (r.payeMois.total > 0.005) morceaux.push(`${argent(r.payeMois.total, 0)} payés en ${mois}`);
  return `${morceaux.join(" · ")}.`;
}

// Enveloppes du casier de l'en-tête : les impayées par tranche, les plus
// urgentes d'abord : { RETARD: [{ id, fournisseurId, fournisseur, montant,
// jours, texte }], … }
export function enveloppesCasier(depenses, maintenant = new Date()) {
  const out = Object.fromEntries(ORDRE_ECHEANCES.map((t) => [t, []]));
  for (const d of depenses.filter((x) => x.statut === "IMPAYEE").sort(trierParUrgence)) {
    const jours = joursAvant(d.dateEcheance, maintenant);
    const nom = String(d.fournisseur?.nom || "").trim();
    const quand = jours === null ? "sans échéance" : jours < 0 ? `en retard de ${-jours} jour${jours < -1 ? "s" : ""}` : jours === 0 ? "due aujourd'hui" : `due dans ${jours} jour${jours > 1 ? "s" : ""}`;
    out[trancheJours(jours)].push({
      id: d.id, fournisseurId: d.fournisseurId, fournisseur: nom, montant: d.montant, jours,
      texte: [nom, argent(d.montant), quand, d.description].filter(Boolean).join(" · "),
    });
  }
  return out;
}

// Solde dû par fournisseur, le plus gros d'abord :
// [{ id, nom, total, nombre, enRetard, nbEnRetard }]
export function soldesParFournisseur(depenses, maintenant = new Date()) {
  const parFournisseur = new Map();
  for (const d of depenses) {
    if (d.statut !== "IMPAYEE") continue;
    const f = parFournisseur.get(d.fournisseurId) || { id: d.fournisseurId, nom: d.fournisseur?.nom || "", total: 0, nombre: 0, enRetard: 0, nbEnRetard: 0 };
    f.total += d.montant;
    f.nombre += 1;
    if (trancheDepense(d, maintenant) === "RETARD") {
      f.enRetard += d.montant;
      f.nbEnRetard += 1;
    }
    parFournisseur.set(d.fournisseurId, f);
  }
  return [...parFournisseur.values()]
    .map((f) => ({ ...f, total: r2(f.total), enRetard: r2(f.enRetard) }))
    .sort((a, b) => b.total - a.total || a.nom.localeCompare(b.nom, "fr"));
}

// « En retard de 5 j », « Due aujourd'hui », « Due dans 3 j », « Due le 12 déc. », « Sans échéance »
const DATE_COURTE = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", timeZone: "America/Toronto" });
export function texteEcheance(d, maintenant = new Date()) {
  if (d.statut !== "IMPAYEE") return "Payée";
  const jours = joursAvant(d.dateEcheance, maintenant);
  if (jours === null) return "Sans échéance";
  if (jours < 0) return `En retard de ${-jours} j`;
  if (jours === 0) return "Due aujourd'hui";
  if (jours <= 7) return `Due dans ${jours} j`;
  return `Due le ${DATE_COURTE.format(new Date(d.dateEcheance))}`;
}

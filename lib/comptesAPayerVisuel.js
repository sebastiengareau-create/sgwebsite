// Visuel des Comptes à payer (/gerant/comptabilite/comptes-a-payer), sans
// base de données : l'échéance de chaque facture de fournisseur impayée par
// tranche (en retard, d'ici 7 jours, d'ici 30 jours, plus tard ou sans
// échéance — les colonnes du tableau), le solde dû par fournisseur, ce qui est
// écrit sur les cartes et la phrase. Vérifié par npm run test:comptabilite.

import { jourBon, noms, pluriel } from "./bonsVisuel";
import { dateFacture } from "./facturesVisuel";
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

// Tranches d'échéance des factures impayées. classe : sa pastille
// (.facture-statut, globals.css)
export const TRANCHES_ECHEANCE = {
  RETARD: { court: "En retard", libelle: "Échéance passée", couleur: "#d64545", icone: "cloche", classe: "retard" },
  SEMAINE: { court: "D'ici 7 jours", bref: "7 jours", libelle: "Due aujourd'hui ou dans les 7 prochains jours", couleur: "#c98a0c", icone: "horloge", classe: "attente" },
  MOIS: { court: "D'ici 30 jours", bref: "30 jours", libelle: "Due dans 8 à 30 jours", couleur: "#3b74c9", icone: "calendrier", classe: "retour" },
  PLUS_TARD: { court: "Plus tard", libelle: "Due dans plus de 30 jours, ou sans échéance", couleur: "#7c838c", icone: "document", classe: "annulee" },
};
export const ORDRE_ECHEANCES = ["RETARD", "SEMAINE", "MOIS", "PLUS_TARD"];
export const PAYEE = { court: "Payée", couleur: "#2f8f4f", icone: "crochet", classe: "payee" };
export const MAX_COLONNE = 12; // cartes par colonne ; les autres dans la liste
export const MAX_FICHIERS = 10; // photos ou PDF gardés par facture (lib/fichiersDepense.js)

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

// La plus urgente d'abord : échéance, puis date de facture ; sans échéance
// après celles qui en ont une
export function trierParUrgence(a, b) {
  const ea = a.dateEcheance ? new Date(a.dateEcheance).getTime() : Infinity;
  const eb = b.dateEcheance ? new Date(b.dateEcheance).getTime() : Infinity;
  if (ea !== eb) return ea - eb;
  return new Date(a.dateFacture) - new Date(b.dateFacture);
}

// La facture impayée dont l'échéance vient ensuite (aujourd'hui ou plus
// tard) : la date du calendrier du bandeau ; null s'il n'y en a pas
export function prochaineEcheance(depenses, maintenant = new Date()) {
  return depenses
    .filter((d) => d.statut === "IMPAYEE" && d.dateEcheance && joursAvant(d.dateEcheance, maintenant) >= 0)
    .sort(trierParUrgence)[0] || null;
}

// Factures impayées par tranche, la plus urgente d'abord :
// [{ cle, elements, total }], sans les tranches vides
export function groupesDepenses(impayees, maintenant = new Date()) {
  const triees = [...impayees].sort(trierParUrgence);
  return ORDRE_ECHEANCES
    .map((cle) => ({ cle, elements: triees.filter((d) => trancheDepense(d, maintenant) === cle) }))
    .filter((g) => g.elements.length > 0)
    .map((g) => ({ ...g, total: totalDepenses(g.elements) }));
}

const r2 = (n) => Math.round(n * 100) / 100;
export const totalDepenses = (liste) => r2(liste.reduce((s, d) => s + d.montant, 0));

// Chiffres des cartes, d'après les factures impayées :
// { n, total, tranches: { RETARD: { n, total }, … } }
export function resumeComptesAPayer(impayees, maintenant = new Date()) {
  const de = (liste) => ({ n: liste.length, total: totalDepenses(liste) });
  return { ...de(impayees), tranches: Object.fromEntries(ORDRE_ECHEANCES.map((t) => [t, de(impayees.filter((d) => trancheDepense(d, maintenant) === t))])) };
}

// Phrase de l'en-tête : ce qui est en retard et chez qui, puis ce qui vient.
// aucune : pas une seule dépense encore, payée ou non
export function phraseComptesAPayer(impayees, { aucune = false, maintenant = new Date() } = {}) {
  if (aucune) return "Aucune dépense encore : ajoute la première facture d'un fournisseur.";
  if (!impayees.length) return "Rien à payer : tous les fournisseurs sont à jour.";
  const triees = [...impayees].sort(trierParUrgence);
  const de = (t) => triees.filter((d) => trancheDepense(d, maintenant) === t);
  const chez = (liste) => noms([...new Set(liste.map((d) => d.fournisseur.nom))]);
  const retard = de("RETARD"), semaine = de("SEMAINE");
  if (retard.length) {
    return `${pluriel(retard.length, "facture")} en retard, ${argent(totalDepenses(retard), 0)} : ${finPhrase(chez(retard))}${semaine.length ? ` ${argent(totalDepenses(semaine), 0)} de plus d'ici 7 jours.` : ""}`;
  }
  if (semaine.length) return `Rien en retard. ${argent(totalDepenses(semaine), 0)} à payer d'ici 7 jours : ${finPhrase(chez(semaine))}`;
  const [d] = triees;
  return `Rien en retard ni à payer d'ici 7 jours. ${d.dateEcheance ? `Ensuite : ${d.fournisseur.nom}, ${argent(d.montant, 0)}, ${finPhrase(`le ${jourBon(d.dateEcheance)}`)}` : `${pluriel(triees.length, "facture")} sans échéance.`}`;
}
// Un mois ou un nom abrégé a déjà son point : jamais « le 15 déc.. »
const finPhrase = (texte) => (texte.endsWith(".") ? texte : `${texte}.`);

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

// Au tampon des enveloppes du bandeau : « Retard · 5 j », « Due aujourd'hui »,
// « Due dans 3 j », « Due le 12 déc. », « Sans échéance »
export function texteEcheance(d, maintenant = new Date()) {
  const jours = joursAvant(d.dateEcheance, maintenant);
  if (jours === null) return "Sans échéance";
  if (jours < 0) return `Retard · ${-jours} j`;
  if (jours === 0) return "Due aujourd'hui";
  return jours <= 7 ? `Due dans ${jours} j` : `Due le ${jourBon(d.dateEcheance)}`;
}

// Au bas d'une carte : { texte, alerte } — « depuis 6 jours », « demain »,
// « dans 5 jours », « le 10 janv. »
export function quandDue(d, maintenant = new Date()) {
  const jours = joursAvant(d.dateEcheance, maintenant);
  if (jours === null) return { texte: "sans échéance", alerte: null };
  if (jours < 0) return { texte: `depuis ${pluriel(-jours, "jour")}`, alerte: "danger" };
  if (jours > 7) return { texte: `le ${jourBon(d.dateEcheance)}`, alerte: null };
  return { texte: jours === 0 ? "aujourd'hui" : jours === 1 ? "demain" : `dans ${jours} jours`, alerte: "attention" };
}

// Pastille d'une rangée de la liste, à côté de la date : « 6 j de retard »,
// « Demain », « Dans 17 jours »
export function resteCourt(d, maintenant = new Date()) {
  const jours = joursAvant(d.dateEcheance, maintenant);
  if (jours === null) return "Sans échéance";
  if (jours < 0) return `${-jours} j de retard`;
  return jours === 0 ? "Aujourd'hui" : jours === 1 ? "Demain" : `Dans ${jours} jours`;
}

// Pastille de l'aperçu : « 6 jours de retard », « Dans 2 jours », « Payée »
export function etatDepense(d, maintenant = new Date()) {
  if (d.statut !== "IMPAYEE") return { ...PAYEE, texte: PAYEE.court };
  const jours = joursAvant(d.dateEcheance, maintenant);
  const texte = jours === null ? "Sans échéance" : jours < 0 ? `${pluriel(-jours, "jour")} de retard`
    : jours === 0 ? "Due aujourd'hui" : jours === 1 ? "Due demain" : jours <= 7 ? `Dans ${jours} jours` : `Due le ${jourBon(d.dateEcheance)}`;
  return { ...TRANCHES_ECHEANCE[trancheJours(jours)], texte };
}

// La barre du temps, de la date de la facture à son échéance (ou à
// aujourd'hui, ou au jour du paiement, s'il est passé) : { part (%) parcourue,
// limite (%) : où tombe l'échéance quand elle est dépassée, ecart : jours de
// retard, ou d'avance s'il est négatif }. null sans échéance
export function delaiPaiement(d, maintenant = new Date()) {
  if (!d.dateEcheance) return null;
  const fin = d.statut === "IMPAYEE" ? maintenant : d.datePaiement || maintenant;
  const total = joursAvant(d.dateEcheance, d.dateFacture);
  const ecart = 0 - joursAvant(d.dateEcheance, fin);
  const borne = (n) => Math.min(100, Math.max(0, Math.round(n)));
  if (ecart > 0) return { part: 100, limite: borne((Math.max(0, total) / (Math.max(0, total) + ecart)) * 100), ecart };
  return { part: d.statut === "IMPAYEE" ? borne(Math.max(4, ((total + ecart) / Math.max(1, total)) * 100)) : 100, limite: null, ecart };
}

// Sous la barre du temps : « Due le 18 déc., 6 jours de retard », « Due le
// 26 déc., demain », « Payée le 20 déc., 3 jours en retard »
export function texteDelai(d, maintenant = new Date()) {
  const delai = delaiPaiement(d, maintenant);
  const jours = delai ? Math.abs(delai.ecart) : 0;
  if (d.statut !== "IMPAYEE") return `Payée${d.datePaiement ? ` le ${dateFacture(d.datePaiement, maintenant)}` : ""}${delai?.ecart > 0 ? `, ${pluriel(jours, "jour")} en retard` : ""}`;
  if (!delai) return "Sans échéance";
  const suite = delai.ecart > 0 ? `${pluriel(jours, "jour")} de retard` : jours === 0 ? "aujourd'hui" : jours === 1 ? "demain" : jours <= 31 ? `dans ${jours} jours` : "";
  return [`Due le ${dateFacture(d.dateEcheance, maintenant)}`, suite].filter(Boolean).join(", ");
}

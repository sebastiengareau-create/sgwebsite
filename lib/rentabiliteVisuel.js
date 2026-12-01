// Visuel de « Rentabilité par période » (module Productivité,
// /gerant/rapports/rentabilite), sans base de données : les totaux de
// l'équipe, le niveau de rentabilité, les balances de l'en-tête
// (app/gerant/rapports/rentabilite/BalancesRentabilite.js — le revenu d'un
// côté, le coût de l'autre), les périodes rapides et la phrase.
// Vérifié par npm run test:garage.
//
// Rappel des règles du rapport (page.js) : revenu = heures sur les bons au
// taux réel de la facture, ou au taux client tant que le bon n'est pas
// facturé ; coût = heures réelles (horaire des jours poinçonnés, ou heures
// entrées dans Productivité) × coût horaire du garage ; marge = revenu −
// coût ; rentabilité = marge ÷ revenu.

import { argent } from "./format";

// Niveaux de rentabilité (marge ÷ revenu)
export const NIVEAUX_RENTABILITE = {
  BON: { libelle: "Rentable", couleur: "#2f9e57" }, // 20 % et plus
  MOYEN: { libelle: "Juste", couleur: "#c9a227" }, // de 0 à 20 %
  PERTE: { libelle: "À perte", couleur: "#d64545" }, // sous 0 %
  AUCUN: { libelle: "Sans revenu", couleur: "#8a8f98" },
};
export const niveauRentabilite = (taux) => (taux === null || taux === undefined ? "AUCUN" : taux >= 20 ? "BON" : taux >= 0 ? "MOYEN" : "PERTE");
export const tauxMarge = (marge, revenu) => (revenu > 0 ? (marge / revenu) * 100 : null);

const r2 = (n) => Math.round(n * 100) / 100;

// Totaux de l'équipe. donnees : [{ employe, revenuGenere, coutReel, marge,
// heuresPayees, heuresFacturables, heuresEstimees, heuresInternes, coutInternes }]
export function resumeRentabilite(donnees) {
  const somme = (cle) => donnees.reduce((s, d) => s + (d[cle] || 0), 0);
  const revenu = r2(somme("revenuGenere"));
  const cout = r2(somme("coutReel"));
  const marge = r2(revenu - cout);
  const heuresPayees = somme("heuresPayees");
  const heuresFacturables = somme("heuresFacturables");
  const taux = tauxMarge(marge, revenu);
  const meilleur = donnees.length ? donnees.reduce((m, d) => (d.marge > m.marge ? d : m)) : null;
  return {
    n: donnees.length, revenu, cout, marge, taux, niveau: niveauRentabilite(taux),
    heuresPayees, heuresFacturables, heuresInternes: somme("heuresInternes"), heuresEstimees: somme("heuresEstimees"),
    coutInternes: r2(somme("coutInternes")),
    // Part des heures payées passées sur des bons
    utilisation: heuresPayees > 0 ? Math.min(1, heuresFacturables / heuresPayees) : null,
    rentables: donnees.filter((d) => d.marge >= 0).length,
    meilleur: meilleur ? { id: meilleur.employe.id, nom: meilleur.employe.nom, marge: meilleur.marge } : null,
  };
}

const prenomDe = (nom) => String(nom || "").trim().split(/\s+/)[0] || "";
const INCLINAISON_MAX = 16; // degrés

// Balances de l'en-tête, dans l'ordre des données (la meilleure marge
// d'abord) : le plateau le plus lourd penche — revenu à gauche, coût à
// droite ; angle > 0 : le revenu l'emporte. Pièces et jetons : de 1 à 8,
// selon le plus grand montant de toute l'équipe.
export function balances(donnees) {
  const max = Math.max(1, ...donnees.flatMap((d) => [d.revenuGenere, d.coutReel]));
  const empile = (montant) => (montant > 0.005 ? Math.max(1, Math.round((montant / max) * 8)) : 0);
  return donnees.map((d) => {
    const lourd = Math.max(d.revenuGenere, d.coutReel, 1);
    const taux = tauxMarge(d.marge, d.revenuGenere);
    return {
      id: d.employe.id, nom: d.employe.nom, prenom: prenomDe(d.employe.nom), role: d.employe.role,
      revenu: d.revenuGenere, cout: d.coutReel, marge: d.marge, taux, niveau: niveauRentabilite(taux),
      angle: Math.round(((d.revenuGenere - d.coutReel) / lourd) * INCLINAISON_MAX * 10) / 10,
      pieces: empile(d.revenuGenere), jetons: empile(d.coutReel),
    };
  });
}

// Dates "YYYY-MM-DD" ancrées à midi UTC : jamais de recul d'un jour
const jour = (s) => new Date(`${s}T12:00:00Z`);
const versStr = (d) => d.toISOString().slice(0, 10);
const decaler = (s, n) => { const d = jour(s); d.setUTCDate(d.getUTCDate() + n); return versStr(d); };

// Périodes rapides, pour aujourd'hui ("YYYY-MM-DD", au Québec) :
// [{ cle, libelle, debut, fin }]
export function periodesRapides(aujourdhui) {
  const d = jour(aujourdhui);
  const lundi = decaler(aujourdhui, -((d.getUTCDay() + 6) % 7));
  const an = d.getUTCFullYear();
  const mois = d.getUTCMonth();
  const debutMois = versStr(new Date(Date.UTC(an, mois, 1, 12)));
  const debutMoisPasse = versStr(new Date(Date.UTC(an, mois - 1, 1, 12)));
  const finMoisPasse = decaler(debutMois, -1);
  const debutTrimestre = versStr(new Date(Date.UTC(an, mois - (mois % 3), 1, 12)));
  return [
    { cle: "semaine", libelle: "Cette semaine", debut: lundi, fin: aujourdhui },
    { cle: "mois", libelle: "Ce mois-ci", debut: debutMois, fin: aujourdhui },
    { cle: "mois-passe", libelle: "Le mois passé", debut: debutMoisPasse, fin: finMoisPasse },
    { cle: "trimestre", libelle: "Ce trimestre", debut: debutTrimestre, fin: aujourdhui },
    { cle: "annee", libelle: "Cette année", debut: `${an}-01-01`, fin: aujourdhui },
  ];
}

const JOUR_MOIS = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", timeZone: "UTC" });
const JOUR_MOIS_AN = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const premier = (texte) => texte.replace(/^1 /, "1er ");

// « Du 1er au 30 novembre 2026 », « Du 28 octobre au 3 novembre 2026 »,
// « Le 5 novembre 2026 »
export function periodeLisible(debut, fin) {
  const a = jour(debut);
  const b = jour(fin);
  if (debut === fin) return `Le ${premier(JOUR_MOIS_AN.format(a))}`;
  const memeAnnee = a.getUTCFullYear() === b.getUTCFullYear();
  const memeMois = memeAnnee && a.getUTCMonth() === b.getUTCMonth();
  const gauche = memeMois ? String(a.getUTCDate() === 1 ? "1er" : a.getUTCDate()) : premier(memeAnnee ? JOUR_MOIS.format(a) : JOUR_MOIS_AN.format(a));
  return `Du ${gauche} au ${premier(JOUR_MOIS_AN.format(b))}`;
}

const heures = (h) => {
  const H = Math.floor(h);
  const m = Math.round((h - H) * 60);
  return m === 60 ? `${H + 1}h00` : `${H}h${String(m).padStart(2, "0")}`;
};
export { heures as heuresLisibles };

// Phrase de l'en-tête
export function phraseRentabilite({ debut, fin, resume }) {
  const periode = periodeLisible(debut, fin);
  if (!resume.n) return `${periode} : aucune heure poinçonnée sur un bon.`;
  const morceaux = [
    `${resume.n} employé${resume.n > 1 ? "s" : ""} sur des bons`,
    `${argent(resume.revenu, 0)} de revenu pour ${argent(resume.cout, 0)} de coût`,
    resume.marge >= 0
      ? `marge de ${argent(resume.marge, 0)}${resume.taux !== null ? ` (${Math.round(resume.taux)} %)` : ""}`
      : `perte de ${argent(-resume.marge, 0)}`,
  ];
  return `${periode} : ${morceaux.join(" · ")}.`;
}

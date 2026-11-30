// Visuel du rapport journalier « Productivité par employés » (module
// Productivité, /gerant/rapports), sans base de données : les chiffres de
// chaque employé et de l'équipe — les mêmes calculs que le rapport —, la
// répartition de sa journée, les jauges du tableau de production de
// l'en-tête (app/gerant/rapports/TableauProduction.js) et la phrase.
// Vérifié par npm run test:garage.
//
// Rappel des règles du rapport :
//   - heures du jour d'un employé : ses heures réelles si le gérant les a
//     entrées, sinon les heures prévues de l'horaire ;
//   - présent : au moins un poinçon (bon ou tâche interne) ou des heures
//     réelles entrées — un absent ne coûte rien ;
//   - coût : heures du jour × coût horaire ; revenu : heures poinçonnées sur
//     les bons × taux client ; marge = revenu − coût ;
//   - ratio de présence : (heures sur les bons + tâches internes) ÷ heures
//     du jour — vert dès 90 %, ambre dès 75 %, rouge en dessous.

import { argent } from "./format";

export const COULEURS_RATIO = { BON: "#2f9e57", MOYEN: "#c9a227", FAIBLE: "#d64545", AUCUN: "#8a8f98" };
export const COULEURS_REPARTITION = { BONS: "#2f9e57", INTERNES: "#6b7280", NON_POINCONNE: "#e0a526" };

export const niveauRatio = (ratio) => (ratio == null ? "AUCUN" : ratio >= 90 ? "BON" : ratio >= 75 ? "MOYEN" : "FAIBLE");

// Chiffres d'un employé pour la journée.
// m : { employe, entrees, entreesInternes, heuresPoinconnees, heuresInternes, heuresReelles }
export function statsEmploye(m, { heuresAttendues = 8, coutHoraire = 0, tauxHoraireClient = 0 } = {}) {
  const absent = m.entrees.length === 0 && m.entreesInternes.length === 0 && m.heuresReelles === null;
  const heuresJour = m.heuresReelles ?? heuresAttendues;
  const bons = m.heuresPoinconnees;
  const internes = m.heuresInternes;
  const nonPoinconne = Math.max(0, heuresJour - bons - internes);
  const cout = absent ? 0 : heuresJour * coutHoraire;
  const revenu = bons * tauxHoraireClient;
  const ratio = !absent && heuresJour > 0 ? ((bons + internes) / heuresJour) * 100 : null;
  const auTravail = [...m.entrees, ...m.entreesInternes].some((e) => !e.fin);
  return {
    id: m.employe.id, nom: m.employe.nom, role: m.employe.role, absent, auTravail,
    heuresJour, bons, internes, nonPoinconne, cout, revenu, marge: revenu - cout,
    coutInternes: internes * coutHoraire, ratio, niveau: niveauRatio(ratio), heuresReelles: m.heuresReelles,
  };
}

// Répartition de la journée en pour cent : sur les bons, tâches internes,
// non poinçonné — sur le plus grand de la journée prévue et du temps poinçonné
export function repartitionJour(s) {
  const base = Math.max(s.heuresJour, s.bons + s.internes);
  if (!(base > 0)) return [];
  return [
    { cle: "BONS", heures: s.bons, pour: (s.bons / base) * 100 },
    { cle: "INTERNES", heures: s.internes, pour: (s.internes / base) * 100 },
    { cle: "NON_POINCONNE", heures: s.nonPoinconne, pour: (s.nonPoinconne / base) * 100 },
  ].filter((x) => x.heures > 0.005);
}

// Totaux de l'équipe (les mêmes que le rapport) et ratio de présence de
// l'équipe : heures sur les bons et internes ÷ heures du jour des présents
export function resumeEquipe(stats) {
  const presents = stats.filter((s) => !s.absent);
  const revenu = stats.reduce((t, s) => t + s.revenu, 0);
  const cout = presents.reduce((t, s) => t + s.cout, 0);
  const marge = revenu - cout;
  const heuresJour = presents.reduce((t, s) => t + s.heuresJour, 0);
  const travaillees = presents.reduce((t, s) => t + s.bons + s.internes, 0);
  const ratio = heuresJour > 0 ? (travaillees / heuresJour) * 100 : null;
  return {
    presents: presents.length, absents: stats.length - presents.length, auTravail: stats.filter((s) => s.auTravail).length,
    revenu, cout, marge, margePct: revenu > 0 ? (marge / revenu) * 100 : null,
    bons: stats.reduce((t, s) => t + s.bons, 0), internes: stats.reduce((t, s) => t + s.internes, 0),
    coutInternes: stats.reduce((t, s) => t + s.coutInternes, 0), ratio, niveau: niveauRatio(ratio),
  };
}

// « 7h30 », « 0h05 »
export function heuresMinutes(h) {
  const heures = Math.floor(h);
  const min = Math.round((h - heures) * 60);
  return min === 60 ? `${heures + 1}h00` : `${heures}h${String(min).padStart(2, "0")}`;
}

const JOUR_LONG = new Intl.DateTimeFormat("fr-CA", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
export const jourLisible = (dateStr) => {
  const t = JOUR_LONG.format(new Date(`${dateStr}T12:00:00Z`));
  return t.charAt(0).toUpperCase() + t.slice(1);
};

// Phrase de l'en-tête
export function phraseProductivite({ dateStr, resume, total, poinconsOublies = 0 }) {
  const jour = jourLisible(dateStr);
  if (resume.presents === 0) return `${jour} : personne n'a poinçonné${poinconsOublies ? ` · ${poinconsOublies} poinçon${poinconsOublies > 1 ? "s" : ""} oublié${poinconsOublies > 1 ? "s" : ""} à corriger` : ""}.`;
  const morceaux = [
    `${resume.presents} présent${resume.presents > 1 ? "s" : ""} sur ${total}`,
    `${heuresMinutes(resume.bons)} sur des bons${resume.ratio != null ? ` (présence à ${Math.round(resume.ratio)} %)` : ""}`,
    resume.margePct != null ? `marge de ${Math.round(resume.margePct)} % (${argent(resume.marge, 0)})` : `coût ${argent(resume.cout, 0)} sans revenu`,
  ];
  if (poinconsOublies) morceaux.push(`${poinconsOublies} poinçon${poinconsOublies > 1 ? "s" : ""} oublié${poinconsOublies > 1 ? "s" : ""}`);
  return `${jour} : ${morceaux.join(" · ")}.`;
}

// Indemnité de vacances selon l'ancienneté — Loi sur les normes du travail
// du Québec (art. 66 à 69, 74) :
// - moins de 3 ans de service continu à la fin de l'année de référence :
//   4 % du salaire brut de l'année de référence (2 semaines) ;
// - 3 ans ou plus : 6 % (3 semaines).
// L'année de référence va du 1er mai au 30 avril (art. 66) ; le droit se
// calcule au 30 avril qui la termine, et le taux vaut pour tout le salaire de
// cette année-là. Une paie accumule donc à 6 % dès le début de l'année de
// référence au bout de laquelle l'employé aura ses 3 ans.
//
// Le taux de la fiche d'employé reste un minimum : un employeur plus
// généreux (ex. 8 %) garde son taux ; sans date d'embauche, seul le taux de
// la fiche compte et la vérification du lot le signale (lib/checklistLot.js).
//
// Fonctions pures : testées par scripts/tester-paie.js.
const { dateQuebecStr } = require("./temps");

const TAUX_LEGAL = 4; // %
const TAUX_LEGAL_ANCIENNETE = 6; // %
const ANNEES_ANCIENNETE = 3;
const DEBUT_ANNEE_REFERENCE = "05-01"; // 1er mai (art. 66)

const estJour = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
// Date d'une paie (fin de période) : journée civile du Québec
const jour = (d) => (estJour(d) ? d : dateQuebecStr(new Date(d)));
// Date d'embauche : enregistrée à minuit UTC du jour saisi (date sans heure)
const jourEmbauche = (d) => (estJour(d) ? d : new Date(d).toISOString().slice(0, 10));

// Dernier jour (AAAA-MM-JJ) de l'année de référence qui contient cette date :
// le 30 avril qui suit (ou le jour même)
function finAnneeReference(date) {
  const j = jour(date);
  const annee = Number(j.slice(0, 4));
  return `${j.slice(5) >= DEBUT_ANNEE_REFERENCE ? annee + 1 : annee}-04-30`;
}

// Années complètes de service entre la date d'embauche et une date
function anneesService(dateEmbauche, date) {
  const debut = jourEmbauche(dateEmbauche);
  const fin = jour(date);
  let annees = Number(fin.slice(0, 4)) - Number(debut.slice(0, 4));
  if (fin.slice(5) < debut.slice(5)) annees -= 1;
  return Math.max(0, annees);
}

// Taux minimum de la loi pour une paie de cette période (date : fin de période)
function tauxVacancesLegal(dateEmbauche, date) {
  if (!dateEmbauche) return null;
  return anneesService(dateEmbauche, finAnneeReference(date)) >= ANNEES_ANCIENNETE ? TAUX_LEGAL_ANCIENNETE : TAUX_LEGAL;
}

// Taux appliqué à une paie : le plus élevé du taux de la fiche et du taux de
// la loi selon l'ancienneté → { taux, tauxFiche, tauxLegal, selonAnciennete }
function tauxVacancesApplique(employe, date) {
  const tauxFiche = Number(employe?.tauxVacances);
  const fiche = Number.isFinite(tauxFiche) ? tauxFiche : TAUX_LEGAL;
  const tauxLegal = tauxVacancesLegal(employe?.dateEmbauche, date);
  const taux = Math.max(fiche, tauxLegal ?? 0);
  return { taux, tauxFiche: fiche, tauxLegal, selonAnciennete: tauxLegal != null && tauxLegal > fiche };
}

// Date (AAAA-MM-JJ) à partir de laquelle l'employé accumule à 6 % : début de
// l'année de référence au bout de laquelle il aura ses 3 ans ; null sans date
function debutTauxAnciennete(dateEmbauche) {
  if (!dateEmbauche) return null;
  const e = jourEmbauche(dateEmbauche);
  const troisAns = `${Number(e.slice(0, 4)) + ANNEES_ANCIENNETE}${e.slice(4)}`;
  const fin = finAnneeReference(troisAns);
  return `${Number(fin.slice(0, 4)) - 1}-${DEBUT_ANNEE_REFERENCE}`;
}

module.exports = {
  TAUX_LEGAL, TAUX_LEGAL_ANCIENNETE, ANNEES_ANCIENNETE,
  finAnneeReference, anneesService, tauxVacancesLegal, tauxVacancesApplique, debutTauxAnciennete,
};

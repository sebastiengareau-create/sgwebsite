// Rémunération d'une paie pour son talon : le taux horaire ou le salaire
// fixe, retrouvés des montants enregistrés sur la paie — le brut y est
// heures × taux + heures supplémentaires × taux × 1,5 + jours fériés + boni
// (lib/paie.js), ou le salaire fixe de la période + boni pour un salarié.
// Exact pour toute paie, même ancienne, sans rien enregistrer de plus.
// Aucune dépendance serveur : vérifié par scripts/tester-paie.js.
const { MAJORATION_HEURES_SUP } = require("./heuresPaie");

const PERIODES_PAR_AN = { HEBDOMADAIRE: 52, BIHEBDOMADAIRE: 26, BIMENSUEL: 24, MENSUEL: 12 };
const arrondi = (n) => Math.round(n * 100) / 100;

// paie : { typePaie, vacancesForfaitaire, salaireBrut, boni, indemniteFeries,
// heuresTravaillees, heuresSupplementaires } ; employe : { typeRemuneration,
// salaireAnnuel, frequencePaie } (fiche actuelle, pour le salaire annuel)
// → { type: "HORAIRE", taux, lignes } | { type: "SALAIRE", montantFixe,
// salaireAnnuel, lignes } | { type: "VACANCES", lignes } ; lignes :
// [{ libelle, quantite?, taux?, montant }] dont la somme est le brut
function remunerationPaie(paie, employe = {}) {
  const brut = paie.salaireBrut || 0;
  if (paie.typePaie === "VACANCES") {
    return { type: "VACANCES", lignes: [{ libelle: paie.vacancesForfaitaire ? "Vacances versées en plus du salaire" : "Vacances versées", montant: arrondi(brut) }] };
  }
  const boni = paie.boni || 0;
  const feries = paie.indemniteFeries || 0;
  const heures = paie.heuresTravaillees || 0;
  const heuresSup = paie.heuresSupplementaires || 0;
  const base = arrondi(Math.max(0, brut - boni - feries));
  const extras = [
    ...(feries > 0 ? [{ libelle: "Jours fériés", montant: arrondi(feries) }] : []),
    ...(boni > 0 ? [{ libelle: "Boni", montant: arrondi(boni) }] : []),
  ];

  // Payé à l'heure : taux = (brut − fériés − boni) ÷ (heures + heures sup × 1,5)
  if (heures > 0 || heuresSup > 0) {
    const taux = arrondi(base / (heures + heuresSup * MAJORATION_HEURES_SUP));
    const montantSup = heures > 0 ? arrondi(heuresSup * taux * MAJORATION_HEURES_SUP) : base;
    return {
      type: "HORAIRE",
      taux,
      lignes: [
        // Les heures régulières prennent l'arrondi : la somme reste le brut
        ...(heures > 0 ? [{ libelle: "Heures régulières", quantite: heures, taux, montant: arrondi(base - (heuresSup > 0 ? montantSup : 0)) }] : []),
        ...(heuresSup > 0 ? [{ libelle: "Heures supplémentaires (taux et demi)", quantite: heuresSup, taux: arrondi(taux * MAJORATION_HEURES_SUP), montant: montantSup }] : []),
        ...extras,
      ],
    };
  }

  // Salaire fixe : le montant de la période ; le salaire annuel de la fiche
  // seulement s'il correspond encore à cette paie
  if (base > 0 || employe.typeRemuneration === "SALAIRE") {
    const periodes = PERIODES_PAR_AN[employe.frequencePaie] || 26;
    const salaireAnnuel = employe.salaireAnnuel && Math.abs(employe.salaireAnnuel / periodes - base) < 0.02 ? employe.salaireAnnuel : null;
    return { type: "SALAIRE", montantFixe: base, salaireAnnuel, lignes: [{ libelle: "Salaire fixe de la période", montant: base }, ...extras] };
  }
  return { type: null, lignes: extras };
}

module.exports = { remunerationPaie };

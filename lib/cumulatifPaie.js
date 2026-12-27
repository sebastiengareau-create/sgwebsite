// Cumulatifs de l'année imprimés sur un talon de paie — la seule règle, pour
// le talon d'une paie comme pour ceux d'un lot. L'année est celle du
// VERSEMENT, comme pour les maximums annuels (lib/paie.js) et les feuillets
// T4 et RL-1 (lib/feuilletsFiscaux.js) : une période finie en décembre et
// versée en janvier compte dans la nouvelle année. Le dernier talon de
// l'année donne ainsi les montants des feuillets.
const { prisma } = require("./prisma");
const { limitesMoisQuebec, dateQuebecStr } = require("./temps");
const { anneeQuebec } = require("./paie");
const { cumulRetenuesAnnee } = require("./retenuesPaie");

// Date de versement ; à défaut (ancienne paie), la fin de la période
const dateDuVersement = (paie) => paie.dateVersement || paie.periodeFin;

// Ordre des paies d'une année : jour du versement, puis fin de la période. Au
// jour près : une paie de lot est datée à midi, une paie seule à l'heure où
// elle a été confirmée.
const rang = (paie) => `${dateQuebecStr(dateDuVersement(paie))} ${dateQuebecStr(paie.periodeFin)}`;

// Paies VERSÉES de l'employé pendant l'année du versement de `paie`, jusqu'à
// celle-ci incluse (un brouillon ne compte pas encore, une paie corrigée ne
// compte plus) → { anneeCourante, cumulatif }, les props de TalonPaie
async function cumulatifTalon(paie) {
  const anneeCourante = anneeQuebec(dateDuVersement(paie));
  const debut = limitesMoisQuebec(anneeCourante, 1).debut;
  const fin = limitesMoisQuebec(anneeCourante, 12).fin;
  const paiesAnnee = await prisma.paie.findMany({
    where: {
      employeId: paie.employeId, statut: "VERSEE",
      OR: [{ dateVersement: { gte: debut, lte: fin } }, { dateVersement: null, periodeFin: { gte: debut, lte: fin } }],
    },
  });
  const paies = paiesAnnee.filter((p) => rang(p) <= rang(paie));

  const cumulatif = paies.reduce(
    (acc, p) => ({
      brut: acc.brut + p.salaireBrut,
      rrq: acc.rrq + p.rrqEmploye,
      rrq2: acc.rrq2 + p.rrq2Employe,
      rqap: acc.rqap + p.rqapEmploye,
      ae: acc.ae + p.aeEmploye,
      impotFederal: acc.impotFederal + p.impotFederal,
      impotQuebec: acc.impotQuebec + p.impotQuebec,
      net: acc.net + p.salaireNet,
      heures: acc.heures + p.heuresTravaillees,
    }),
    { brut: 0, rrq: 0, rrq2: 0, rqap: 0, ae: 0, impotFederal: 0, impotQuebec: 0, net: 0, heures: 0 }
  );
  cumulatif.retenues = cumulRetenuesAnnee(paies); // REER, assurance collective… par libellé
  return { anneeCourante, cumulatif };
}

module.exports = { cumulatifTalon };

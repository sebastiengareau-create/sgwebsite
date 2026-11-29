// Sommaires de fin d'année pour les feuillets T4 (ARC) et RL-1 (Revenu
// Québec) : les montants de chaque case, par employé, tirés des paies
// versées pendant l'année (selon la date de versement, comme l'exigent les
// deux gouvernements). Ce ne sont pas les formulaires officiels : on
// recopie ces montants dans les Formulaires Web T4 de l'ARC et le service de
// Revenu Québec, ou on les remet au comptable.
const { prisma } = require("./prisma");
const { limitesMoisQuebec } = require("./temps");
const { tauxPourAnnee } = require("./paie");

// Cases remplies à partir des paies — les autres restent vides
const CASES_T4 = [
  { cle: "revenus", t4: "14", libelle: "Revenus d'emploi" },
  { cle: "rrq", t4: "17", libelle: "Cotisations de l'employé au RRQ" },
  { cle: "rrq2", t4: "17A", libelle: "Deuxièmes cotisations de l'employé au RRQ" },
  { cle: "ae", t4: "18", libelle: "Cotisations de l'employé à l'AE" },
  { cle: "impotFederal", t4: "22", libelle: "Impôt sur le revenu retenu" },
  { cle: "gainsAssurablesAe", t4: "24", libelle: "Gains assurables d'AE" },
  { cle: "gainsPension", t4: "26", libelle: "Gains ouvrant droit à pension – RPC/RRQ" },
  { cle: "rqap", t4: "55", libelle: "Cotisations de l'employé au RPAP" },
  { cle: "salaireRqap", t4: "56", libelle: "Gains assurables du RPAP" },
];
const CASES_RL1 = [
  { cle: "revenus", rl1: "A", libelle: "Revenus d'emploi" },
  { cle: "rrq", rl1: "B.A", libelle: "Cotisation au RRQ" },
  { cle: "rrq2", rl1: "B.B", libelle: "Cotisation supplémentaire au RRQ (2e)" },
  { cle: "ae", rl1: "C", libelle: "Cotisation à l'assurance emploi" },
  { cle: "impotQuebec", rl1: "E", libelle: "Impôt du Québec retenu" },
  { cle: "gainsPension", rl1: "G", libelle: "Salaire admissible au RRQ" },
  { cle: "rqap", rl1: "H", libelle: "Cotisation au RQAP" },
  { cle: "salaireRqap", rl1: "I", libelle: "Salaire admissible au RQAP" },
];

const arrondir = (n) => Math.round(n * 100) / 100;

async function calculerFeuillets(annee) {
  // Maximums (RRQ, RQAP, AE) de l'année, pour les cases de gains
  // admissibles ; sans table pour cette année, ceux de l'année connue la
  // plus proche servent et l'écran le signale (anneeMaximums)
  const { RRQ, RQAP, AE, anneeTaux, tauxAJour, aConfirmer } = tauxPourAnnee(annee);
  // Seuls RRQ, RQAP et AE servent aux feuillets : à jour si ceux-là le sont
  const maximumsAJour = tauxAJour || (anneeTaux === Number(annee) && !["RRQ", "RQAP", "AE"].some((k) => aConfirmer?.[k]));
  const debut = limitesMoisQuebec(annee, 1).debut;
  const fin = limitesMoisQuebec(annee, 12).fin;
  // Date de versement ; à défaut (ancienne paie), la fin de la période
  const dansAnnee = { OR: [{ dateVersement: { gte: debut, lte: fin } }, { dateVersement: null, periodeFin: { gte: debut, lte: fin } }] };

  const [paies, nbBrouillons] = await Promise.all([
    prisma.paie.findMany({ where: { statut: "VERSEE", ...dansAnnee } }),
    prisma.paie.count({ where: { statut: "BROUILLON", ...dansAnnee } }),
  ]);
  const employes = await prisma.user.findMany({
    where: { id: { in: [...new Set(paies.map((p) => p.employeId))] } },
    omit: { nas: false },
  });

  const parEmploye = new Map();
  for (const p of paies) {
    const t = parEmploye.get(p.employeId) || { brut: 0, rrq: 0, rrq2: 0, rqap: 0, ae: 0, impotFederal: 0, impotQuebec: 0, rrqEmployeur: 0, rrq2Employeur: 0, rqapEmployeur: 0, aeEmployeur: 0, fss: 0, cnt: 0, cnesst: 0, nbPaies: 0 };
    t.brut += p.salaireBrut;
    t.rrq += p.rrqEmploye;
    t.rrq2 += p.rrq2Employe;
    t.rqap += p.rqapEmploye;
    t.ae += p.aeEmploye;
    t.impotFederal += p.impotFederal;
    t.impotQuebec += p.impotQuebec;
    t.rrqEmployeur += p.rrqEmployeur;
    t.rrq2Employeur += p.rrq2Employeur;
    t.rqapEmployeur += p.rqapEmployeur;
    t.aeEmployeur += p.aeEmployeur;
    t.fss += p.fssEmployeur;
    t.cnt += p.cntEmployeur;
    t.cnesst += p.cnesstEmployeur;
    t.nbPaies += 1;
    parEmploye.set(p.employeId, t);
  }

  const feuillets = employes
    .map((employe) => {
      const t = parEmploye.get(employe.id);
      const brut = arrondir(t.brut);
      const montants = {
        revenus: brut,
        rrq: arrondir(t.rrq),
        rrq2: arrondir(t.rrq2),
        ae: arrondir(t.ae),
        rqap: arrondir(t.rqap),
        impotFederal: arrondir(t.impotFederal),
        impotQuebec: arrondir(t.impotQuebec),
        // Gains admissibles : seulement si des cotisations ont été retenues,
        // plafonnés au maximum de l'année
        gainsAssurablesAe: t.ae > 0 ? Math.min(brut, AE.maxAssurable) : 0,
        gainsPension: t.rrq > 0 ? Math.min(brut, RRQ.maxGainsAdmissibles) : 0,
        salaireRqap: t.rqap > 0 ? Math.min(brut, RQAP.maxAssurable) : 0,
      };
      return {
        employe: {
          id: employe.id, nom: employe.nom, numeroEmploye: employe.numeroEmploye, nas: employe.nas,
          adresse: employe.adresse, ville: employe.ville, province: employe.province, codePostal: employe.codePostal,
          prenom: employe.prenom, nomFamille: employe.nomFamille, codeDentaireT4: employe.codeDentaireT4,
          exemptionRRQ: employe.exemptionRRQ, exemptionAE: employe.exemptionAE,
        },
        montants,
        // RRQ de l'employeur : les deux parts, comme sur le RL-1 Sommaire
        employeur: { rrq: arrondir(t.rrqEmployeur + t.rrq2Employeur), rqap: arrondir(t.rqapEmployeur), ae: arrondir(t.aeEmployeur), fss: arrondir(t.fss), cnt: arrondir(t.cnt), cnesst: arrondir(t.cnesst) },
        nbPaies: t.nbPaies,
      };
    })
    .sort((a, b) => a.employe.nom.localeCompare(b.employe.nom, "fr"));

  const somme = (f) => arrondir(feuillets.reduce((s, x) => s + f(x), 0));
  const totaux = {
    revenus: somme((x) => x.montants.revenus),
    rrq: somme((x) => x.montants.rrq + x.montants.rrq2),
    rrqEmployeur: somme((x) => x.employeur.rrq),
    rqap: somme((x) => x.montants.rqap),
    rqapEmployeur: somme((x) => x.employeur.rqap),
    ae: somme((x) => x.montants.ae),
    aeEmployeur: somme((x) => x.employeur.ae),
    fss: somme((x) => x.employeur.fss),
    cnt: somme((x) => x.employeur.cnt),
    cnesst: somme((x) => x.employeur.cnesst),
    impotFederal: somme((x) => x.montants.impotFederal),
    impotQuebec: somme((x) => x.montants.impotQuebec),
  };

  return { annee, feuillets, totaux, nbBrouillons, maximumsAJour, anneeMaximums: anneeTaux };
}

module.exports = { calculerFeuillets, CASES_T4, CASES_RL1 };

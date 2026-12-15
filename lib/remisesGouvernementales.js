// Remises à payer (Comptabilité → Remises à payer) : comptes qui se
// remettent, comptes de banque d'où part le paiement et historique des
// remises payées. L'écriture elle-même : posterRemiseGouvernementale,
// lib/comptabilite.js (source « REMISE_GOUVERNEMENTALE »).
const { prisma } = require("./prisma");

// Le FSS et la CNESST se versent à Revenu Québec avec les retenues à la
// source ; la cotisation aux normes du travail, une fois l'an avec le
// sommaire des retenues (dernier jour de février).
// Les retenues propres aux employés (lib/retenuesPaie.js) se remettent ici
// aussi, même si elles ne vont pas à un gouvernement : le REER au régime de
// retraite, l'assurance collective et les autres retenues à l'assureur ou
// au bénéficiaire.
// groupe = clé de regroupement (un paiement séparé par groupe) ; titre = nom
// affiché, soit l'organisme qui perçoit. La TPS/TVQ est perçue par Revenu
// Québec, mais se paie à part des retenues à la source (DAS) provinciales.
const COMPTES_REMISE = [
  { numero: "2050", nom: "Impôt fédéral à payer", groupe: "ARC", titre: "ARC" },
  { numero: "2040", nom: "Assurance-emploi à payer", groupe: "ARC", titre: "ARC" },
  { numero: "2060", nom: "Impôt Québec à payer", groupe: "Revenu Québec", titre: "Revenu Québec" },
  { numero: "2020", nom: "RRQ à payer", groupe: "Revenu Québec", titre: "Revenu Québec" },
  { numero: "2030", nom: "RQAP à payer", groupe: "Revenu Québec", titre: "Revenu Québec" },
  { numero: "2080", nom: "FSS à payer", groupe: "Revenu Québec", titre: "Revenu Québec" },
  { numero: "2090", nom: "CNESST à payer", groupe: "Revenu Québec", titre: "Revenu Québec" },
  { numero: "2085", nom: "Normes du travail à payer", groupe: "Normes du travail", titre: "Revenu Québec", precision: "Normes du travail (annuel)" },
  { numero: "2095", nom: "REER des employés à remettre", groupe: "REER des employés", titre: "Régime de retraite", precision: "REER des employés" },
  { numero: "2096", nom: "Autres retenues des employés à remettre", groupe: "Autres retenues des employés", titre: "Assureur ou autre", precision: "Assurance collective et autres retenues" },
  { numero: "2000", nom: "TPS à payer", groupe: "TPS/TVQ", titre: "Revenu Québec", precision: "TPS/TVQ" },
  { numero: "2010", nom: "TVQ à payer", groupe: "TPS/TVQ", titre: "Revenu Québec", precision: "TPS/TVQ" },
];
const NUMEROS_REMISE = COMPTES_REMISE.map((c) => c.numero);

// Comptes de banque offerts : les comptes de trésorerie actifs (banque,
// caisse, carte), sinon le compte 1000 seul. Le 1000 est proposé d'abord.
async function comptesBanqueRemise() {
  const tresorerie = await prisma.compteTresorerie.findMany({
    where: { actif: true },
    select: { nom: true, categorie: true, compte: { select: { numero: true, nom: true } } },
    orderBy: [{ ordre: "asc" }, { nom: "asc" }],
  });
  const comptes = tresorerie.map((t) => ({ numero: t.compte.numero, nom: t.nom, categorie: t.categorie }));
  if (!comptes.some((c) => c.numero === "1000")) {
    const c1000 = await prisma.compte.findUnique({ where: { numero: "1000" }, select: { nom: true } });
    comptes.unshift({ numero: "1000", nom: c1000?.nom || "Encaisse", categorie: "BANQUE" });
  }
  // Le compte 1000 d'abord (choix par défaut, comme avant), puis les autres
  return [...comptes.filter((c) => c.numero === "1000"), ...comptes.filter((c) => c.numero !== "1000")];
}

// Historique des remises payées, la plus récente d'abord : date du
// paiement, organisme, montant de chaque compte, compte de banque,
// référence, qui l'a inscrite et quand. Les remises inscrites avant la
// colonne « reference » gardent leur référence dans la description.
async function historiqueRemises({ limite = 50 } = {}) {
  const ecritures = await prisma.ecritureComptable.findMany({
    where: { source: "REMISE_GOUVERNEMENTALE" },
    include: { lignes: { include: { compte: { select: { numero: true, nom: true } } } } },
    orderBy: [{ date: "desc" }, { creeLe: "desc" }],
    take: limite,
  });
  return ecritures.map((e) => lireRemise(e));
}

function lireRemise(e) {
  const comptes = e.lignes
    .filter((l) => l.debit > 0)
    .map((l) => ({ numero: l.compte.numero, nom: l.compte.nom, montant: l.debit }));
  const banque = e.lignes.find((l) => l.credit > 0 && !NUMEROS_REMISE.includes(l.compte.numero));
  const refDescription = /\(réf\. (.+)\)\s*$/.exec(e.description || "");
  const titre = String(e.description || "Remise").replace(/\s*\(réf\. .+\)\s*$/, "").replace(/^Remise\s+/, "");
  return {
    id: e.id,
    numero: e.numero,
    date: e.date.toISOString(),
    titre,
    total: Math.round(comptes.reduce((s, c) => s + c.montant, 0) * 100) / 100,
    comptes,
    banque: banque ? { numero: banque.compte.numero, nom: banque.compte.nom } : null,
    reference: e.reference || refDescription?.[1] || null,
    creePar: e.creePar || null,
    creeLe: e.creeLe.toISOString(),
  };
}

// « 2026-12-10 » → Date à midi UTC (même jour partout au Québec) ; null si
// la date est absente, invalide ou dans le futur.
function lireDatePaiement(texte, aujourdhui = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(texte || ""))) return null;
  const d = new Date(`${texte}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== texte) return null;
  const jourQuebec = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(aujourdhui);
  if (texte > jourQuebec) return null;
  return d;
}

module.exports = { COMPTES_REMISE, NUMEROS_REMISE, comptesBanqueRemise, historiqueRemises, lireDatePaiement };

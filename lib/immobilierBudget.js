// Budget des immeubles (Immobilier → Budget) — lecture de la base. Calculs
// dans lib/immobilierBudgetCalculs.js.

import { prisma } from "./prisma";
import { filtreCoutsReparations, dateCoutReparation, posteReparation } from "./immobilierCalculs";
import { loyersPrevus, previsionImmeuble, reelImmeuble } from "./immobilierBudgetCalculs";

const SELECT_BAIL = { id: true, dateDebut: true, dateFin: true, loyer: true, nouveauLoyer: true, statut: true, reponseAvis: true, terminaisonLe: true };

// Logements (avec leurs baux) d'un ou de tous les immeubles
export async function logementsAvecBaux(immeubleId) {
  return prisma.logementImmo.findMany({
    where: immeubleId ? { immeubleId } : {},
    select: { id: true, numero: true, immeubleId: true, baux: { select: SELECT_BAIL } },
    orderBy: { numero: "asc" },
  });
}

// Réel de l'année, immeuble par immeuble → { [immeubleId]: reelImmeuble }
export async function reelImmeubles(annee) {
  const du = new Date(Date.UTC(annee, 0, 1));
  const au = new Date(Date.UTC(annee + 1, 0, 1));
  const [charges, depenses, reparations] = await Promise.all([
    prisma.chargeImmo.findMany({ where: { date: { gte: du, lt: au } }, select: { type: true, montant: true, date: true, bail: { select: { logement: { select: { immeubleId: true } } } } } }),
    prisma.depenseImmo.findMany({ where: { date: { gte: du, lt: au } }, select: { immeubleId: true, montant: true, categorie: true, date: true } }),
    prisma.reparationImmo.findMany({
      where: filtreCoutsReparations({ gte: du, lt: au }),
      select: { immeubleId: true, coutReel: true, categorie: true, poste: true, immobilisation: true, dateFacture: true, dateFin: true, creeLe: true },
    }),
  ]);
  const par = {};
  const de = (id) => (par[id] ||= { charges: [], depenses: [], reparations: [] });
  for (const c of charges) de(c.bail.logement.immeubleId).charges.push(c);
  for (const d of depenses) de(d.immeubleId).depenses.push(d);
  for (const r of reparations) de(r.immeubleId).reparations.push({ poste: posteReparation(r), coutReel: r.coutReel, date: dateCoutReparation(r) });
  return Object.fromEntries(Object.entries(par).map(([id, d]) => [id, reelImmeuble(d, annee)]));
}

// Prévision de chaque budget d'une ou de plusieurs années
// → [{ budget, annee, immeubleId, prevision }]
export async function previsionsBudgets(annees) {
  const budgets = await prisma.budgetImmo.findMany({ where: { annee: { in: annees } } });
  if (!budgets.length) return [];
  const logements = await logementsAvecBaux();
  const loyers = Object.fromEntries(annees.map((a) => [a, loyersPrevus(logements, a).parImmeuble]));
  return budgets.map((b) => ({
    budget: b, annee: b.annee, immeubleId: b.immeubleId,
    prevision: previsionImmeuble(b, loyers[b.annee]?.[b.immeubleId]),
  }));
}

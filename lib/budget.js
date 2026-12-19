// Budget et réel de la Comptabilité — lecture de la base (budgets, réel des
// écritures par compte et par mois). Les calculs sont dans
// lib/budgetCalculs.js.

import { prisma } from "./prisma";
import { dateQuebecStr, limitesMoisQuebec } from "./temps";
import { moisExercice, zeros } from "./budgetCalculs";

// Comptes de revenus et de dépenses (actifs, ou inactifs s'ils ont un budget)
export async function comptesResultat() {
  return prisma.compte.findMany({
    where: { type: { in: ["REVENU", "DEPENSE"] } },
    select: { id: true, numero: true, nom: true, type: true, actif: true },
    orderBy: { numero: "asc" },
  });
}

// Réel des comptes de revenus et de dépenses, mois par mois sur l'exercice :
// { [compteId]: [12 montants] } dans le sens du compte (crédit − débit pour
// un revenu, débit − crédit pour une dépense)
export async function reelExercice(annee, moisDebut = 1) {
  const mois = moisExercice(annee, moisDebut);
  const { debut } = limitesMoisQuebec(mois[0].annee, mois[0].mois);
  const { fin } = limitesMoisQuebec(mois[11].annee, mois[11].mois);
  const index = new Map(mois.map((m, i) => [m.cle, i]));
  const lignes = await prisma.ligneEcriture.findMany({
    where: { compte: { type: { in: ["REVENU", "DEPENSE"] } }, ecriture: { date: { gte: debut, lte: fin } } },
    select: { compteId: true, debit: true, credit: true, compte: { select: { type: true } }, ecriture: { select: { date: true } } },
  });
  const reel = {};
  for (const l of lignes) {
    const i = index.get(dateQuebecStr(l.ecriture.date).slice(0, 7));
    if (i === undefined) continue;
    const t = (reel[l.compteId] ||= zeros());
    t[i] += l.compte.type === "REVENU" ? l.credit - l.debit : l.debit - l.credit;
  }
  for (const t of Object.values(reel)) for (let i = 0; i < 12; i++) t[i] = Math.round(t[i] * 100) / 100;
  return reel;
}

export async function listeBudgets() {
  return prisma.budgetComptable.findMany({
    select: { id: true, annee: true, moisDebut: true, adopteLe: true },
    orderBy: { annee: "desc" },
  });
}

// Budget et réel de la Comptabilité — lecture de la base (budgets, réel des
// écritures par compte et par mois). Les calculs sont dans
// lib/budgetCalculs.js.

import { prisma } from "./prisma";
import { dateQuebecStr, limitesMoisQuebec } from "./temps";
import { moisExercice, zeros, lignesDepuisCopro, fusionnerCopro, memesLignes, normaliserLignes } from "./budgetCalculs";
import { lienComptaCoproActif, assurerComptesCopro } from "./coproprieteCompta";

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

// ---------- Budget de la Copropriété relié ----------

// Comptes du grand livre du syndicat (ceux du lien avec la comptabilité, créés
// au besoin) : { exploitation, prevoyance, autoAssurance, postes: { CODE: id } }
// ou null si la Copropriété n'est pas reliée à la comptabilité
export async function comptesCopro() {
  if (!(await lienComptaCoproActif())) return null;
  const { comptes, postes } = await assurerComptesCopro();
  const categories = await prisma.categorieDepense.findMany({ where: { id: { in: Object.values(postes || {}) } }, select: { id: true, compteDepenseNumero: true } });
  const numeros = [comptes.exploitation, comptes.prevoyance, comptes.autoAssurance, ...categories.map((c) => c.compteDepenseNumero)].filter(Boolean);
  const parNumero = new Map((await prisma.compte.findMany({ where: { numero: { in: numeros } }, select: { id: true, numero: true } })).map((c) => [c.numero, c.id]));
  const numeroCategorie = new Map(categories.map((c) => [c.id, c.compteDepenseNumero]));
  return {
    exploitation: parNumero.get(comptes.exploitation) || null,
    prevoyance: parNumero.get(comptes.prevoyance) || null,
    autoAssurance: parNumero.get(comptes.autoAssurance) || null,
    postes: Object.fromEntries(Object.entries(postes || {}).map(([code, id]) => [code, parNumero.get(numeroCategorie.get(id)) || null])),
  };
}

// Ce que le budget de la Copropriété donne pour un exercice comptable
export async function budgetCoproPour(annee, moisDebut, comptes) {
  const c = comptes === undefined ? await comptesCopro() : comptes;
  if (!c) return null;
  const budgetsCopro = await prisma.budgetCopro.findMany({ select: { annee: true, moisDebut: true, chargesCourantes: true, fondsPrevoyance: true, fondsAutoAssurance: true, postes: true } });
  return lignesDepuisCopro({ budgetsCopro, exercice: moisExercice(annee, moisDebut), comptes: c });
}

// Met les comptes du syndicat d'un budget comptable relié (brouillon) au
// niveau du budget de la Copropriété. → { copro, budget } (budget à jour)
export async function synchroniserBudgetCopro(budget, comptes) {
  if (!budget?.relieCopro || budget.adopteLe) return { copro: null, budget };
  const copro = await budgetCoproPour(budget.annee, budget.moisDebut, comptes);
  if (!copro) return { copro: null, budget };
  const lignes = normaliserLignes(fusionnerCopro(budget.lignes || {}, copro));
  if (memesLignes(lignes, budget.lignes || {})) return { copro, budget };
  const maj = await prisma.budgetComptable.update({ where: { id: budget.id }, data: { lignes } });
  return { copro, budget: maj };
}

// Après un changement au budget de la Copropriété : tous les budgets
// comptables reliés encore en brouillon suivent
export async function synchroniserBudgetsComptablesCopro() {
  const budgets = await prisma.budgetComptable.findMany({ where: { relieCopro: true, adopteLe: null } });
  if (!budgets.length) return;
  const comptes = await comptesCopro();
  if (!comptes) return;
  for (const b of budgets) await synchroniserBudgetCopro(b, comptes);
}

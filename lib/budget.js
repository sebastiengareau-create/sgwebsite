// Budget et réel de la Comptabilité — lecture de la base (budgets, réel des
// écritures par compte et par mois). Les calculs sont dans
// lib/budgetCalculs.js.

import { prisma } from "./prisma";
import { dateQuebecStr, limitesMoisQuebec } from "./temps";
import { moisExercice, zeros, lignesDepuisCopro, fusionnerCopro, memesLignes, normaliserLignes } from "./budgetCalculs";
import { lienComptaCoproActif, assurerComptesCopro } from "./coproprieteCompta";
import { lienComptaActif, assurerComptesImmo } from "./immobilierCompta";
import { lignesDepuisImmo } from "./immobilierBudgetCalculs";
import { previsionsBudgets } from "./immobilierBudget";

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

// ---------- Budget de l'Immobilier relié ----------

// Comptes du grand livre de l'Immobilier (ceux du lien avec la comptabilité) :
// { revenus, autresRevenus, postes: { CODE: id } } ou null si l'Immobilier
// n'est pas relié à la comptabilité
export async function comptesImmo() {
  if (!(await lienComptaActif())) return null;
  const { comptes, postes } = await assurerComptesImmo();
  const categories = await prisma.categorieDepense.findMany({ where: { id: { in: Object.values(postes || {}) } }, select: { id: true, compteDepenseNumero: true } });
  const numeros = [comptes.revenus, comptes.autresRevenus, ...categories.map((c) => c.compteDepenseNumero)].filter(Boolean);
  const parNumero = new Map((await prisma.compte.findMany({ where: { numero: { in: numeros } }, select: { id: true, numero: true } })).map((c) => [c.numero, c.id]));
  const numeroCategorie = new Map(categories.map((c) => [c.id, c.compteDepenseNumero]));
  return {
    revenus: parNumero.get(comptes.revenus) || null,
    autresRevenus: parNumero.get(comptes.autresRevenus) || null,
    postes: Object.fromEntries(Object.entries(postes || {}).filter(([code]) => code !== "IMMOBILISATION").map(([code, id]) => [code, parNumero.get(numeroCategorie.get(id)) || null])),
  };
}

// Ce que les budgets des immeubles donnent pour un exercice comptable (les
// années civiles qu'il touche)
export async function budgetImmoPour(annee, moisDebut, comptes) {
  const c = comptes === undefined ? await comptesImmo() : comptes;
  if (!c) return null;
  const exercice = moisExercice(annee, moisDebut);
  const annees = [...new Set(exercice.map((m) => m.annee))];
  const budgets = await previsionsBudgets(annees);
  return lignesDepuisImmo({ budgets, exercice, comptes: c });
}

// ---------- Modules reliés au budget comptable ----------
//
// Chaque module relié à la comptabilité alimente ses comptes dans le budget
// comptable qui le relie (case « relieCopro », « relieImmo ») tant qu'il est
// un brouillon : ces comptes se modifient dans le module.
export const MODULES_BUDGET = [
  { cle: "copro", champ: "relieCopro", icone: "🏢", nom: "Copropriété", comptes: comptesCopro, pour: budgetCoproPour },
  { cle: "immo", champ: "relieImmo", icone: "🏘️", nom: "Immobilier", comptes: comptesImmo, pour: budgetImmoPour },
];

// → { copro: comptes | null, immo: comptes | null }
export async function comptesModules() {
  const r = {};
  for (const m of MODULES_BUDGET) r[m.cle] = await m.comptes();
  return r;
}

// Met les comptes des modules reliés d'un budget comptable (brouillon) au
// niveau de leur budget. → { apports: { copro, immo } (null si le module
// n'est pas relié à la comptabilité), budget (à jour) }
export async function synchroniserBudgetModules(budget, comptes) {
  const c = comptes || (await comptesModules());
  const apports = {};
  let lignes = budget?.lignes || {};
  for (const m of MODULES_BUDGET) {
    apports[m.cle] = c[m.cle] && budget ? await m.pour(budget.annee, budget.moisDebut, c[m.cle]) : null;
    if (apports[m.cle] && budget[m.champ] && !budget.adopteLe) lignes = fusionnerCopro(lignes, apports[m.cle]);
  }
  if (!budget || budget.adopteLe) return { apports, budget };
  lignes = normaliserLignes(lignes);
  if (memesLignes(lignes, budget.lignes || {})) return { apports, budget };
  const maj = await prisma.budgetComptable.update({ where: { id: budget.id }, data: { lignes } });
  return { apports, budget: maj };
}

// Après un changement au budget d'un module : tous les budgets comptables
// reliés encore en brouillon suivent
export async function synchroniserBudgetsComptables() {
  const budgets = await prisma.budgetComptable.findMany({ where: { adopteLe: null, OR: [{ relieCopro: true }, { relieImmo: true }] } });
  if (!budgets.length) return;
  const comptes = await comptesModules();
  for (const b of budgets) await synchroniserBudgetModules(b, comptes);
}

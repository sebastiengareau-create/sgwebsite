import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sessionImmo, refus, erreur } from "@/lib/immobilier";
import { reelImmeubles } from "@/lib/immobilierBudget";
import { budgetImmoDepuisReel, lirePostesImmo } from "@/lib/immobilierBudgetCalculs";
import { synchroniserBudgetsComptables } from "@/lib/budget";

// Créer le budget d'un immeuble pour une année : vide, ou d'après le réel de
// l'année précédente (avec une hausse en %) ou son budget ; les loyers
// restent calculés d'après les baux
export async function POST(request) {
  if (!(await sessionImmo())) return refus();
  const body = await request.json().catch(() => ({}));
  const annee = Number(body.annee);
  const hausse = Number(String(body.hausse ?? 0).replace(",", ".")) || 0;
  if (!Number.isInteger(annee) || annee < 2000 || annee > 2100) return erreur("Année invalide.");
  if (Math.abs(hausse) > 100) return erreur("Hausse entre −100 % et 100 %.");
  const immeuble = await prisma.immeubleImmo.findUnique({ where: { id: String(body.immeubleId || "") }, select: { id: true, nom: true } });
  if (!immeuble) return erreur("Immeuble introuvable.", 404);
  if (await prisma.budgetImmo.findUnique({ where: { immeubleId_annee: { immeubleId: immeuble.id, annee } } })) {
    return erreur(`${immeuble.nom} a déjà un budget pour ${annee}.`, 409);
  }

  let data = { loyers: null, vacance: 0, autresRevenus: 0, postes: {} };
  if (body.depart === "reel") {
    const reel = (await reelImmeubles(annee - 1))[immeuble.id];
    if (reel) data = budgetImmoDepuisReel(reel, hausse);
  } else if (body.depart === "budget") {
    const precedent = await prisma.budgetImmo.findUnique({ where: { immeubleId_annee: { immeubleId: immeuble.id, annee: annee - 1 } } });
    if (!precedent) return erreur(`Aucun budget ${annee - 1} pour cet immeuble.`);
    const f = 1 + hausse / 100;
    const { postes } = lirePostesImmo(Object.fromEntries(Object.entries(precedent.postes || {}).map(([k, v]) => [k, Math.round(v * f)])));
    data = { loyers: precedent.loyers === null ? null : Math.round(precedent.loyers * f), vacance: precedent.vacance, autresRevenus: Math.round((precedent.autresRevenus || 0) * f), postes: postes || {} };
  }
  const cree = await prisma.budgetImmo.create({ data: { ...data, immeubleId: immeuble.id, annee } });
  await synchroniserBudgetsComptables().catch((e) => console.error("[budget] synchronisation immobilier", e));
  return NextResponse.json(cree);
}

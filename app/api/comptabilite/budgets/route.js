import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { comptesResultat, reelExercice, comptesModules, synchroniserBudgetModules } from "@/lib/budget";
import { budgetDepart, normaliserLignes } from "@/lib/budgetCalculs";

// Créer le budget d'un exercice : vide, d'après le réel de l'exercice
// précédent ou d'après son budget, avec une hausse en % au besoin
export async function POST(request) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "comptabilite"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const body = await request.json();
  const annee = Number(body.annee);
  const hausse = Number(body.hausse) || 0;
  const depart = ["vide", "reel", "budget"].includes(body.depart) ? body.depart : "vide";
  if (!Number.isInteger(annee) || annee < 2000 || annee > 2100) {
    return NextResponse.json({ erreur: "Exercice invalide." }, { status: 400 });
  }
  if (Math.abs(hausse) > 100) return NextResponse.json({ erreur: "Hausse entre −100 % et 100 %." }, { status: 400 });
  if (await prisma.budgetComptable.findUnique({ where: { annee } })) {
    return NextResponse.json({ erreur: `Il y a déjà un budget pour l'exercice ${annee}.` }, { status: 409 });
  }

  // L'exercice suit celui du budget précédent, s'il y en a un
  const precedentBudget = await prisma.budgetComptable.findUnique({ where: { annee: annee - 1 } });
  let moisDebut = Number(body.moisDebut) || precedentBudget?.moisDebut || 1;
  if (!(moisDebut >= 1 && moisDebut <= 12)) moisDebut = 1;

  const comptes = await comptesResultat();
  const sens = Object.fromEntries(comptes.map((c) => [c.id, c.type]));
  let lignes = {};
  if (depart === "reel") {
    lignes = budgetDepart({ depart, reelPrecedent: await reelExercice(annee - 1, moisDebut), hausse, sens });
  } else if (depart === "budget") {
    if (!precedentBudget) return NextResponse.json({ erreur: `Aucun budget pour l'exercice ${annee - 1}.` }, { status: 400 });
    lignes = budgetDepart({ depart, budgetPrecedent: precedentBudget.lignes, hausse, sens });
  }
  lignes = normaliserLignes(lignes, comptes.map((c) => c.id));

  // Copropriété ou Immobilier reliés à la comptabilité : leurs comptes
  // suivent leur budget (reliés par défaut, sauf si on le refuse)
  const modules = await comptesModules();
  const relieCopro = Boolean(modules.copro) && body.relieCopro !== false;
  const relieImmo = Boolean(modules.immo) && body.relieImmo !== false;

  const cree = await prisma.budgetComptable.create({ data: { annee, moisDebut, lignes, relieCopro, relieImmo } });
  const { budget } = await synchroniserBudgetModules(cree, modules);
  return NextResponse.json(budget);
}

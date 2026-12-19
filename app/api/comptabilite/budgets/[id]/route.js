import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { comptesResultat, comptesCopro, synchroniserBudgetCopro } from "@/lib/budget";
import { normaliserLignes } from "@/lib/budgetCalculs";

// Modifier un budget : ses lignes (compte par compte, mois par mois), ses
// notes, l'adopter ou le remettre en brouillon
export async function PATCH(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "comptabilite"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }
  const budget = await prisma.budgetComptable.findUnique({ where: { id: params.id } });
  if (!budget) return NextResponse.json({ erreur: "Budget introuvable." }, { status: 404 });

  const body = await request.json();
  const data = {};
  if (body.lignes !== undefined) {
    // Un budget adopté est la référence : on le remet en brouillon pour le changer
    if (budget.adopteLe && body.adopte !== false) return NextResponse.json({ erreur: "Ce budget est adopté : remets-le en brouillon pour le modifier." }, { status: 400 });
    if (typeof body.lignes !== "object" || body.lignes === null) return NextResponse.json({ erreur: "Lignes invalides." }, { status: 400 });
    const comptes = await comptesResultat();
    data.lignes = normaliserLignes(body.lignes, comptes.map((c) => c.id));
  }
  if (body.notes !== undefined) data.notes = String(body.notes || "").slice(0, 4000) || null;
  if (body.relieCopro !== undefined) {
    if (budget.adopteLe) return NextResponse.json({ erreur: "Ce budget est adopté : remets-le en brouillon pour le modifier." }, { status: 400 });
    if (body.relieCopro === true && !(await comptesCopro())) return NextResponse.json({ erreur: "La Copropriété n'est pas reliée à la comptabilité." }, { status: 400 });
    data.relieCopro = body.relieCopro === true;
  }
  if (body.adopte === false) { data.adopteLe = null; data.adoptePar = null; }

  // Les comptes reliés suivent le budget de la Copropriété — aussi juste
  // avant l'adoption, pour figer la version à jour
  let maj = await prisma.budgetComptable.update({ where: { id: budget.id }, data });
  maj = (await synchroniserBudgetCopro(maj)).budget;
  if (body.adopte === true) maj = await prisma.budgetComptable.update({ where: { id: budget.id }, data: { adopteLe: new Date(), adoptePar: session.nom || null } });
  return NextResponse.json(maj);
}

export async function DELETE(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "comptabilite"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }
  const budget = await prisma.budgetComptable.findUnique({ where: { id: params.id } });
  if (!budget) return NextResponse.json({ erreur: "Budget introuvable." }, { status: 404 });
  if (budget.adopteLe) return NextResponse.json({ erreur: "Remets d'abord le budget en brouillon pour le supprimer." }, { status: 400 });
  await prisma.budgetComptable.delete({ where: { id: budget.id } });
  return NextResponse.json({ ok: true });
}

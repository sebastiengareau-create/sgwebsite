import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { verifierPeriodeModifiable } from "@/lib/comptabilite";
import { lireEcritureManuelle } from "@/lib/ecrituresCompta";

export async function DELETE(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "comptabilite"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const ecriture = await prisma.ecritureComptable.findUnique({ where: { id: params.id } });
  if (!ecriture) return NextResponse.json({ erreur: "Écriture introuvable." }, { status: 404 });

  try {
    await verifierPeriodeModifiable(ecriture.date, { nouvellePiece: false });
  } catch (e) {
    return NextResponse.json({ erreur: e.message.replace("PERIODE_LOCK:", "") }, { status: 423 });
  }

  await prisma.ecritureComptable.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}

// Corriger une écriture faite à la main (page « Écriture »). Les autres se
// corrigent dans leur pièce : facture, dépense, paie…
export async function PUT(request, props) {
  const { id } = await props.params, session = await obtenirSession();
  if (!(await aAccesSection(session, "comptabilite"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });

  const actuelle = await prisma.ecritureComptable.findUnique({ where: { id }, include: { lignes: { select: { rapproche: true, transactionBancaireId: true } } } });
  if (!actuelle) return NextResponse.json({ erreur: "Écriture introuvable." }, { status: 404 });
  if (actuelle.source !== "MANUEL") return NextResponse.json({ erreur: "Cette écriture vient d'une facture, d'une dépense ou d'une paie : corrige plutôt cette pièce." }, { status: 409 });
  if (actuelle.lignes.some((l) => l.rapproche || l.transactionBancaireId)) return NextResponse.json({ erreur: "Cette écriture est déjà reliée au relevé de banque : fais plutôt une écriture de correction." }, { status: 409 });
  const { erreur, ecriture } = lireEcritureManuelle(await request.json().catch(() => ({})));
  if (erreur) return NextResponse.json({ erreur }, { status: 400 });

  try {
    await verifierPeriodeModifiable(actuelle.date, { nouvellePiece: false });
    await verifierPeriodeModifiable(ecriture.date, { nouvellePiece: true });
  } catch (e) {
    return NextResponse.json({ erreur: e.message.replace("PERIODE_LOCK:", "") }, { status: 423 });
  }
  const numeros = [...new Set(ecriture.lignes.map((l) => l.compteNumero))], comptes = await prisma.compte.findMany({ where: { numero: { in: numeros } }, select: { id: true, numero: true } });
  if (comptes.length !== numeros.length) return NextResponse.json({ erreur: "Un des comptes n'existe plus." }, { status: 400 });
  const { lignes, ...champs } = ecriture;
  // En une seule fois : les lignes d'avant, remplacées
  const corrigee = await prisma.ecritureComptable.update({
    where: { id },
    data: { ...champs, lignes: { deleteMany: {}, create: lignes.map(({ compteNumero, ...l }) => ({ ...l, compteId: comptes.find((c) => c.numero === compteNumero).id })) } },
    include: { lignes: true },
  });
  return NextResponse.json(corrigee);
}

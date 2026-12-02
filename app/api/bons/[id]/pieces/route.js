import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { bonEstVerrouille, MESSAGE_BON_VERROUILLE, sortirDuStockPourBon } from "@/lib/bons";
import { sortirKitDuStockPourBon } from "@/lib/kits";
import { lireQte } from "@/lib/quantites";

export async function POST(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }
  if (await bonEstVerrouille(params.id)) {
    return NextResponse.json({ erreur: MESSAGE_BON_VERROUILLE }, { status: 409 });
  }

  const { problemeId, pieceId, qte } = await request.json();
  if (!problemeId || !pieceId) {
    return NextResponse.json({ erreur: "Données invalides." }, { status: 400 });
  }
  // Au dixième pour une pièce vendue en fraction : vérifié avec sa fiche
  if (lireQte(qte, true) === null) {
    return NextResponse.json({ erreur: "Quantité invalide (au moins 1, ou au dixième près pour une pièce vendue en fraction)." }, { status: 400 });
  }

  // Sécurité : la ligne de problème doit vraiment appartenir à ce bon
  const probleme = await prisma.probleme.findUnique({ where: { id: problemeId }, include: { bon: { include: { client: true } } } });
  if (!probleme || probleme.bonId !== params.id) {
    return NextResponse.json({ erreur: "Ligne de problème introuvable." }, { status: 404 });
  }

  try {
    const resultat = await prisma.$transaction(async (tx) => {
      const piece = await tx.piece.findUnique({ where: { id: pieceId } });
      if (!piece) throw new Error("INTROUVABLE");
      if (!piece.actif) throw new Error("DESACTIVEE");
      const quantite = lireQte(qte, piece.fraction && !piece.estKit);
      if (quantite === null) throw new Error("QTE_ENTIERE");
      if (piece.estKit) return sortirKitDuStockPourBon(tx, { probleme, kit: piece, quantite, creePar: session.nom });
      return sortirDuStockPourBon(tx, { probleme, piece, quantite, creePar: session.nom });
    });
    return NextResponse.json(resultat);
  } catch (e) {
    if (e.message.startsWith("STOCK_KIT:")) {
      return NextResponse.json({ erreur: `Stock insuffisant pour ce kit : ${e.message.slice(10)}.` }, { status: 409 });
    }
    if (e.message === "STOCK_INSUFFISANT") {
      return NextResponse.json({ erreur: "Stock insuffisant pour cette quantité." }, { status: 409 });
    }
    if (e.message === "QTE_ENTIERE") {
      return NextResponse.json({ erreur: "Quantité invalide : cette pièce se vend à l'unité (nombre entier). Coche « Se vend en fraction » sur sa fiche pour en vendre une partie." }, { status: 400 });
    }
    if (e.message === "DESACTIVEE") {
      return NextResponse.json({ erreur: "Cette pièce est désactivée dans l'inventaire." }, { status: 409 });
    }
    return NextResponse.json({ erreur: "Pièce introuvable." }, { status: 404 });
  }
}

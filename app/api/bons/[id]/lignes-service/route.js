import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { bonEstVerrouille, MESSAGE_BON_VERROUILLE } from "@/lib/bons";
import { lireLigneService } from "@/lib/piecesSoumission";
import { verifierPosteService, coutMainOeuvreService } from "@/lib/comptoir";

// Ligne de service d'une facture comptoir (lib/comptoir.js) : description,
// poste, quantité et prix unitaire — main-d'œuvre à prix fixe, remorquage…

export async function POST(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }
  if (await bonEstVerrouille(params.id)) {
    return NextResponse.json({ erreur: MESSAGE_BON_VERROUILLE }, { status: 409 });
  }
  const { data, erreur } = lireLigneService(await request.json().catch(() => ({})));
  if (erreur) return NextResponse.json({ erreur }, { status: 400 });

  const bon = await prisma.bonTravail.findUnique({ where: { id: params.id }, select: { id: true, comptoir: true } });
  if (!bon) return NextResponse.json({ erreur: "Bon introuvable." }, { status: 404 });
  if (!bon.comptoir) return NextResponse.json({ erreur: "Seulement sur une facture comptoir." }, { status: 409 });

  const poste = await verifierPosteService(data.categorieRevenu);
  if (poste.erreur) return NextResponse.json({ erreur: poste.erreur }, { status: 400 });

  const ligne = await prisma.probleme.create({
    data: { ...data, factureDescription: poste.nom, coutMainOeuvreFixe: await coutMainOeuvreService(data), bonId: bon.id },
  });
  return NextResponse.json(ligne);
}

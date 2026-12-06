import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { bonEstVerrouille, MESSAGE_BON_VERROUILLE } from "@/lib/bons";
import { lireLigneService, estLigneService } from "@/lib/piecesSoumission";
import { verifierPosteService, coutMainOeuvreService } from "@/lib/comptoir";

// Modifier une ligne de service d'une facture comptoir (avant la facture).
// Pour la retirer : DELETE /api/bons/[id]/problemes/[problemeId], qui remet
// en stock les pièces qu'elle porterait.
export async function PATCH(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }
  if (await bonEstVerrouille(params.id)) {
    return NextResponse.json({ erreur: MESSAGE_BON_VERROUILLE }, { status: 409 });
  }
  const ligne = await prisma.probleme.findFirst({
    where: { id: params.ligneId, bonId: params.id, bon: { comptoir: true } },
    select: { id: true, categorieRevenu: true },
  });
  if (!ligne || !estLigneService(ligne)) {
    return NextResponse.json({ erreur: "Ligne introuvable sur cette facture." }, { status: 404 });
  }
  const { data, erreur } = lireLigneService(await request.json().catch(() => ({})));
  if (erreur) return NextResponse.json({ erreur }, { status: 400 });
  const poste = await verifierPosteService(data.categorieRevenu);
  if (poste.erreur) return NextResponse.json({ erreur: poste.erreur }, { status: 400 });

  return NextResponse.json(await prisma.probleme.update({
    where: { id: ligne.id },
    data: { ...data, factureDescription: poste.nom, coutMainOeuvreFixe: await coutMainOeuvreService(data) },
  }));
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { trouverDoublonsClient, messageDoublons } from "@/lib/clients";
import { normaliserProvince, normaliserCodePostal } from "@/lib/adresse";
import { apercuDuClient } from "@/lib/tableauClients";

// Le détail d'un client, pour l'aperçu à côté du tableau
export async function GET(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "clients"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const client = await apercuDuClient(params.id);
  return client ? NextResponse.json(client) : NextResponse.json({ erreur: "Client introuvable." }, { status: 404 });
}

export async function PATCH(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "clients"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const { nom, telephone, courriel, adresse, ville, province, codePostal, garantieProlongee, confirmerDoublon } = await request.json();
  if (!nom) return NextResponse.json({ erreur: "Le nom est requis." }, { status: 400 });

  if (!confirmerDoublon) {
    const doublons = await trouverDoublonsClient({ nom, telephone, courriel }, params.id);
    if (doublons.length > 0) {
      return NextResponse.json({ erreur: messageDoublons(doublons), doublonPossible: true }, { status: 409 });
    }
  }

  const client = await prisma.client.update({
    where: { id: params.id },
    data: {
      nom,
      telephone: telephone || null,
      courriel: courriel || null,
      adresse: adresse || null,
      ville: ville || null,
      province: normaliserProvince(province),
      codePostal: normaliserCodePostal(codePostal),
      garantieProlongee: garantieProlongee || null,
    },
  });
  return NextResponse.json(client);
}

export async function DELETE(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "clients"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const bons = await prisma.bonTravail.count({ where: { clientId: params.id } });
  if (bons > 0) {
    return NextResponse.json(
      { erreur: "Ce client a des bons de travail associés — il ne peut pas être supprimé pour préserver l'historique." },
      { status: 409 }
    );
  }

  if (await prisma.creditClient.count({ where: { clientId: params.id } })) {
    return NextResponse.json({ erreur: "Ce client a un historique de crédit — il ne peut pas être supprimé." }, { status: 409 });
  }

  // Abonnements : ses factures, ses abonnements et sa part des dépenses restent à l'historique
  const [abos, facturesAbo, partsDepenses] = await Promise.all([
    prisma.abonnement.count({ where: { clientId: params.id } }),
    prisma.factureAbonnement.count({ where: { clientId: params.id } }),
    prisma.partDepenseAbonnement.count({ where: { clientId: params.id } }),
  ]);
  if (abos || facturesAbo || partsDepenses) {
    return NextResponse.json({ erreur: "Ce client a des abonnements, des factures d'abonnement ou des dépenses à son nom — il ne peut pas être supprimé." }, { status: 409 });
  }

  await prisma.client.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}

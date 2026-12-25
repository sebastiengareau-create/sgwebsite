import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { reponseFichier } from "@/lib/copropriete";

const refus = async () => (await aAccesSection(await obtenirSession(), "fournisseurs") ? null : NextResponse.json({ erreur: "Accès refusé." }, { status: 403 }));

// La photo ou le PDF d'une facture de fournisseur : s'ouvre dans l'onglet
// (?telecharger : s'enregistre)
export async function GET(request, props) {
  const non = await refus();
  if (non) return non;
  const { id } = await props.params;
  const fichier = await prisma.fichierDepense.findUnique({ where: { id } });
  return fichier ? reponseFichier(fichier, request) : NextResponse.json({ erreur: "Fichier introuvable." }, { status: 404 });
}

export async function DELETE(request, props) {
  const non = await refus();
  if (non) return non;
  const { id } = await props.params;
  await prisma.fichierDepense.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
}

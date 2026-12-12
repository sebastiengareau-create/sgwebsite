import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sessionAbonnements, refus, erreur } from "@/lib/abonnements";
import { parcOffert, genererJetonSante, lireJetonSante, retirerJetonSante } from "@/lib/parcInstallations";

// Jeton de santé de l'installation du client (parc des installations) : à
// copier dans la variable JETON_SANTE de son projet Railway

async function verifier(props) {
  if (!parcOffert() || !(await sessionAbonnements())) return { reponse: refus() };
  const { id } = await props.params;
  if (!(await prisma.client.findUnique({ where: { id }, select: { id: true } }))) return { reponse: erreur("Client introuvable.", 404) };
  return { id };
}

const sansCache = { headers: { "Cache-Control": "no-store" } };

// Afficher le jeton actuel
export async function GET(req, props) {
  const { id, reponse } = await verifier(props);
  if (reponse) return reponse;
  const jeton = await lireJetonSante(id);
  if (!jeton) return erreur("Aucun jeton lisible : génères-en un nouveau.", 404);
  return NextResponse.json({ jeton }, sansCache);
}

// Générer un nouveau jeton (remplace l'ancien)
export async function POST(req, props) {
  const { id, reponse } = await verifier(props);
  if (reponse) return reponse;
  return NextResponse.json({ jeton: await genererJetonSante(id) }, sansCache);
}

export async function DELETE(req, props) {
  const { id, reponse } = await verifier(props);
  if (reponse) return reponse;
  await retirerJetonSante(id);
  return NextResponse.json({ ok: true });
}

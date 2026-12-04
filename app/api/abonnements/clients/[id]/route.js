import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sessionAbonnements, refus, erreur, normaliserClient, supprimerClientAbo } from "@/lib/abonnements";

// Coordonnées du client
export async function PATCH(req, props) {
  if (!(await sessionAbonnements())) return refus();
  const { id } = await props.params;
  if (!(await prisma.client.findUnique({ where: { id } }))) return erreur("Client introuvable.", 404);
  const { data, erreur: e } = normaliserClient(await req.json().catch(() => ({})));
  if (e) return erreur(e);
  await prisma.client.update({ where: { id }, data });
  return NextResponse.json({ ok: true });
}

// Supprime le client et tout ce qu'il a dans les Abonnements (lib/abonnements.js)
export async function DELETE(req, props) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const { id } = await props.params;
  const r = await supprimerClientAbo(id, session.nom);
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true, avertissement: r.avertissement });
}

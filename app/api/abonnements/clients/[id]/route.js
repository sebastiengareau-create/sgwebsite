import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sessionAbonnements, refus, erreur, normaliserClient } from "@/lib/abonnements";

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

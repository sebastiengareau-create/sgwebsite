import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sessionAbonnements, refus, erreur, enregistrerInstallation } from "@/lib/abonnements";

// Installation du client : adresses Railway, logiciel, base de données
export async function PATCH(req, props) {
  if (!(await sessionAbonnements())) return refus();
  const { id } = await props.params;
  if (!(await prisma.client.findUnique({ where: { id }, select: { id: true } }))) return erreur("Client introuvable.", 404);
  const r = await enregistrerInstallation(id, await req.json().catch(() => ({})));
  if (r.erreur) return erreur(r.erreur);
  return NextResponse.json({ ok: true });
}

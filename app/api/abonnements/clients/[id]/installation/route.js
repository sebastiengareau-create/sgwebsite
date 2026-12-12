import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sessionAbonnements, refus, erreur, enregistrerInstallation } from "@/lib/abonnements";
import { parcOffert, normaliserSuivi } from "@/lib/parcInstallations";

// Installation du client : adresses Railway, logiciel, base de données — et,
// avec le parc des installations, la branche suivie et la fréquence de
// vérification
export async function PATCH(req, props) {
  if (!(await sessionAbonnements())) return refus();
  const { id } = await props.params;
  if (!(await prisma.client.findUnique({ where: { id }, select: { id: true } }))) return erreur("Client introuvable.", 404);
  const b = await req.json().catch(() => ({}));
  const suivi = parcOffert() ? normaliserSuivi(b) : { data: {} };
  if (suivi.erreur) return erreur(suivi.erreur);
  const r = await enregistrerInstallation(id, b);
  if (r.erreur) return erreur(r.erreur);
  if (Object.keys(suivi.data).length) await prisma.installationClientAbo.update({ where: { clientId: id }, data: suivi.data });
  return NextResponse.json({ ok: true });
}

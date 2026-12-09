import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { annulerPrelevement } from "@/lib/prelevements";
import { sessionModule } from "../../interac/acces";

// Le gestionnaire annule un prélèvement bancaire : { action: "annuler" }
export async function POST(req, props) {
  const { id } = await props.params;
  const p = await prisma.prelevementBancaire.findUnique({ where: { id }, select: { module: true } });
  if (!p) return NextResponse.json({ erreur: "Prélèvement introuvable." }, { status: 404 });
  const session = await sessionModule(p.module);
  if (!session) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const r = await annulerPrelevement(id, { par: session.nom });
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: r.status || 400 });
  return NextResponse.json(r);
}

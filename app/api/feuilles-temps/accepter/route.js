import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession } from "@/lib/auth";
import { accesFeuillesTemps, accepterJour, periodeVerrouillee } from "@/lib/quarts";

const FORMAT = /^\d{4}-\d{2}-\d{2}$/;

// « C'est correct » : un point à vérifier d'une journée (quart non pointé,
// tâche en dehors du quart, journée très longue…) est accepté sans rien
// changer. Consigné au journal ; la feuille ne le signale plus tant que les
// heures payées de ce jour restent les mêmes.
export async function POST(request) {
  const session = await obtenirSession();
  if (!(await accesFeuillesTemps(session))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });

  const { employeId, jour, code } = await request.json();
  if (!FORMAT.test(jour || "")) return NextResponse.json({ erreur: "Jour invalide." }, { status: 400 });
  const employe = await prisma.user.findUnique({ where: { id: String(employeId || "") }, select: { id: true, nom: true } });
  if (!employe) return NextResponse.json({ erreur: "Employé introuvable." }, { status: 404 });
  if (await periodeVerrouillee(jour)) return NextResponse.json({ erreur: "Cette période est verrouillée." }, { status: 409 });
  if (!(await accepterJour(session, employe, jour, String(code || "")))) {
    return NextResponse.json({ erreur: "Cette journée a changé entre-temps : recharge la page." }, { status: 409 });
  }
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, estNiveauMaxOuDev } from "@/lib/auth";
import { CLIENT } from "@/lib/client";
import { bonEstVerrouille, MESSAGE_BON_VERROUILLE } from "@/lib/bons";

// Le niveau 4 (ou le développeur) arrête le chrono en cours d'un employé sur
// une tâche — réglage arretChronoNiveau4 du profil. La fin est l'heure du
// clic, comme si l'employé l'avait arrêté lui-même à l'horodateur.
export async function POST(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!CLIENT.arretChronoNiveau4 || !estNiveauMaxOuDev(session)) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const entree = await prisma.entreeTemps.findUnique({ where: { id: params.id }, include: { probleme: true } });
  if (!entree) return NextResponse.json({ erreur: "Chrono introuvable." }, { status: 404 });
  if (entree.fin) return NextResponse.json({ erreur: "Ce chrono est déjà arrêté." }, { status: 409 });
  if (await bonEstVerrouille(entree.probleme.bonId)) {
    return NextResponse.json({ erreur: MESSAGE_BON_VERROUILLE }, { status: 409 });
  }

  // Seulement s'il tourne encore (l'employé a pu l'arrêter entre-temps)
  const { count } = await prisma.entreeTemps.updateMany({ where: { id: entree.id, fin: null }, data: { fin: new Date() } });
  if (count === 0) return NextResponse.json({ erreur: "Ce chrono est déjà arrêté." }, { status: 409 });
  return NextResponse.json({ ok: true });
}

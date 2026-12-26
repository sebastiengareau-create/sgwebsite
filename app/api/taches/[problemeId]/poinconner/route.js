import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession } from "@/lib/auth";
import { assurerQuartPourTache } from "@/lib/quarts";
import { bonEstVerrouille, MESSAGE_BON_VERROUILLE, passerBonEnCoursSiEnAttente } from "@/lib/bons";

// Démarre ou arrête le chrono de la personne sur cette tâche. action
// (« demarrer » ou « arreter ») : ce qu'elle voyait en cliquant ; si c'est déjà
// fait (d'un autre appareil), rien ne change. Sans action : l'inverse de ce qui
// est en cours.
export async function POST(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!session) return NextResponse.json({ erreur: "Non connecté." }, { status: 401 });

  const employeId = session.id;
  const problemeId = params.problemeId;
  const { action } = await request.json().catch(() => ({}));

  try {
    const utilisateur = await prisma.user.findUnique({ where: { id: employeId } });
    if (!utilisateur) {
      return NextResponse.json(
        { erreur: "Ta session est expirée (probablement après une réinitialisation de la base). Déconnecte-toi et reconnecte-toi." },
        { status: 401 }
      );
    }

    const probleme = await prisma.probleme.findUnique({ where: { id: problemeId } });
    if (!probleme) return NextResponse.json({ erreur: "Tâche introuvable." }, { status: 404 });
    if (await bonEstVerrouille(probleme.bonId)) {
      return NextResponse.json({ erreur: MESSAGE_BON_VERROUILLE }, { status: 409 });
    }

    const active = await prisma.entreeTemps.findFirst({ where: { employeId, problemeId, fin: null } });

    if (active ? action === "demarrer" : action === "arreter") return NextResponse.json({ statut: active ? "demarre" : "arrete" });
    if (active) {
      await prisma.entreeTemps.update({ where: { id: active.id }, data: { fin: new Date() } });
      return NextResponse.json({ statut: "arrete" });
    }

    // Une tâche se poinçonne dans un quart ouvert : ouvre le quart si
    // l'arrivée n'a pas été pointée (module Pointage de quart)
    const debut = new Date();
    await assurerQuartPourTache(employeId, debut);
    await prisma.entreeTemps.create({ data: { employeId, problemeId, debut } });
    // Un chrono qui repart sur un bon « Prêt » le remet en cours
    await prisma.bonTravail.updateMany({ where: { id: probleme.bonId, pretLe: { not: null } }, data: { pretLe: null } });

    await passerBonEnCoursSiEnAttente(probleme.bonId);

    return NextResponse.json({ statut: "demarre" });
  } catch (e) {
    return NextResponse.json({ erreur: "Erreur serveur : " + e.message }, { status: 500 });
  }
}

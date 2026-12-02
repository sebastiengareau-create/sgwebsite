import { NextResponse } from "next/server";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { bonEstVerrouille, MESSAGE_BON_VERROUILLE } from "@/lib/bons";
import { creerInspection, refusInspection } from "@/lib/inspections";

// Commence une inspection numérique sur le bon, avec la grille choisie
// (lib/grillesInspection.js) : { grille, enTache? } → { id, problemeId }.
// enTache : donnée à faire à l'atelier, dans une tâche du bon à son nom
// (le mécanicien l'ouvre de l'horodateur) — ajouter une tâche demande
// l'accès « Opérations », comme le champ « Ajouter une tâche… ».
export async function POST(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  const refus = await refusInspection(session);
  if (refus) return NextResponse.json({ erreur: refus.erreur }, { status: refus.status });
  if (await bonEstVerrouille(params.id)) {
    return NextResponse.json({ erreur: MESSAGE_BON_VERROUILLE }, { status: 409 });
  }

  const { grille, enTache = false } = await request.json().catch(() => ({}));
  if (enTache && !(await aAccesSection(session, "operations"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }
  try {
    const inspection = await creerInspection({ bonId: params.id, cleGrille: grille, session, enTache: !!enTache });
    return NextResponse.json(inspection);
  } catch (e) {
    return NextResponse.json({ erreur: e.message }, { status: 400 });
  }
}

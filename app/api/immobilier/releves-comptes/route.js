import { NextResponse } from "next/server";
import { sessionImmo, refus, erreur } from "@/lib/immobilier";
import { envoyerRelevesRetards } from "@/lib/immobilierCourriel";
import { envoyerRappelsSansRelance } from "@/lib/immobilierLoyers";

// Comptes en retard, par courriel : { rappel: true } — un rappel (relevé
// joint) à ceux qui n'ont eu aucune relance depuis le début de leur retard ;
// sinon le relevé de compte à tous
export async function POST(request) {
  const session = await sessionImmo();
  if (!session) return refus();
  const body = await request.json().catch(() => ({}));
  const r = body.rappel ? await envoyerRappelsSansRelance(session.nom) : await envoyerRelevesRetards(session.nom);
  if (r.erreur) return erreur(r.erreur);
  return NextResponse.json({ ok: true, ...r });
}

import { NextResponse } from "next/server";
import { sessionImmo, refus, erreur } from "@/lib/immobilier";
import { modifierCandidat } from "@/lib/relocation";

// Suivi d'une demande de location : { statut, visiteLe, note, aviser }
export async function PATCH(request, { params }) {
  const session = await sessionImmo();
  if (!session) return refus();
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const r = await modifierCandidat(id, body, session.nom);
  if (r.erreur) return erreur(r.erreur, r.statut);
  return NextResponse.json({ ok: true, ...r });
}

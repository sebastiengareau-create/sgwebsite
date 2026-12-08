import { NextResponse } from "next/server";
import { sessionImmo, refus, erreur } from "@/lib/immobilier";
import { creerAnnonce } from "@/lib/relocation";

// Nouvelle annonce d'un logement à louer, préremplie : { logementId } → { id }
// (une annonce déjà en cours pour ce logement est rouverte)
export async function POST(request) {
  const session = await sessionImmo();
  if (!session) return refus();
  const body = await request.json().catch(() => ({}));
  const r = await creerAnnonce(body.logementId, session.nom);
  if (r.erreur) return erreur(r.erreur, r.statut);
  return NextResponse.json({ ok: true, id: r.id });
}

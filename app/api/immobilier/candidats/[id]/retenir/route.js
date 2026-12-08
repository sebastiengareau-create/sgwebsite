import { NextResponse } from "next/server";
import { sessionImmo, refus, erreur } from "@/lib/immobilier";
import { retenirCandidat } from "@/lib/relocation";

// Candidat retenu : son locataire et le bail du logement créés
// { dateDebut, dateFin, loyer, jourPaiement } → { bailId }
export async function POST(request, { params }) {
  const session = await sessionImmo();
  if (!session) return refus();
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const r = await retenirCandidat(id, body, session.nom);
  if (r.erreur) return erreur(r.erreur, r.statut);
  return NextResponse.json({ ok: true, bailId: r.bailId });
}

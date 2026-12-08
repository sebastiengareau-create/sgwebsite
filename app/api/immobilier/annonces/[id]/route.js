import { NextResponse } from "next/server";
import { sessionImmo, refus, erreur } from "@/lib/immobilier";
import { modifierAnnonce, supprimerAnnonce, effacerCandidats } from "@/lib/relocation";

// Annonce modifiée (titre, loyer, disponibilité, services…) et, au besoin,
// action PUBLIER | REPUBLIER | RETIRER | EFFACER_CANDIDATS (demandes non
// retenues effacées, une fois le logement loué ou l'annonce retirée)
export async function PATCH(request, { params }) {
  const session = await sessionImmo();
  if (!session) return refus();
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const r = body.action === "EFFACER_CANDIDATS" ? await effacerCandidats(id) : await modifierAnnonce(id, body);
  if (r.erreur) return erreur(r.erreur, r.statut);
  return NextResponse.json({ ok: true, ...r });
}

export async function DELETE(request, { params }) {
  const session = await sessionImmo();
  if (!session) return refus();
  const { id } = await params;
  const r = await supprimerAnnonce(id);
  if (r.erreur) return erreur(r.erreur, r.statut);
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur, modifierDepense, supprimerDepense } from "@/lib/abonnements";

// Correction d'une dépense (ses parts sont remplacées par celles reçues)
export async function PATCH(req, props) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const { id } = await props.params;
  const body = await req.json().catch(() => ({}));
  const r = await modifierDepense(id, body, session.nom);
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true, avertissement: r.avertissement });
}

export async function DELETE(req, props) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const { id } = await props.params;
  const r = await supprimerDepense(id, session.nom);
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true, avertissement: r.avertissement });
}

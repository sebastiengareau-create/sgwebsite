import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur, supprimerPaiement } from "@/lib/abonnements";

// Retire un paiement inscrit par erreur
export async function DELETE(req, props) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const { id } = await props.params;
  const r = await supprimerPaiement(id, session.nom);
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true, avertissement: r.avertissement });
}

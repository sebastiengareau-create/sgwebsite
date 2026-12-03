import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur, modifierAbonnement, supprimerAbonnement } from "@/lib/abonnements";

// Modifie l'abonnement (mêmes champs qu'à la création, plus statut et
// prochaineFacturation ; lignes : remplacées au complet)
export async function PATCH(req, props) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const { id } = await props.params;
  const r = await modifierAbonnement(id, await req.json().catch(() => ({})));
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true });
}

// Supprime un abonnement sans facture
export async function DELETE(req, props) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const { id } = await props.params;
  const r = await supprimerAbonnement(id);
  if (r.erreur) return erreur(r.erreur);
  return NextResponse.json({ ok: true });
}

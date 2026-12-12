import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur } from "@/lib/abonnements";
import { preleverFactureAbo } from "@/lib/prelevements";

// « Prélever maintenant » : le solde de la facture, au compte de banque du
// prélèvement automatique de son abonnement (facture échue avant
// l'adhésion, ou débit refusé à reprendre ; lib/prelevements.js)
export async function POST(req, props) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const { id } = await props.params;
  const r = await preleverFactureAbo(id);
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json(r);
}

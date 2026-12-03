import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur, annulerFacture } from "@/lib/abonnements";

// { action: "annuler", motif, reculer } : annule la facture (sans paiement) ;
// reculer : sa période sera refacturée à la prochaine facture
export async function PATCH(req, props) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const { id } = await props.params;
  const body = await req.json().catch(() => ({}));
  if (body.action !== "annuler") return erreur("Action inconnue.");
  const r = await annulerFacture(id, { motif: body.motif, reculer: body.reculer === true }, session.nom);
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true, avertissement: r.avertissement });
}

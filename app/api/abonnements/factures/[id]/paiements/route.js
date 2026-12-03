import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur, ajouterPaiement } from "@/lib/abonnements";

// Paiement reçu : { date, montant (vide : le solde), mode, reference, note, compteTresorerieId }
export async function POST(req, props) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const { id } = await props.params;
  const r = await ajouterPaiement(id, await req.json().catch(() => ({})), session.nom);
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true, id: r.paiement.id, avertissement: r.avertissement });
}

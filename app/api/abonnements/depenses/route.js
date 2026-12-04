import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur, creerDepense } from "@/lib/abonnements";

// Nouvelle dépense engagée pour des clients. Avec le lien comptable :
// { payee: true, modePaiement } paie tout de suite sa facture aux comptes à payer.
export async function POST(req) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const body = await req.json().catch(() => ({}));
  const r = await creerDepense(body, session.nom);
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true, id: r.depense.id, avertissement: r.avertissement });
}

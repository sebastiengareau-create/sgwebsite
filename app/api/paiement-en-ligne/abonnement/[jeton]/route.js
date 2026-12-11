import { NextResponse } from "next/server";
import { payerFactureAbo } from "@/lib/paiementEnLigne";

// Ouvre la page de paiement Stripe pour le solde d'une facture des
// Abonnements (page /payer-facture/<jeton>). Publique, protégée par le lien
// secret → { url }
export async function POST(request, props) {
  const { jeton } = await props.params;
  try {
    return NextResponse.json({ url: await payerFactureAbo(jeton) });
  } catch (e) {
    return NextResponse.json({ erreur: e.message || "Le paiement n'a pas pu être ouvert." }, { status: 400 });
  }
}

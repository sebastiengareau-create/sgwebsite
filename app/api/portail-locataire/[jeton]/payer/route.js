import { NextResponse } from "next/server";
import { payerBailImmo } from "@/lib/paiementEnLigne";

// Ouvre la page de paiement Stripe pour le solde d'un bail, depuis l'espace
// locataire (lib/paiementEnLigne.js). Publique, protégée par le lien secret ;
// { bailId } : un bail de ce locataire → { url }
export async function POST(request, props) {
  const { jeton } = await props.params;
  const { bailId } = await request.json().catch(() => ({}));
  try {
    return NextResponse.json({ url: await payerBailImmo(jeton, bailId) });
  } catch (e) {
    return NextResponse.json({ erreur: e.message || "Le paiement n'a pas pu être ouvert." }, { status: 400 });
  }
}

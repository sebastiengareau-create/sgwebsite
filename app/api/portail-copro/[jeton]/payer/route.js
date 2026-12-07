import { NextResponse } from "next/server";
import { payerUniteCopro } from "@/lib/paiementEnLigne";

// Ouvre la page de paiement Stripe pour le solde d'une unité, depuis le
// portail du copropriétaire (lib/paiementEnLigne.js). Publique, protégée par
// le lien secret ; { uniteId } : une unité qui est à lui → { url }
export async function POST(request, props) {
  const { jeton } = await props.params;
  const { uniteId } = await request.json().catch(() => ({}));
  try {
    return NextResponse.json({ url: await payerUniteCopro(jeton, uniteId) });
  } catch (e) {
    return NextResponse.json({ erreur: e.message || "Le paiement n'a pas pu être ouvert." }, { status: 400 });
  }
}

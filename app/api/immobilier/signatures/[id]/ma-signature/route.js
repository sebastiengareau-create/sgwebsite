import { NextResponse } from "next/server";
import { sessionImmo, refus, erreur } from "@/lib/immobilier";
import { signerAvecMaSignature, origineRequete } from "@/lib/signatureImmo";

// Signe la demande du locateur avec la signature enregistrée de la personne
// connectée. Corps : { consentement: true }
export async function POST(request, props) {
  const session = await sessionImmo();
  if (!session) return refus();
  const { id } = await props.params;
  const body = await request.json().catch(() => ({}));
  if (!body.consentement) return erreur("Confirme ton consentement à la signature électronique.");
  const r = await signerAvecMaSignature(id, session, origineRequete(request));
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true });
}

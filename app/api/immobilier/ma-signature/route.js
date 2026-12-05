import { NextResponse } from "next/server";
import { sessionImmo, refus, erreur } from "@/lib/immobilier";
import { lireMaSignature, enregistrerMaSignature, supprimerMaSignature } from "@/lib/signatureImmo";

// Signature enregistrée de la personne connectée (lib/signatureImmo.js)
export async function GET() {
  const session = await sessionImmo();
  if (!session) return refus();
  return NextResponse.json({ signature: await lireMaSignature(session.id) });
}

// Corps : { image (data URL PNG), nom }
export async function POST(request) {
  const session = await sessionImmo();
  if (!session) return refus();
  const body = await request.json().catch(() => ({}));
  const r = await enregistrerMaSignature(session.id, body);
  if (r.erreur) return erreur(r.erreur);
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const session = await sessionImmo();
  if (!session) return refus();
  await supprimerMaSignature(session.id);
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { obtenirSession } from "@/lib/auth";
import { lireMaSignature, enregistrerMaSignature, supprimerMaSignature } from "@/lib/signatureImmo";

// Signature enregistrée de la personne connectée (Mon compte → Ma signature,
// lib/signatureImmo.js) : offerte dans toutes les installations, elle sert
// partout où l'on signe d'un clic (baux et lettres de l'Immobilier,
// ententes des Abonnements).
const refus = () => NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });

export async function GET() {
  const s = await obtenirSession();
  if (!s?.id) return refus();
  return NextResponse.json({ signature: await lireMaSignature(s.id) });
}

// Corps : { image (data URL PNG), nom }
export async function POST(request) {
  const s = await obtenirSession();
  if (!s?.id) return refus();
  const body = await request.json().catch(() => ({}));
  const r = await enregistrerMaSignature(s.id, body);
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: 400 });
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const s = await obtenirSession();
  if (!s?.id) return refus();
  await supprimerMaSignature(s.id);
  return NextResponse.json({ ok: true });
}

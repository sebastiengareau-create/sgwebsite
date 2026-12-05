import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur, enregistrerReglagesAbo } from "@/lib/abonnements";

// Réglages du module : { taxes, delaiPaiement, jourFacturation, modalites,
// piedFacture, modeleEntente, modeleBienvenue }
export async function POST(req) {
  if (!(await sessionAbonnements())) return refus();
  const r = await enregistrerReglagesAbo(await req.json().catch(() => ({})));
  if (r.erreur) return erreur(r.erreur);
  return NextResponse.json({ ok: true, reglages: r.reglages });
}

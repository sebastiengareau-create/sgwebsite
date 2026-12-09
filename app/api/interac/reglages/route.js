import { NextResponse } from "next/server";
import { enregistrerReglagesInterac } from "@/lib/interac";
import { sessionModule } from "../acces";

// Réglages du paiement par Interac d'un module : { module: "COPRO" | "IMMO",
// actif, courriel, beneficiaire, instructions }
export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  if (!(await sessionModule(body.module))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const r = await enregistrerReglagesInterac(body.module, body);
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: 400 });
  return NextResponse.json(r);
}

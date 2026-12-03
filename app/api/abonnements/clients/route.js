import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur, creerClient } from "@/lib/abonnements";

// Nouveau client : { nom, telephone, courriel, adresse, ville, province, codePostal }
export async function POST(req) {
  if (!(await sessionAbonnements())) return refus();
  const r = await creerClient(await req.json().catch(() => ({})));
  if (r.erreur) return erreur(r.erreur);
  return NextResponse.json({ ok: true, id: r.client.id });
}

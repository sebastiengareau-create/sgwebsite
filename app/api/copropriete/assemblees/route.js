import { NextResponse } from "next/server";
import { sessionCopro, refus, erreur } from "@/lib/copropriete";
import { creerAssemblee } from "@/lib/assemblees";

// Nouvelle assemblée des copropriétaires (lib/assemblees.js) : { type,
// titre, date « AAAA-MM-JJ », heure « 19:00 », lieu, batimentId } — l'ordre
// du jour de départ selon le type est ajouté (sauf ordreDuJour: false)
export async function POST(req) {
  const session = await sessionCopro();
  if (!session) return refus();
  const body = await req.json().catch(() => ({}));
  const r = await creerAssemblee(body, session.nom);
  if (r.erreur) return erreur(r.erreur);
  return NextResponse.json({ ok: true, id: r.assemblee.id });
}

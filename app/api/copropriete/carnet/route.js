import { NextResponse } from "next/server";
import { sessionCopro, refus, erreur } from "@/lib/copropriete";
import { enregistrerCarnet, ajouterComposantes } from "@/lib/carnetEntretien";

// Carnet d'entretien de la Loi 16 (lib/carnetEntretien.js)
// PATCH { batimentId, professionnel, ordre, numeroMembre, firme, dateCarnet, documentId, notes }
export async function PATCH(req) {
  if (!(await sessionCopro())) return refus();
  const body = await req.json().catch(() => ({}));
  const r = await enregistrerCarnet(body.batimentId || null, body);
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true });
}

// POST { batimentId, …composante } ou { batimentId, suggestions: [noms] }
export async function POST(req) {
  if (!(await sessionCopro())) return refus();
  const body = await req.json().catch(() => ({}));
  const r = await ajouterComposantes(body.batimentId || null, body);
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json(r);
}

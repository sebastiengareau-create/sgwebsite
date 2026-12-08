import { NextResponse } from "next/server";
import { sessionImmo, refus, erreur } from "@/lib/immobilier";
import { inscrirePaiementsLot } from "@/lib/immobilierLoyers";

// Encaisser plusieurs comptes d'un coup (Loyers du mois) : { date,
// paiements: [{ bailId, montant, mode }] }
export async function POST(request) {
  const session = await sessionImmo();
  if (!session) return refus();
  const body = await request.json().catch(() => ({}));
  const r = await inscrirePaiementsLot(body.paiements, { date: body.date, creePar: session.nom });
  if (r.erreur) return erreur(r.erreur, r.statut || 400);
  return NextResponse.json({ ok: true, ...r });
}

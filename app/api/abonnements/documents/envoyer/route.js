import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur } from "@/lib/abonnements";
import { envoyerDocuments } from "@/lib/abonnementsEnvois";

// Envoie des documents de la bibliothèque : { documentIds, clientIds, message, a }
export async function POST(req) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const r = await envoyerDocuments(await req.json().catch(() => ({})), session.nom);
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true, ...r });
}

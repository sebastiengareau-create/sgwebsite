import { NextResponse } from "next/server";
import { sessionAbonnements, refus, facturerDus } from "@/lib/abonnements";

// Facture d'un coup toutes les périodes commencées des abonnements actifs
// (tableau de bord, « Facturer les N périodes »)
export async function POST() {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const { faites, erreurs } = await facturerDus({ creePar: session.nom });
  return NextResponse.json({ ok: true, nombre: faites.length, avertissement: erreurs.length ? erreurs.join(" ; ") : null });
}

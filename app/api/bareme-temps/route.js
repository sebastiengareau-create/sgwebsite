import { NextResponse } from "next/server";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { historiqueTemps } from "@/lib/baremeTempsDonnees";
import { estimerTemps } from "@/lib/baremeTemps";

// Temps habituel d'un travail d'après les travaux semblables déjà faits
// (lib/baremeTemps.js) : ?q=<description>&marque=<marque du véhicule>
export async function GET(request) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }
  const { searchParams } = new URL(request.url);
  const q = String(searchParams.get("q") || "").slice(0, 300);
  const marque = String(searchParams.get("marque") || "").slice(0, 80) || null;
  if (!q.trim()) return NextResponse.json({ estimation: null });
  const estimation = estimerTemps(q, await historiqueTemps(), { marque });
  return NextResponse.json({ estimation });
}

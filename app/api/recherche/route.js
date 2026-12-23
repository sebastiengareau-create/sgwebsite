import { NextResponse } from "next/server";
import { obtenirSession } from "@/lib/auth";
import { rechercheRapide } from "@/lib/rechercheRapide";

export const dynamic = "force-dynamic";

// Recherche rapide (Ctrl+K) : ?q=… → ce que la personne peut ouvrir
export async function GET(request) {
  const session = await obtenirSession();
  if (!session) return NextResponse.json({ erreur: "Non connecté." }, { status: 401 });
  const q = (new URL(request.url).searchParams.get("q") || "").slice(0, 100);
  return NextResponse.json(await rechercheRapide(session, q), { headers: { "Cache-Control": "private, no-store" } });
}

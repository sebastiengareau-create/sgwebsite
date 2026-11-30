import { NextResponse } from "next/server";
import { recevoirPanier } from "@/lib/paniersFournisseurs";

// Ancienne adresse de retour des paniers PartsTech, gardée pour les sessions
// ouvertes avant les connecteurs : même traitement que
// /api/paniers/partstech/<jeton> (lib/paniersFournisseurs.js).
export async function POST(request, props) {
  const { jeton } = await props.params;
  const { status, corps } = await recevoirPanier("partstech", jeton, request);
  return NextResponse.json(corps, { status });
}

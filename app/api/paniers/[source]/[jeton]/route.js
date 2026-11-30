import { NextResponse } from "next/server";
import { recevoirPanier } from "@/lib/paniersFournisseurs";

// Panier renvoyé par une source de pièces (PartsTech…) — adresse publique,
// sans connexion : seul le jeton secret de la session, mis dans l'adresse à
// son ouverture, l'autorise. Voir lib/paniersFournisseurs.js.
export async function POST(request, props) {
  const { source, jeton } = await props.params;
  const { status, corps } = await recevoirPanier(source, jeton, request);
  return NextResponse.json(corps, { status });
}

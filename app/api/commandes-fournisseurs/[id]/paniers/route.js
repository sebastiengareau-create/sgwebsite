import { NextResponse } from "next/server";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { ouvrirPanier } from "@/lib/paniersFournisseurs";

// « Chercher dans <source> » d'une commande en brouillon : { source,
// numeroPiece } → { redirectUrl } où envoyer l'employé. Le panier reviendra
// à /api/paniers/<source>/<jeton> (lib/paniersFournisseurs.js).
export async function POST(request, props) {
  const { id } = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "inventaire"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const corps = await request.json().catch(() => ({}));
  const r = await ouvrirPanier({ source: String(corps.source || ""), commandeId: id, numeroPiece: corps.numeroPiece, creePar: session.nom });
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: r.status });
  return NextResponse.json({ redirectUrl: r.redirectUrl });
}

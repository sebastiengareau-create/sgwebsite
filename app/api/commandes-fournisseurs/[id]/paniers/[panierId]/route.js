import { NextResponse } from "next/server";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { ajouterPanier, ignorerPanier } from "@/lib/paniersFournisseurs";

// Panier reçu d'une source de pièces : l'ajouter aux commandes (POST
// { choix: [{ fournisseurId } | { creer: true }], prixVente: { "<i>-<j>": "12.34" } })
// ou l'ignorer (DELETE). Voir lib/paniersFournisseurs.js.
export async function POST(request, props) {
  const { id, panierId } = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "inventaire"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const corps = await request.json().catch(() => ({}));
  const r = await ajouterPanier({
    panierId, commandeId: id, creePar: session.nom,
    choix: Array.isArray(corps.choix) ? corps.choix : [], prixVente: corps.prixVente || {},
  });
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: r.status });
  return NextResponse.json({ resultats: r.resultats });
}

export async function DELETE(request, props) {
  const { id, panierId } = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "inventaire"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const r = await ignorerPanier({ panierId, commandeId: id });
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: r.status });
  return NextResponse.json({ ok: true });
}

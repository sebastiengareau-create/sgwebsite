import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur, preparerEntente } from "@/lib/abonnements";

// Prépare la lettre d'entente de l'abonnement : { contenu } (texte modifié),
// sinon le modèle des réglages rempli avec la fiche
export async function POST(req, props) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const { id } = await props.params;
  const body = await req.json().catch(() => ({}));
  const r = await preparerEntente(id, { contenu: body.contenu, creePar: session.nom });
  if (r.erreur) return erreur(r.erreur);
  return NextResponse.json({ ok: true, id: r.entente.id });
}

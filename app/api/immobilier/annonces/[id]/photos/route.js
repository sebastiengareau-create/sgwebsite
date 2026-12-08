import { NextResponse } from "next/server";
import { sessionImmo, refus, erreur } from "@/lib/immobilier";
import { ajouterPhoto } from "@/lib/relocation";

// Photo ajoutée à l'annonce : { url } (image réduite dans le navigateur)
export async function POST(request, { params }) {
  const session = await sessionImmo();
  if (!session) return refus();
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const r = await ajouterPhoto(id, body.url);
  if (r.erreur) return erreur(r.erreur, r.statut);
  return NextResponse.json({ ok: true, id: r.id });
}

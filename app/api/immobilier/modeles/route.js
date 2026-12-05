import { NextResponse } from "next/server";
import { sessionImmo, refus, erreur, lireModelesImmo, enregistrerModeleImmo, supprimerModeleImmo, retablirModelesImmo } from "@/lib/immobilier";

// Modèles de lettres de l'Immobilier (lib/modelesImmo.js)
export async function GET() {
  if (!(await sessionImmo())) return refus();
  return NextResponse.json({ modeles: await lireModelesImmo() });
}

// Corps : { modele: { id?, nom, contenu, note, signature, categorie } } pour
// ajouter ou modifier ; { retablir: true } remet les modèles de départ supprimés
export async function POST(request) {
  if (!(await sessionImmo())) return refus();
  const body = await request.json().catch(() => ({}));
  if (body.retablir) return NextResponse.json({ ok: true, ajoutes: await retablirModelesImmo() });
  const r = await enregistrerModeleImmo(body.modele || {});
  if (r.erreur) return erreur(r.erreur);
  return NextResponse.json({ ok: true, modele: r.modele });
}

// ?id=<modèle>
export async function DELETE(request) {
  if (!(await sessionImmo())) return refus();
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return erreur("Modèle manquant.");
  await supprimerModeleImmo(id);
  return NextResponse.json({ ok: true });
}

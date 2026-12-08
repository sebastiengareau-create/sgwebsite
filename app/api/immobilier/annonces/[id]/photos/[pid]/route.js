import { NextResponse } from "next/server";
import { sessionImmo, refus, erreur } from "@/lib/immobilier";
import { photoAnnonce, modifierPhoto } from "@/lib/relocation";
import { reponseImage } from "@/lib/relocationImage";

// Photo d'une annonce (gestion), mise en premier ou retirée
export async function GET(request, { params }) {
  const session = await sessionImmo();
  if (!session) return refus();
  const { id, pid } = await params;
  return reponseImage(await photoAnnonce({ annonceId: id }, pid), { prive: true });
}

// { action: "PREMIERE" } : photo de la vignette
export async function PATCH(request, { params }) {
  const session = await sessionImmo();
  if (!session) return refus();
  const { id, pid } = await params;
  const body = await request.json().catch(() => ({}));
  const r = await modifierPhoto(id, pid, { action: body.action });
  if (r.erreur) return erreur(r.erreur, r.statut);
  return NextResponse.json({ ok: true });
}

export async function DELETE(request, { params }) {
  const session = await sessionImmo();
  if (!session) return refus();
  const { id, pid } = await params;
  const r = await modifierPhoto(id, pid, { action: "SUPPRIMER" });
  if (r.erreur) return erreur(r.erreur, r.statut);
  return NextResponse.json({ ok: true });
}

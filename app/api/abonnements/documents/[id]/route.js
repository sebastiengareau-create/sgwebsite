import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur } from "@/lib/abonnements";
import { modifierDocument, supprimerDocument } from "@/lib/abonnementsEnvois";

// Titre, description ({ titre, description }) ou nouveau PDF (FormData avec « fichier »)
export async function PATCH(req, props) {
  if (!(await sessionAbonnements())) return refus();
  const { id } = await props.params;
  const formulaire = (req.headers.get("content-type") || "").includes("multipart/form-data");
  const entree = formulaire ? await req.formData().catch(() => null) : await req.json().catch(() => null);
  if (!entree) return erreur("Formulaire illisible.");
  const r = await modifierDocument(id, entree);
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req, props) {
  if (!(await sessionAbonnements())) return refus();
  const { id } = await props.params;
  const r = await supprimerDocument(id);
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { sessionCopro, refus, erreur } from "@/lib/copropriete";
import { modifierPoint, supprimerPoint } from "@/lib/assemblees";

// Modifier un point : { titre, description, vote, majorite, decision, votes:
// { [uniteId]: "POUR" | "CONTRE" | "ABSTENTION" }, deplacer: "haut" | "bas" }
export async function PATCH(req, props) {
  if (!(await sessionCopro())) return refus();
  const { id, pointId } = await props.params;
  const body = await req.json().catch(() => ({}));
  const r = await modifierPoint(id, pointId, body);
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req, props) {
  if (!(await sessionCopro())) return refus();
  const { id, pointId } = await props.params;
  const r = await supprimerPoint(id, pointId);
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true });
}

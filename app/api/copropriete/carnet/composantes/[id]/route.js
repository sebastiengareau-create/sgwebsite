import { NextResponse } from "next/server";
import { sessionCopro, refus, erreur } from "@/lib/copropriete";
import { modifierComposante, supprimerComposante } from "@/lib/carnetEntretien";

export async function PATCH(req, props) {
  if (!(await sessionCopro())) return refus();
  const { id } = await props.params;
  const r = await modifierComposante(id, await req.json().catch(() => ({})));
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req, props) {
  if (!(await sessionCopro())) return refus();
  const { id } = await props.params;
  const r = await supprimerComposante(id);
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true });
}

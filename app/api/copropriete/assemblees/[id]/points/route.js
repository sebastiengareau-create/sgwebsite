import { NextResponse } from "next/server";
import { sessionCopro, refus, erreur } from "@/lib/copropriete";
import { ajouterPoint } from "@/lib/assemblees";

// Nouveau point à l'ordre du jour : { titre, description, vote, majorite } —
// ajouté avant la levée de l'assemblée
export async function POST(req, props) {
  if (!(await sessionCopro())) return refus();
  const { id } = await props.params;
  const body = await req.json().catch(() => ({}));
  const r = await ajouterPoint(id, body);
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true, id: r.point.id });
}

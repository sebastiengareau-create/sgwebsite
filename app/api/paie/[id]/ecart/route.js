import { NextResponse } from "next/server";
import { accesPaieActif } from "@/lib/accesPaie";
import { obtenirSession } from "@/lib/auth";
import { reglerEcart } from "@/lib/paieDesFeuilles";

// « C'est réglé » : les heures ont changé après sa paie, et la différence est
// réglée autrement (à la paie suivante, par exemple). La paie ne change pas ;
// c'est noté au journal des feuilles de temps, et le signe orange s'en va. Il
// revient si les heures changent encore.
export async function POST(request, props) {
  const session = await obtenirSession();
  if (!(await accesPaieActif(session))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const { id } = await props.params;
  if (!(await reglerEcart(session, id))) return NextResponse.json({ erreur: "Paie introuvable." }, { status: 404 });
  return NextResponse.json({ ok: true });
}

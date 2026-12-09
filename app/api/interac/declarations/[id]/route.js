import { NextResponse } from "next/server";
import { confirmerDeclaration, refuserDeclaration, moduleDeclaration } from "@/lib/interac";
import { sessionModule } from "../../acces";

// Virement Interac déclaré au portail : { action: "confirmer", montant, date,
// reference } quand l'argent est déposé, ou { action: "refuser", motif }
export async function POST(req, props) {
  const { id } = await props.params;
  const module = await moduleDeclaration(id);
  if (!module) return NextResponse.json({ erreur: "Déclaration introuvable." }, { status: 404 });
  const session = await sessionModule(module);
  if (!session) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const r = body.action === "refuser"
    ? await refuserDeclaration(id, { creePar: session.nom, motif: body.motif })
    : await confirmerDeclaration(id, { creePar: session.nom, montant: body.montant, date: body.date, reference: body.reference });
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: r.status || 400 });
  return NextResponse.json(r);
}

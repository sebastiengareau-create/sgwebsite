import { NextResponse } from "next/server";
import { coproprietaireParJeton } from "@/lib/copropriete";
import { adhererCopro, annulerPrelevement } from "@/lib/prelevements";

// Prélèvement bancaire au portail du copropriétaire (lib/prelevements.js).
// Publique, protégée par le lien secret :
//   { uniteId } → { url } de la page de Stripe (accord de DPA)
//   { action: "annuler", id } → annule son prélèvement
export async function POST(request, props) {
  const { jeton } = await props.params;
  const body = await request.json().catch(() => ({}));
  try {
    if (body.action === "annuler") {
      const c = await coproprietaireParJeton(jeton);
      if (!c) return NextResponse.json({ erreur: "Ce lien n'est plus valide." }, { status: 404 });
      const r = await annulerPrelevement(body.id, { par: c.nom, verifier: (p) => p.module === "COPRO" && p.coproprietaireId === c.id });
      if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: r.status || 400 });
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ url: await adhererCopro(jeton, body.uniteId) });
  } catch (e) {
    return NextResponse.json({ erreur: e.message || "L'adhésion n'a pas pu être ouverte." }, { status: 400 });
  }
}

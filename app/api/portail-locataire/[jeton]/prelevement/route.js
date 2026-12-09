import { NextResponse } from "next/server";
import { locataireParJeton } from "@/lib/immobilier";
import { adhererImmo, annulerPrelevement } from "@/lib/prelevements";

// Prélèvement bancaire à l'espace locataire (lib/prelevements.js).
// Publique, protégée par le lien secret :
//   { bailId } → { url } de la page de Stripe (accord de DPA)
//   { action: "annuler", id } → annule son prélèvement
export async function POST(request, props) {
  const { jeton } = await props.params;
  const body = await request.json().catch(() => ({}));
  try {
    if (body.action === "annuler") {
      const l = await locataireParJeton(jeton);
      if (!l) return NextResponse.json({ erreur: "Ce lien n'est plus valide." }, { status: 404 });
      const r = await annulerPrelevement(body.id, { par: l.nom, verifier: (p) => p.module === "IMMO" && p.locataireId === l.id });
      if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: r.status || 400 });
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ url: await adhererImmo(jeton, body.bailId) });
  } catch (e) {
    return NextResponse.json({ erreur: e.message || "L'adhésion n'a pas pu être ouverte." }, { status: 400 });
  }
}

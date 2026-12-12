import { NextResponse } from "next/server";
import { abonnementParJetonPrelevement, adhererAboParLien, annulerPrelevementAbo } from "@/lib/prelevements";

// Lien d'adhésion au prélèvement automatique d'un abonnement
// (/prelevement-abonnement/<jeton>, lib/prelevements.js). Publique, protégée
// par le lien secret :
//   {} → { url } de la page de Stripe (accord de DPA)
//   { action: "annuler", id } → annule le prélèvement de cet abonnement
export async function POST(request, props) {
  const { jeton } = await props.params;
  const body = await request.json().catch(() => ({}));
  try {
    if (body.action === "annuler") {
      const abo = await abonnementParJetonPrelevement(jeton);
      if (!abo) return NextResponse.json({ erreur: "Ce lien n'est plus valide." }, { status: 404 });
      const r = await annulerPrelevementAbo(abo.id, body.id, abo.contactNom || abo.client.nom);
      if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: r.status || 400 });
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ url: await adhererAboParLien(jeton) });
  } catch (e) {
    return NextResponse.json({ erreur: e.message || "L'adhésion n'a pas pu être ouverte." }, { status: 400 });
  }
}

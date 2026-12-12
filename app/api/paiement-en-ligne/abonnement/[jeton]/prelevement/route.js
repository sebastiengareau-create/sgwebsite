import { NextResponse } from "next/server";
import { factureAboParJeton } from "@/lib/paiementEnLigne";
import { adhererAboParFacture, annulerPrelevementAbo } from "@/lib/prelevements";

// Prélèvement automatique sur la page de paiement d'une facture des
// Abonnements (lib/prelevements.js, module « ABO »). Publique, protégée par
// le lien secret de la facture :
//   {} → { url } de la page de Stripe (accord de DPA de l'abonnement)
//   { action: "annuler", id } → annule le prélèvement de cet abonnement
export async function POST(request, props) {
  const { jeton } = await props.params;
  const body = await request.json().catch(() => ({}));
  try {
    if (body.action === "annuler") {
      const f = await factureAboParJeton(jeton);
      if (!f?.abonnementId || f.statut === "ANNULEE") return NextResponse.json({ erreur: "Ce lien n'est plus valide." }, { status: 404 });
      const r = await annulerPrelevementAbo(f.abonnementId, body.id, f.abonnement?.contactNom || f.client.nom);
      if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: r.status || 400 });
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ url: await adhererAboParFacture(jeton) });
  } catch (e) {
    return NextResponse.json({ erreur: e.message || "L'adhésion n'a pas pu être ouverte." }, { status: 400 });
  }
}

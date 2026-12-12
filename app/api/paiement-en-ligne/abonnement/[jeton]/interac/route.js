import { NextResponse } from "next/server";
import { factureAboParJeton } from "@/lib/paiementEnLigne";
import { declarerInteracAbo, declarationsDeLaFacture } from "@/lib/interac";

// « J'ai envoyé le virement » sur la page de paiement d'une facture des
// Abonnements (lib/interac.js). Publique, protégée par le lien secret de la
// facture ; { montant, dateEnvoi, reference, message }
export async function POST(request, props) {
  const { jeton } = await props.params;
  const f = await factureAboParJeton(jeton);
  if (!f || f.statut === "ANNULEE") return NextResponse.json({ erreur: "Ce lien n'est plus valide." }, { status: 404 });
  const body = await request.json().catch(() => ({}));
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || request.headers.get("x-real-ip");
  const r = await declarerInteracAbo(f, body, { ip });
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: 400 });
  return NextResponse.json({ ok: true, declarations: await declarationsDeLaFacture(f.id) });
}

import { NextResponse } from "next/server";
import { ententeParJeton, repondreEntente, origineRequete, reponsePdf } from "@/lib/abonnements";

// Page publique /entente/<jeton> : protégée par le lien secret, sans compte.
// GET : le PDF de l'entente (la copie signée une fois signée) ; POST : la
// réponse du client (lib/abonnements.js, repondreEntente).
export async function GET(req, props) {
  const { jeton } = await props.params;
  const e = await ententeParJeton(jeton);
  if (!e || e.statut === "ANNULEE") return NextResponse.json({ erreur: "Ce lien n'est plus valide." }, { status: 404 });
  const telecharger = new URL(req.url).searchParams.has("telecharger");
  return reponsePdf(Buffer.from(e.pdfSigne || e.pdf), e.pdfSigne ? "entente-de-service-signee.pdf" : "entente-de-service.pdf", { telecharger });
}

export async function POST(request, props) {
  const { jeton } = await props.params;
  const corps = await request.json().catch(() => ({}));
  const r = await repondreEntente(jeton, corps, origineRequete(request));
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: r.status || 400 });
  return NextResponse.json({ ok: true });
}

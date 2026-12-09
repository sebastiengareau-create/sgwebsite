import { NextResponse } from "next/server";
import { locataireParJeton } from "@/lib/immobilier";
import { declarerInteracImmo, declarationsDuPortail } from "@/lib/interac";

// « J'ai envoyé un virement Interac » à l'espace locataire (lib/interac.js).
// Publique, protégée par le lien secret ; { bailId, montant, dateEnvoi, reference, message }
export async function POST(request, props) {
  const { jeton } = await props.params;
  const l = await locataireParJeton(jeton);
  if (!l) return NextResponse.json({ erreur: "Ce lien n'est plus valide." }, { status: 404 });
  const body = await request.json().catch(() => ({}));
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || request.headers.get("x-real-ip");
  const r = await declarerInteracImmo(l, body, { ip });
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: 400 });
  return NextResponse.json({ ok: true, declarations: await declarationsDuPortail({ locataireId: l.id }) });
}

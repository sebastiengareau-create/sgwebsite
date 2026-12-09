import { NextResponse } from "next/server";
import { coproprietaireParJeton } from "@/lib/copropriete";
import { declarerInteracCopro, declarationsDuPortail } from "@/lib/interac";

// « J'ai envoyé un virement Interac » au portail du copropriétaire (lib/interac.js).
// Publique, protégée par le lien secret ; { uniteId, montant, dateEnvoi, reference, message }
export async function POST(request, props) {
  const { jeton } = await props.params;
  const c = await coproprietaireParJeton(jeton);
  if (!c) return NextResponse.json({ erreur: "Ce lien n'est plus valide." }, { status: 404 });
  const body = await request.json().catch(() => ({}));
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || request.headers.get("x-real-ip");
  const r = await declarerInteracCopro(c, body, { ip });
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: 400 });
  return NextResponse.json({ ok: true, declarations: await declarationsDuPortail({ coproprietaireId: c.id }) });
}

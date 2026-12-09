import { NextResponse } from "next/server";
import { coproprietaireParJeton } from "@/lib/copropriete";
import { participerADistance, voterADistance, assembleesDuPortail } from "@/lib/assemblees";

// Participer à distance ({ action: "participer" }) ou voter un point
// ({ pointId, votes: { [uniteId]: "POUR" | "CONTRE" | "ABSTENTION" } }),
// depuis le portail du copropriétaire (lib/assemblees.js, art. 1090 C.c.Q.).
// Publique, protégée par le lien secret ; l'adresse IP est notée avec le vote.
export async function POST(request, props) {
  const { jeton, id } = await props.params;
  const c = await coproprietaireParJeton(jeton);
  if (!c) return NextResponse.json({ erreur: "Ce lien n'est plus valide." }, { status: 404 });
  const body = await request.json().catch(() => ({}));
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || request.headers.get("x-real-ip") || null;
  const r = body.action === "participer"
    ? await participerADistance(c, id, { ip })
    : await voterADistance(c, id, String(body.pointId || ""), body.votes, { ip });
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: r.status || 400 });
  return NextResponse.json({ ...r, assemblees: await assembleesDuPortail(c.id) });
}

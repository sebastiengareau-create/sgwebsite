import { NextResponse } from "next/server";
import { coproprietaireParJeton } from "@/lib/copropriete";
import { assembleesDuPortail } from "@/lib/assemblees";

// Assemblées du copropriétaire (portail) : où en est la participation et le
// vote à distance — relu toutes les quelques secondes pendant la séance.
// Publique, protégée par le lien secret.
export async function GET(request, props) {
  const { jeton } = await props.params;
  const c = await coproprietaireParJeton(jeton);
  if (!c) return NextResponse.json({ erreur: "Ce lien n'est plus valide." }, { status: 404 });
  return NextResponse.json({ assemblees: await assembleesDuPortail(c.id) }, { headers: { "Cache-Control": "no-store" } });
}

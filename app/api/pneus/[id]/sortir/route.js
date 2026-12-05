import { NextResponse } from "next/server";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { refusPneus, sortirAvecBon } from "@/lib/pneus";

// Sortir un jeu de l'entrepôt sur un bon de travail : { bonId? } — un bon
// ouvert du client, sinon un nouveau bon créé pour lui et son véhicule.
// Exige aussi l'accès « Opérations » (bons de travail). → { bon, nouveau }
export async function POST(request, props) {
  const { id } = await props.params;
  const session = await obtenirSession();
  const refus = await refusPneus(session);
  if (refus) return NextResponse.json({ erreur: refus.erreur }, { status: refus.status });
  if (!(await aAccesSection(session, "operations"))) {
    return NextResponse.json({ erreur: "Créer ou modifier un bon de travail demande l'accès « Opérations »." }, { status: 403 });
  }
  const { bonId } = await request.json().catch(() => ({}));
  const r = await sortirAvecBon(id, { bonId: bonId ? String(bonId) : null, session });
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: r.status || 400 });
  return NextResponse.json(r);
}

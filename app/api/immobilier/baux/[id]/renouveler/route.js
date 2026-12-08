import { NextResponse } from "next/server";
import { sessionImmo, refus, erreur } from "@/lib/immobilier";
import { renouvelerBail } from "@/lib/immobilierRenouvellements";

// Renouvelle un bail : le bail actuel passe à « Terminé » et un nouveau bail
// commence le lendemain de sa fin, avec les mêmes locataires, services,
// jour de paiement et mentions (lib/immobilierRenouvellements.js). Corps :
// { loyer, dateDebut, dateFin } (par défaut : nouveau loyer proposé, même durée).
export async function POST(request, props) {
  const session = await sessionImmo();
  if (!session) return refus();
  const { id } = await props.params;
  const body = await request.json().catch(() => ({}));
  const r = await renouvelerBail(id, body);
  if (r.erreur) return erreur(r.erreur, r.statut || 400);
  return NextResponse.json({ ok: true, id: r.id });
}

import { NextResponse } from "next/server";
import { sessionImmo, refus, erreur } from "@/lib/immobilier";
import { enregistrerNouveauxLoyers, envoyerAvisLot, inscrireReponses, renouvelerLot } from "@/lib/immobilierRenouvellements";

// Saison des renouvellements, en lot (Immobilier → Baux). Corps selon action :
//   { action: "LOYERS", loyers: [{ bailId, nouveauLoyer }] }
//   { action: "AVIS", ids, mode: "SIGNATURE" | "COURRIEL" | "PDF" }
//   { action: "REPONSE", ids, reponse: "ACCEPTE" | "REFUSE" | "QUITTE" | "REPUTE" }
//   { action: "RENOUVELER", ids }
export async function POST(request) {
  const session = await sessionImmo();
  if (!session) return refus();
  const body = await request.json().catch(() => ({}));
  let r;
  if (body.action === "LOYERS") r = await enregistrerNouveauxLoyers(body.loyers);
  else if (body.action === "AVIS") r = await envoyerAvisLot(body.ids, { mode: body.mode, creePar: session.nom });
  else if (body.action === "REPONSE") r = await inscrireReponses(body.ids, body.reponse);
  else if (body.action === "RENOUVELER") r = await renouvelerLot(body.ids);
  else return erreur("Action inconnue.");
  if (r.erreur) return erreur(r.erreur);
  return NextResponse.json({ ok: true, ...r });
}

import { NextResponse } from "next/server";
import { sessionCopro, refus, erreur } from "@/lib/copropriete";
import { enregistrerReglagesCoproAuto, verifierAutomatisationsCopro } from "@/lib/coproprieteAuto";

// Réglages des automatisations de la copropriété (lib/coproprieteAuto.js) :
// { cotisationsAuto, rappelRetard, joursRappel, avisGestion, delaiPaiement,
// mentionAvis } — ou { verifier: true } pour faire tout de suite la
// vérification du jour
export async function POST(req) {
  const session = await sessionCopro();
  if (!session) return refus();
  const body = await req.json().catch(() => ({}));
  if (body.verifier === true) {
    const resultat = await verifierAutomatisationsCopro({ forcer: true });
    return NextResponse.json({ ok: true, resultat });
  }
  const r = await enregistrerReglagesCoproAuto(body);
  if (r.erreur) return erreur(r.erreur);
  return NextResponse.json({ ok: true, reglages: r.reglages });
}

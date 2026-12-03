import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur } from "@/lib/abonnements";
import { enregistrerReglagesAboAuto, verifierAutomatisationsAbo } from "@/lib/abonnementsAuto";

// Réglages des automatisations (lib/abonnementsAuto.js) : { factureAuto,
// envoiAuto, rappelRetard, joursRappel, aviser } — ou { verifier: true } pour
// faire tout de suite la vérification du jour
export async function POST(req) {
  if (!(await sessionAbonnements())) return refus();
  const body = await req.json().catch(() => ({}));
  if (body.verifier === true) return NextResponse.json({ ok: true, resultat: await verifierAutomatisationsAbo({ forcer: true }) });
  const r = await enregistrerReglagesAboAuto(body);
  if (r.erreur) return erreur(r.erreur);
  return NextResponse.json({ ok: true, reglages: r.reglages });
}

import { NextResponse } from "next/server";
import { sessionAbonnements, refus } from "@/lib/abonnements";
import { parcOffert, verifierParc } from "@/lib/parcInstallations";

// « Vérifier maintenant » : toutes les installations, ou celle d'un client
// ({ clientId }), quelle que soit leur fréquence de vérification
export async function POST(req) {
  if (!parcOffert() || !(await sessionAbonnements())) return refus();
  const b = await req.json().catch(() => ({}));
  const r = await verifierParc({ forcer: true, clientId: typeof b.clientId === "string" ? b.clientId : null });
  return NextResponse.json(r);
}

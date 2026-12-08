import { NextResponse } from "next/server";
import { sessionImmo, refus, erreur } from "@/lib/immobilier";
import { envoyerReleve } from "@/lib/immobilierCourriel";

// Rappel de retard par courriel aux locataires du bail, avec le relevé de
// compte joint (comme le rappel automatique : consigné, type RAPPEL)
export async function POST(request, props) {
  const session = await sessionImmo();
  if (!session) return refus();
  const { id } = await props.params;
  const r = await envoyerReleve(id, session.nom, { rappel: true });
  if (r.erreur) return erreur(r.erreur);
  return NextResponse.json({ ok: true, ...r });
}

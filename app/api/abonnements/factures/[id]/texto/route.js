import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur } from "@/lib/abonnements";
import { texterFactureAbo } from "@/lib/abonnementsTextos";

// Texte la facture au client (module Textos automatiques, lib/abonnementsTextos.js) ;
// { rappel: true } : texto de rappel de retard
export async function POST(req, props) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const { id } = await props.params;
  const body = await req.json().catch(() => ({}));
  const employe = session.role === "DEVELOPPEUR" ? { id: null, nom: session.nom } : { id: session.id, nom: session.nom };
  const r = await texterFactureAbo(id, { rappel: body.rappel === true, envoyePar: session.nom, employe });
  if (r.erreur) return erreur(r.erreur);
  return NextResponse.json({ ok: true, a: r.a });
}

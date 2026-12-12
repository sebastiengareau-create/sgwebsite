import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur } from "@/lib/abonnements";
import { lienAdhesionAbo, envoyerInvitationPrelevement, prelevementOffert } from "@/lib/prelevements";
import { adresseDeLaRequete } from "@/lib/adressePublique";

// Prélèvement automatique d'un abonnement (lib/prelevements.js) :
//   { action: "lien" } → { lien } d'adhésion à copier
//   { action: "envoyer" } → invitation par courriel au contact de facturation
// (l'annulation passe par /api/prelevements/<id>)
export async function POST(req, props) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const { id } = await props.params;
  const { action } = await req.json().catch(() => ({}));
  const base = await adresseDeLaRequete();
  if (action === "envoyer") {
    const r = await envoyerInvitationPrelevement(id, { envoyePar: session.nom, base });
    if (r.erreur) return erreur(r.erreur, r.status);
    return NextResponse.json(r);
  }
  if (!(await prelevementOffert("ABO"))) return erreur("Active d'abord le prélèvement automatique dans Abonnements → Réglages.");
  const lien = await lienAdhesionAbo(id, base);
  if (!lien) return erreur("Abonnement introuvable.", 404);
  return NextResponse.json({ lien });
}

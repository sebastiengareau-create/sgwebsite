import { NextResponse } from "next/server";
import { obtenirSession, aAccesSection, estGerantOuDev } from "@/lib/auth";
import { envoyerRappels, enregistrerReglagesRappels, noterClientJoint } from "@/lib/rappelsEntretien";

// Envoie les rappels d'entretien des véhicules cochés (Clients → Rappels
// d'entretien) — voir lib/rappelsEntretien.js. joint (true, ou false pour
// l'annuler) : rien n'est envoyé, le client a été joint autrement.
export async function POST(request) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "clients"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const { vehiculeIds, joint } = await request.json().catch(() => ({}));
  if (!Array.isArray(vehiculeIds) || vehiculeIds.length === 0) return NextResponse.json({ erreur: "Coche au moins un véhicule." }, { status: 400 });
  if (typeof joint === "boolean") {
    const notes = await noterClientJoint(vehiculeIds.map(String), joint);
    return notes ? NextResponse.json({ notes }) : NextResponse.json({ erreur: "Ce client n'est plus dans la liste : rafraîchis la page." }, { status: 409 });
  }
  const resultat = await envoyerRappels({ vehiculeIds: vehiculeIds.map(String) });
  if (resultat.erreur) return NextResponse.json({ erreur: resultat.erreur }, { status: 503 });
  return NextResponse.json(resultat);
}

// Réglages (délai en mois, envoi automatique, lien de réservation) : gérant seulement
export async function PATCH(request) {
  const session = await obtenirSession();
  if (!estGerantOuDev(session) || !(await aAccesSection(session, "clients"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const { mois, auto, lien } = await request.json().catch(() => ({}));
  const resultat = await enregistrerReglagesRappels({ mois, auto, lien });
  if (resultat.erreur) return NextResponse.json({ erreur: resultat.erreur }, { status: 400 });
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { envoyerAvisVehiculePret } from "@/lib/avisClient";

// Étape « Prêt » d'un bon pas encore facturé (travaux terminés, véhicule à
// récupérer) — corps :
//   { action: "marquer" }                       : prêt, client pas avisé
//   { action: "marquer", courriel: "a@b.c" }   : prêt, et avis par courriel
//   { action: "marquer", avisTexto: true }      : prêt, texto ouvert dans Messages
//   { action: "annuler" }                       : retour à « En cours »
// Le texto « véhicule prêt » marque aussi le bon prêt (/api/textos/envoyer),
// et un chrono qui repart sur le bon le remet en cours (poinçon).
export async function POST(request, props) {
  const { id } = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }
  const corps = await request.json().catch(() => ({}));
  const bon = await prisma.bonTravail.findUnique({ where: { id }, include: { client: true, vehicule: true, facture: true } });
  if (!bon) return NextResponse.json({ erreur: "Bon introuvable." }, { status: 404 });
  if (bon.facture) return NextResponse.json({ erreur: "Ce bon est déjà facturé." }, { status: 400 });

  if (corps.action === "annuler") {
    await prisma.bonTravail.update({ where: { id }, data: { pretLe: null } });
    return NextResponse.json({ ok: true });
  }
  if (corps.action !== "marquer") return NextResponse.json({ erreur: "Action inconnue." }, { status: 400 });

  const destinataire = String(corps.courriel || "").trim();
  const data = { pretLe: bon.pretLe || new Date(), statut: bon.statut === "EN_ATTENTE" ? "EN_COURS" : bon.statut };
  if (destinataire) {
    try {
      await envoyerAvisVehiculePret(bon, destinataire);
    } catch (e) {
      return NextResponse.json({ erreur: "Échec de l'envoi : " + e.message }, { status: 500 });
    }
    data.avisPretLe = new Date();
    data.avisPretA = destinataire;
  }
  // Texto préparé dans Messages, depuis le téléphone (sans envoi direct)
  if (!destinataire && corps.avisTexto === true) {
    data.avisPretLe = new Date();
    data.avisPretA = "texto du téléphone";
  }
  await prisma.bonTravail.update({ where: { id }, data });
  return NextResponse.json({ ok: true, destinataire: destinataire || null });
}

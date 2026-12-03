import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur, creerFacturePonctuelle, envoyerFacture } from "@/lib/abonnements";

// Facture ponctuelle : { clientId, abonnementId?, lignes, dateEmission,
// delaiPaiement, note, envoyer }
export async function POST(req) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const body = await req.json().catch(() => ({}));
  const r = await creerFacturePonctuelle(body, session.nom);
  if (r.erreur) return erreur(r.erreur);
  let envoi = null;
  if (body.envoyer) envoi = await envoyerFacture(r.facture.id, { envoyePar: session.nom }).catch((e) => ({ erreur: e.message }));
  return NextResponse.json({ ok: true, id: r.facture.id, avertissement: [r.avertissement, envoi?.erreur && `Facture créée, mais pas envoyée : ${envoi.erreur}`].filter(Boolean).join(" ") || null });
}

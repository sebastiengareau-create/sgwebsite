import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur, creerAbonnement } from "@/lib/abonnements";

// Nouvel abonnement : { clientId | nouveauClient: { nom, courriel… }, titre,
// lignes: [{ description, quantite, prixUnitaire }], frequence,
// jourFacturation, dateDebut, dateFin, proratiser, delaiPaiement,
// contactNom, contactCourriel, note, notesInternes }
export async function POST(req) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const body = await req.json().catch(() => ({}));
  const r = await creerAbonnement(body, session.nom);
  if (r.erreur) return erreur(r.erreur);
  return NextResponse.json({ ok: true, id: r.abonnement.id });
}

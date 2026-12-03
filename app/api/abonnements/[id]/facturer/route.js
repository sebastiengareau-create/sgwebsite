import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur, facturerPeriode, envoyerFacture } from "@/lib/abonnements";

// « Facturer maintenant » : facture la prochaine période de l'abonnement,
// même si elle n'est pas encore commencée ; { envoyer: true } l'envoie
// aussi par courriel au client
export async function POST(req, props) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const { id } = await props.params;
  const body = await req.json().catch(() => ({}));
  const r = await facturerPeriode(id, { creePar: session.nom, forcer: true });
  if (r.erreur) return erreur(r.erreur);
  let envoi = null;
  if (body.envoyer) envoi = await envoyerFacture(r.facture.id, { envoyePar: session.nom }).catch((e) => ({ erreur: e.message }));
  return NextResponse.json({ ok: true, id: r.facture.id, numero: r.facture.numero, avertissement: [r.avertissement, envoi?.erreur && `Facture créée, mais pas envoyée : ${envoi.erreur}`].filter(Boolean).join(" ") || null });
}

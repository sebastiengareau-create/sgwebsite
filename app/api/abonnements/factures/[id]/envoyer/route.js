import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur, envoyerFacture } from "@/lib/abonnements";

// Envoie la facture en PDF au client ; { rappel: true } : courriel de rappel de retard
export async function POST(req, props) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const { id } = await props.params;
  const body = await req.json().catch(() => ({}));
  try {
    const r = await envoyerFacture(id, { envoyePar: session.nom, rappel: body.rappel === true });
    if (r.erreur) return erreur(r.erreur);
    return NextResponse.json({ ok: true, a: r.a });
  } catch (e) {
    return erreur(`Envoi refusé par le service de courriel : ${e.message}`, 502);
  }
}

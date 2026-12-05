import { NextResponse } from "next/server";
import { sessionAbonnements, refus, erreur, enregistrerAcces, envoyerBienvenue } from "@/lib/abonnements";

// Accès du client à son appli et lettre de bienvenue.
// Corps : { adresse, utilisateur, motDePasse, effacerMotDePasse, envoiAuto }
// pour enregistrer ; { envoyer: true } pour envoyer la lettre maintenant
// (après avoir enregistré ce qui est fourni avec).
export async function POST(req, props) {
  const session = await sessionAbonnements();
  if (!session) return refus();
  const { id } = await props.params;
  const { envoyer, ...champs } = await req.json().catch(() => ({}));
  const r = await enregistrerAcces(id, champs);
  if (r.erreur) return erreur(r.erreur, r.status);
  if (!envoyer) return NextResponse.json({ ok: true, acces: r.acces });
  const e = await envoyerBienvenue(id, { envoyePar: session.nom });
  if (e.erreur) return erreur(e.erreur, e.status);
  return NextResponse.json({ ok: true, a: e.a });
}

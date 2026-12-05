import { NextResponse } from "next/server";
import { optionsConnexion, COOKIE_DEFI } from "@/lib/clesAcces";
import { OPTIONS_TEMOIN } from "@/lib/sessionConnexion";
import { ipDeLaRequete, minutesDeBlocage, messageBlocage } from "@/lib/protectionConnexion";

// Connexion par clé d'accès, étape 1 : le défi à faire signer par l'appareil
export async function POST(request) {
  const minutes = await minutesDeBlocage(`cle-acces:${ipDeLaRequete(request)}`, ipDeLaRequete(request));
  if (minutes) return NextResponse.json({ erreur: messageBlocage(minutes) }, { status: 429 });
  const r = await optionsConnexion(request);
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: 400 });
  const reponse = NextResponse.json({ options: r.options });
  reponse.cookies.set(COOKIE_DEFI, r.defi, { ...OPTIONS_TEMOIN, maxAge: 5 * 60 });
  return reponse;
}

import { NextResponse } from "next/server";
import { verifierConnexion, COOKIE_DEFI } from "@/lib/clesAcces";
import { reponseSessionOuverte } from "@/lib/sessionConnexion";
import { ipDeLaRequete, minutesDeBlocage, messageBlocage, noterEchec } from "@/lib/protectionConnexion";

// Connexion par clé d'accès, étape 2 : la réponse signée de l'appareil. La
// vérification de l'appareil (visage, empreinte, NIP) tient lieu de double
// vérification : la session s'ouvre sans code par courriel.
export async function POST(request) {
  const ip = ipDeLaRequete(request);
  const minutes = await minutesDeBlocage(`cle-acces:${ip}`, ip);
  if (minutes) return NextResponse.json({ erreur: messageBlocage(minutes) }, { status: 429 });
  const corps = await request.json().catch(() => ({}));
  const r = await verifierConnexion(request, corps.reponse, request.cookies.get(COOKIE_DEFI)?.value);
  if (r.erreur) {
    await noterEchec(`cle-acces:${ip}`, ip);
    return NextResponse.json({ erreur: r.erreur }, { status: 401 });
  }
  const reponse = await reponseSessionOuverte(r.utilisateur);
  reponse.cookies.delete(COOKIE_DEFI);
  return reponse;
}

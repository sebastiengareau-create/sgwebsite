import { cookies, headers } from "next/headers";
import { obtenirInfosEntreprise } from "@/lib/config";
import { obtenirSession, COOKIE_NAME } from "@/lib/auth";
import { pageAccueil } from "@/lib/accueil";
import { CLIENT } from "@/lib/client";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { VARIANTE_SECTEUR } from "../components/BandeauSection";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

// Date du jour au Québec : « samedi 28 novembre »
const dateDuJour = () => new Intl.DateTimeFormat("fr-CA", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Toronto" }).format(new Date());

export default async function LoginPage() {
  const { nomEntreprise } = await obtenirInfosEntreprise();
  // Le ciel, la saison et la salutation du moment au Québec, pour la scène
  const visuel = { ...momentQuebec(), date: dateDuJour(), variante: CLIENT.marqueGenerique ? "kontrolshop" : VARIANTE_SECTEUR };

  // Quelqu'un encore connecté peut arriver ici sans s'être déconnecté :
  // l'appli installée sur un téléphone Android, fermée par le système
  // pendant que la caméra est ouverte, puis rouverte. On le renvoie dans
  // l'appli (LoginForm) au lieu de lui faire retaper son mot de passe.
  const session = await obtenirSession();
  const dejaConnecte = session ? { nom: session.nom, accueil: await pageAccueil(session) } : null;

  // Journal (Railway) : avec ou sans témoin de session — dit si le
  // téléphone a perdu sa session ou seulement rouvert la mauvaise page
  const temoin = (await cookies()).get(COOKIE_NAME)?.value;
  const appareil = ((await headers()).get("user-agent") || "").slice(0, 160);
  console.log(`[connexion] page de connexion : ${session ? `encore connecté (${session.nom})` : temoin ? "témoin de session refusé" : "aucun témoin de session"} · ${appareil}`);

  return <LoginForm nomEntreprise={nomEntreprise} visuel={visuel} dejaConnecte={dejaConnecte} />;
}

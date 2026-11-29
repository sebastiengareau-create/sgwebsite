import { obtenirInfosEntreprise } from "@/lib/config";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { VARIANTE_SECTEUR } from "../components/BandeauSection";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

// Date du jour au Québec : « samedi 28 novembre »
const dateDuJour = () => new Intl.DateTimeFormat("fr-CA", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Toronto" }).format(new Date());

export default async function LoginPage() {
  const { nomEntreprise } = await obtenirInfosEntreprise();
  // Le ciel, la saison et la salutation du moment au Québec, pour la scène
  const visuel = { ...momentQuebec(), date: dateDuJour(), variante: VARIANTE_SECTEUR };
  return <LoginForm nomEntreprise={nomEntreprise} visuel={visuel} />;
}

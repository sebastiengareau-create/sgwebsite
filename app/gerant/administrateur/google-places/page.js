import { redirect } from "next/navigation";
import { obtenirSession, estGerantOuDev } from "@/lib/auth";
import { lireConfig } from "@/lib/googlePlaces";
import { liensReglages } from "@/lib/menuReglages";
import { sectionRetiree } from "@/lib/client";
import EnTete from "../../../components/EnTete";
import GooglePlacesSection from "./GooglePlacesSection";

// La clé de Google : adresses, vue de la rue, numéro de série du véhicule
export default async function GooglePlaces() {
  const session = await obtenirSession();
  if (!estGerantOuDev(session)) redirect("/gerant");
  const [config, liens] = await Promise.all([lireConfig(), liensReglages(session)]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <GooglePlacesSection depart={config} liens={liens} atelier={!sectionRetiree("operations")} />
    </div>
  );
}

import { redirect } from "next/navigation";
import { obtenirSession, estGerantOuDev } from "@/lib/auth";
import { obtenirInfosEntreprise, MODELE_CONDITIONS_GENERALES } from "@/lib/config";
import { liensReglages } from "@/lib/menuReglages";
import EnTete from "../../../components/EnTete";
import InfosEntrepriseClient from "./InfosEntrepriseClient";

export default async function InfosEntreprise() {
  const session = await obtenirSession();
  if (!estGerantOuDev(session)) redirect("/gerant");
  const [infos, liens] = await Promise.all([obtenirInfosEntreprise({ brut: true }), liensReglages(session)]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <InfosEntrepriseClient depart={infos} modele={MODELE_CONDITIONS_GENERALES} liens={liens} />
    </div>
  );
}

import EnTete from "../../components/EnTete";
import { lireLocateur } from "@/lib/locateurImmo";
import { lireMaSignature } from "@/lib/signatureImmo";
import { exigerAccesImmo } from "../acces";
import LocateurClient from "./LocateurClient";

export default async function LocateurImmo() {
  const session = await exigerAccesImmo();
  const [locateur, maSignature] = await Promise.all([lireLocateur(), lireMaSignature(session.id)]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <LocateurClient locateur={locateur} maSignature={maSignature} nomSession={session.nom} />
    </div>
  );
}

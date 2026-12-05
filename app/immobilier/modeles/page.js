import EnTete from "../../components/EnTete";
import { lireModelesImmo } from "@/lib/immobilier";
import { MODELES_DEPART } from "@/lib/modelesImmo";
import { exigerAccesImmo } from "../acces";
import ModelesClient from "./ModelesClient";

// Modèles de lettres aux locataires (lib/modelesImmo.js)
export default async function ModelesImmo() {
  const session = await exigerAccesImmo();
  const modeles = await lireModelesImmo();
  const manquants = MODELES_DEPART.filter((d) => !modeles.some((m) => m.id === d.id)).length;
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <ModelesClient modeles={modeles} manquants={manquants} />
    </div>
  );
}

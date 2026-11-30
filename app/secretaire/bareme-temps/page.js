import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { obtenirInfosEntreprise } from "@/lib/config";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { historiqueTemps } from "@/lib/baremeTempsDonnees";
import { typesDeTravaux } from "@/lib/baremeTemps";
import EnTete from "../../components/EnTete";
import BaremeClient from "./BaremeClient";

// Barème de l'atelier : les types de travaux appris des tâches des bons
// facturés (lib/baremeTemps.js) et leur temps habituel
export default async function BaremeTemps() {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) redirect("/mecanicien");
  const [historique, { nomEntreprise }] = await Promise.all([historiqueTemps(), obtenirInfosEntreprise()]);
  // Sans les mots-clés (des ensembles) : seulement ce que la page montre
  const types = typesDeTravaux(historique).map(({ cle, libelle, n, mediane, bas, haut, propose, dernier, exemples, variantes }) => ({ cle, libelle, n, mediane, bas, haut, propose, dernier, exemples, variantes }));
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <BaremeClient types={types} nbTravaux={historique.length} visuel={momentQuebec()} nomEntreprise={nomEntreprise} />
    </div>
  );
}

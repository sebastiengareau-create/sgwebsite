import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { lireParametre } from "@/lib/parametres";
import { inspectionActive, lireGrilles, lireSeuils, CLE_GRILLES } from "@/lib/inspections";
import { liensReglages } from "@/lib/menuReglages";
import EnTete from "../../../components/EnTete";
import EditeurGrilles from "./EditeurGrilles";

// Paramètres → Grilles d'inspection : les grilles que le technicien choisit
// en commençant une inspection sur un bon (lib/grillesInspection.js)
export default async function PageGrillesInspection() {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "parametres"))) redirect("/gerant");
  if (!(await inspectionActive())) redirect("/gerant/parametres");

  const [grilles, reglage, seuils, liens] = await Promise.all([lireGrilles(), lireParametre(CLE_GRILLES), lireSeuils(), liensReglages(session)]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <EditeurGrilles grillesInitiales={grilles} personnalisees={!!reglage} seuilsInitiaux={seuils} liens={liens} />
    </div>
  );
}

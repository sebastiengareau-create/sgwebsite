import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection, estGerantOuDev } from "@/lib/auth";
import { courrielConfigure } from "@/lib/courrielDocuments";
import { lireParametre } from "@/lib/parametres";
import { MAX_PAR_JOUR } from "@/lib/rappelsEntretien";
import { chargerRappels } from "@/lib/tableauRappels";
import EnTete from "../../../components/EnTete";
import RappelsClient from "./RappelsClient";

// Rappels d'entretien : les clients qui ne sont pas revenus depuis un certain
// temps, et le courriel qui les invite à reprendre rendez-vous — voir
// lib/rappelsEntretien.js
export default async function RappelsEntretien() {
  const session = await obtenirSession();
  if (!session) redirect("/login");
  if (!(await aAccesSection(session, "clients"))) redirect("/mecanicien");

  const [donnees, bons, calendrier, moduleCalendrier, pneus] = await Promise.all([chargerRappels(), aAccesSection(session, "operations"), aAccesSection(session, "calendrier"), lireParametre("module_calendrier"), aAccesSection(session, "pneus")]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <RappelsClient
        {...donnees} courrielConfigure={courrielConfigure()} peutRegler={estGerantOuDev(session)} parJour={MAX_PAR_JOUR}
        acces={{ bons, calendrier: calendrier && moduleCalendrier !== "inactif", pneus }} heure={new Date().toISOString()}
      />
    </div>
  );
}

import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { chargerReglagesDisponibilites } from "@/lib/disponibilites";
import { chargerSymptomes } from "@/lib/symptomesWeb";
import { liensReglages } from "@/lib/menuReglages";
import EnTete from "../../../components/EnTete";
import ParametresWebClient from "./ParametresWebClient";

// Réservations en ligne : ce que le site offre aux clients — les services et
// l'option « Dites-nous les symptômes », gérés ici — et un rappel des heures
// d'ouverture, réglées dans Paramètres.
export default async function ParametresWeb() {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "calendrier"))) redirect("/mecanicien");

  const parametreCalendrier = await prisma.parametre.findUnique({ where: { cle: "module_calendrier" } });
  if (parametreCalendrier?.valeur === "inactif") redirect("/secretaire");

  const [services, symptomes, reglages, accesParametres, liens] = await Promise.all([
    prisma.serviceWeb.findMany({ orderBy: [{ actif: "desc" }, { nom: "asc" }] }),
    chargerSymptomes(prisma),
    chargerReglagesDisponibilites(),
    aAccesSection(session, "parametres"),
    liensReglages(session),
  ]);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <ParametresWebClient services={services} symptomes={symptomes} reglages={reglages} accesParametres={accesParametres} liens={liens} />
    </div>
  );
}

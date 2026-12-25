import { obtenirSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import EnTete from "../../../components/EnTete";
import RendezVousForm from "./RendezVousForm";

// ?client=<id> : le rendez-vous est pour lui (accueil des Clients)
export default async function NouveauRendezVousPage(props) {
  const { client } = (await props.searchParams) || {};
  const session = await obtenirSession();

  const parametreCalendrier = await prisma.parametre.findUnique({ where: { cle: "module_calendrier" } });
  if (parametreCalendrier?.valeur === "inactif") redirect("/secretaire");

  const clients = await prisma.client.findMany({
    include: { vehicules: { orderBy: { creeLe: "desc" } } },
    orderBy: { nom: "asc" },
  });

  // Employés actifs : choix du mécanicien assigné (nom et rôle seulement)
  const employes = await prisma.user.findMany({ where: { actif: true }, select: { id: true, nom: true, role: true }, orderBy: { nom: "asc" } });

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <RendezVousForm clientsExistants={clients} employes={employes} clientInitial={(typeof client === "string" && clients.find((c) => c.id === client)) || null} />
    </div>
  );
}

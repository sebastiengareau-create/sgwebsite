import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { bonsOuverts } from "@/lib/tableauBons";
import EnTete from "../../components/EnTete";
import NouveauBonForm from "./NouveauBonForm";

// ?client=<id> : le bon est pour lui (accueil des Clients)
export default async function NouveauBonPage(props) {
  const { client } = (await props.searchParams) || {};
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) redirect("/login");
  const [clients, moduleCalendrier, cartes] = await Promise.all([
    prisma.client.findMany({
      include: { vehicules: { orderBy: { creeLe: "desc" } } },
      orderBy: { nom: "asc" },
    }),
    prisma.parametre.findUnique({ where: { cle: "module_calendrier" } }),
    bonsOuverts(), // sur les planchettes du bandeau, à côté du nouveau
  ]);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <NouveauBonForm clientsExistants={clients} cartes={cartes} calendrierActif={moduleCalendrier?.valeur !== "inactif"} clientInitial={typeof client === "string" ? client : null} />
    </div>
  );
}

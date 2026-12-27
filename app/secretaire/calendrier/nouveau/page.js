import { obtenirSession, aAccesSection } from "@/lib/auth";
import { estJour } from "@/lib/calendrierVisuel";
import { dateAujourdhuiQuebec } from "@/lib/temps";
import { chargerCalendrier } from "@/lib/tableauCalendrier";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import EnTete from "../../../components/EnTete";
import RendezVousForm from "./RendezVousForm";

// ?client=<id> : le rendez-vous est pour lui (accueil des Clients) ; ?vehicule=
// et ?motif= : son véhicule et le travail (Entreposage de pneus) ; ?date=,
// ?heure= et ?employe= : la place libre choisie au calendrier
export default async function NouveauRendezVousPage(props) {
  const { client, vehicule, motif, date, heure, employe } = (await props.searchParams) || {};
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "calendrier"))) redirect("/mecanicien");

  const parametreCalendrier = await prisma.parametre.findUnique({ where: { cle: "module_calendrier" } });
  if (parametreCalendrier?.valeur === "inactif") redirect("/secretaire");

  // employes : les actifs, pour le mécanicien assigné (nom et rôle seulement) ;
  // rdvs : les clients attendus, sur les autres panneaux du bandeau
  const [clients, { rdvs, employes }] = await Promise.all([
    prisma.client.findMany({ include: { vehicules: { orderBy: { creeLe: "desc" } } }, orderBy: { nom: "asc" } }),
    chargerCalendrier(dateAujourdhuiQuebec()),
  ]);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <RendezVousForm
        clientsExistants={clients} employes={employes} rdvs={rdvs} heureServeur={new Date().toISOString()} clientInitial={(typeof client === "string" && clients.find((c) => c.id === client)) || null}
        vehiculeInitial={typeof vehicule === "string" ? vehicule : null} motifInitial={typeof motif === "string" ? motif.slice(0, 200) : ""}
        place={{ date: estJour(date) ? date : null, heure: /^([01]\d|2[0-3]):[0-5]\d$/.test(heure) ? heure : null, employeId: employes.some((e) => e.id === employe) ? employe : null }}
      />
    </div>
  );
}

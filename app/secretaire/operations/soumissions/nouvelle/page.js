import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection, estGerantOuDev } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CLIENT } from "@/lib/client";
import { inventairePourSoumission } from "@/lib/soumissions";
import { soumissionsOuvertes } from "@/lib/tableauSoumissions";
import EnTete from "../../../../components/EnTete";
import SoumissionForm from "./SoumissionForm";

// ?client=<id>, ?vehicule=<id> et ?travail= : la soumission commencée pour lui
// (des pneus à remplacer, Entreposage de pneus)
export default async function NouvelleSoumissionPage(props) {
  const { client, vehicule, travail } = (await props.searchParams) || {};
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) redirect("/login");
  const [clients, parametres, inventaire, cartes] = await Promise.all([
    prisma.client.findMany({ orderBy: { nom: "asc" }, include: { vehicules: { orderBy: { creeLe: "desc" } } } }),
    prisma.parametre.findMany(),
    // Profil rentabiliteBonEtSoumission, gérant : coûtants des pièces, pour la rentabilité de la soumission
    inventairePourSoumission({ avecCoutant: CLIENT.rentabiliteBonEtSoumission && estGerantOuDev(session) }),
    soumissionsOuvertes(), // sur les autres papiers du bandeau
  ]);
  const dict = Object.fromEntries(parametres.map((p) => [p.cle, p.valeur]));
  const tauxHoraireClient = Number(dict.taux_horaire_client || 195);
  const tpsTaux = Number(dict.tps_taux || 5);
  const tvqTaux = Number(dict.tvq_taux || 9.975);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <SoumissionForm depart={{ client: clients.find((c) => c.id === client) || null, vehiculeId: vehicule, travail: typeof travail === "string" ? travail.slice(0, 200) : "" }} cartes={cartes} rentabilite={CLIENT.rentabiliteBonEtSoumission && estGerantOuDev(session)} coutHoraireMecanicien={Number(dict.cout_horaire_mecanicien || 95)} clientsExistants={clients} inventaire={inventaire} tauxHoraireClient={tauxHoraireClient} tpsTaux={tpsTaux} tvqTaux={tvqTaux} tpsNumero={dict.tps_numero || ""} tvqNumero={dict.tvq_numero || ""} />
    </div>
  );
}

import { obtenirSession, aAccesSection, estGerantOuDev } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import { CLIENT } from "@/lib/client";
import { photosVehicules } from "@/lib/tableauClients";
import { AVEC_TOUT, presenterVehicule } from "@/lib/tableauVehiculesVente";
import { obtenirClientInterne } from "@/lib/vehiculesAVendre";
import { ordonnerVehicules } from "@/lib/vehiculesVenteVisuel";
import { assurerComptesTresorerie, obtenirComptesTresoreriePourSelection } from "@/lib/tresorerie";
import EnTete from "../../../../components/EnTete";
import VehiculeVenteDetailClient from "./VehiculeVenteDetailClient";
import { voisinsFiche } from "@/lib/navigationFiches";
import NavigationFiches from "../../../../components/NavigationFiches";

export default async function DetailVehiculeVente(props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "inventaire"))) redirect("/mecanicien");
  if (!CLIENT.vehiculesAVendre) redirect("/secretaire/inventaire");
  const { faire } = await props.searchParams;

  // Les autres du même statut : les pancartes du bandeau, et l'ordre de la liste
  const [trouve, photos] = await Promise.all([prisma.vehiculeVente.findUnique({ where: { id: params.id }, include: AVEC_TOUT }), photosVehicules()]);
  if (!trouve) notFound();
  const vv = presenterVehicule(trouve, photos);
  const interne = await obtenirClientInterne();
  await assurerComptesTresorerie();
  const [autres, clients, comptesTresorerie, parametres] = await Promise.all([
    prisma.vehiculeVente.findMany({ where: { statut: trouve.statut }, include: AVEC_TOUT, orderBy: { creeLe: "desc" } }),
    vv.vente ? [] : prisma.client.findMany({
      where: { id: { not: interne.id } },
      select: { id: true, nom: true, telephone: true, numero: true },
      orderBy: { nom: "asc" },
    }),
    obtenirComptesTresoreriePourSelection(),
    prisma.parametre.findMany({ where: { cle: { in: ["tps_taux", "tvq_taux"] } } }),
  ]);
  const ordre = ordonnerVehicules(autres.map((v) => presenterVehicule(v, photos))), ou = ordre.findIndex((v) => v.id === vv.id);
  const dict = Object.fromEntries(parametres.map((p) => [p.cle, p.valeur]));

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <VehiculeVenteDetailClient
        key={vv.id}
        vv={vv}
        voisins={[...ordre.slice(ou + 1), ...ordre.slice(0, ou)].slice(0, 2)}
        clients={clients}
        comptesTresorerie={comptesTresorerie}
        taux={{ tps: Number(dict.tps_taux || 5), tvq: Number(dict.tvq_taux || 9.975) }}
        peutBon={await aAccesSection(session, "operations")}
        estGerant={estGerantOuDev(session)}
        faire={typeof faire === "string" ? faire : ""}
        heure={new Date().toISOString()}
      />
      <NavigationFiches cle="vehicules-vente" idCourant={vv.id} base="/secretaire/inventaire/vehicules" voisinsParDefaut={voisinsFiche(ordre.map((v) => v.id), vv.id)} />
    </div>
  );
}

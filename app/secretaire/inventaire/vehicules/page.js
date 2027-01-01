import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { CLIENT } from "@/lib/client";
import { AVEC_TOUT, presenterVehicule } from "@/lib/tableauVehiculesVente";
import { photosVehicules } from "@/lib/tableauClients";
import { assurerComptesVehiculesAVendre, calculerAlignementVehicules, moduleComptabiliteActif } from "@/lib/vehiculesAVendre";
import EnTete from "../../../components/EnTete";
import VehiculesVenteClient from "./VehiculesVenteClient";

export default async function VehiculesAVendre(props) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "inventaire"))) redirect("/mecanicien");
  if (!CLIENT.vehiculesAVendre) redirect("/secretaire/inventaire");
  const { voir, nouveau } = await props.searchParams;
  // Comptes et poste « Achat de véhicule à vendre » prêts avant la saisie
  // de la facture d'achat dans les comptes à payer
  await assurerComptesVehiculesAVendre();

  const compta = await moduleComptabiliteActif();
  const [liste, photos, alignement, factures, bons] = await Promise.all([
    prisma.vehiculeVente.findMany({ include: AVEC_TOUT, orderBy: { creeLe: "desc" } }),
    photosVehicules(),
    // Coûtant en stock vs compte 1250 (seulement si la comptabilité est active)
    compta ? calculerAlignementVehicules() : null,
    aAccesSection(session, "fournisseurs"),
    aAccesSection(session, "operations"),
  ]);
  const vehicules = liste.map((vv) => presenterVehicule(vv, photos));

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <VehiculesVenteClient vehicules={vehicules} alignement={alignement} acces={{ factures: factures && compta, bons }} initial={typeof voir === "string" ? voir : ""} nouveauOuvert={nouveau === "1"} heure={new Date().toISOString()} />
    </div>
  );
}

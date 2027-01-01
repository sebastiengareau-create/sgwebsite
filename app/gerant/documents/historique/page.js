import { redirect } from "next/navigation";
import { obtenirSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { destinatairesPermis } from "@/lib/documentsServeur";
import EnTete from "../../../components/EnTete";
import HistoriqueClient from "./HistoriqueClient";

const NB_ENVOIS = 100;

// Courriels envoyés depuis Documents — seulement aux destinataires que la
// personne peut gérer (employés ou clients)
export default async function HistoriqueCourriels() {
  const session = await obtenirSession();
  if (!session) redirect("/login");
  const permis = await destinatairesPermis(session);
  if (permis.length === 0) redirect("/gerant");
  const envois = await prisma.envoiCourrielDocument.findMany({ where: { destinataire: { in: permis } }, orderBy: { creeLe: "desc" }, take: NB_ENVOIS });
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <HistoriqueClient envois={envois} max={NB_ENVOIS} />
    </div>
  );
}

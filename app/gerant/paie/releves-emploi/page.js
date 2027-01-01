import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { obtenirSession } from "@/lib/auth";
import { accesPaieActif } from "@/lib/accesPaie";
import EnTete from "../../../components/EnTete";
import RelevesClient from "./RelevesClient";

export const metadata = { title: "Relevés d'emploi" };

// Relevés d'emploi (RE) : un par départ d'employé, préparé à partir de ses
// paies puis téléversé dans RE Web (lib/releveEmploi.js)
export default async function RelevesEmploi() {
  const session = await obtenirSession();
  if (!(await accesPaieActif(session))) redirect("/gerant");
  const [releves, employes] = await Promise.all([
    prisma.releveEmploi.findMany({ select: { id: true, statut: true, raison: true, numeroSerie: true, dernierJourPaye: true, creeLe: true, employe: { select: { id: true, nom: true } } }, orderBy: { creeLe: "desc" } }),
    prisma.user.findMany({ where: { paies: { some: { statut: "VERSEE" } } }, select: { id: true, nom: true, actif: true }, orderBy: [{ actif: "asc" }, { nom: "asc" }] }),
  ]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <RelevesClient releves={JSON.parse(JSON.stringify(releves))} employes={employes} />
    </div>
  );
}

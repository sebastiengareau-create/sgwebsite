import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import EnTete from "../../../components/EnTete";
import { aujourdhuiQuebec } from "@/lib/abonnementsCalculs";
import { exigerAccesAbo, simple } from "../../acces";
import ClientClient from "./ClientClient";

// Fiche d'un client des abonnements
export default async function FicheClientAbo(props) {
  const session = await exigerAccesAbo();
  const { id } = await props.params;
  const client = await prisma.client.findUnique({
    where: { id },
    select: {
      id: true, numero: true, nom: true, courriel: true, telephone: true, adresse: true, ville: true, province: true, codePostal: true, creeLe: true,
      abonnements: { orderBy: { creeLe: "asc" }, include: { lignes: { select: { quantite: true, prixUnitaire: true } }, ententes: { orderBy: { creeLe: "desc" }, take: 1, select: { statut: true } } } },
      facturesAbonnement: {
        orderBy: { dateEmission: "desc" },
        select: { id: true, numero: true, statut: true, dateEmission: true, dateEcheance: true, periodeDebut: true, periodeFin: true, total: true, montantPaye: true, envoyeeLe: true },
      },
    },
  });
  if (!client) notFound();
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <ClientClient {...simple({ client, aujourdhui: aujourdhuiQuebec() })} />
    </div>
  );
}

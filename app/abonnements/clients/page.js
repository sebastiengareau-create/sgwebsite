import { prisma } from "@/lib/prisma";
import EnTete from "../../components/EnTete";
import { aujourdhuiQuebec } from "@/lib/abonnementsCalculs";
import { exigerAccesAbo, simple } from "../acces";
import ClientsClient from "./ClientsClient";

// Clients des abonnements : coordonnées, forfaits, solde
export default async function ClientsAbonnements() {
  const session = await exigerAccesAbo();
  const clients = await prisma.client.findMany({
    select: {
      id: true, numero: true, nom: true, courriel: true, telephone: true, ville: true,
      abonnements: { select: { id: true, statut: true, titre: true, frequence: true, lignes: { select: { quantite: true, prixUnitaire: true } } } },
      facturesAbonnement: { where: { statut: "IMPAYEE" }, select: { total: true, montantPaye: true, statut: true, dateEcheance: true } },
    },
    orderBy: { nom: "asc" },
    take: 3000,
  });
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <ClientsClient {...simple({ clients, aujourdhui: aujourdhuiQuebec() })} />
    </div>
  );
}

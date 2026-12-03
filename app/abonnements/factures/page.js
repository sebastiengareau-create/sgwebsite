import { prisma } from "@/lib/prisma";
import EnTete from "../../components/EnTete";
import { aujourdhuiQuebec } from "@/lib/abonnementsCalculs";
import { exigerAccesAbo, simple } from "../acces";
import FacturesClient from "./FacturesClient";

// Toutes les factures d'abonnement et ponctuelles
export default async function FacturesAbonnements(props) {
  const session = await exigerAccesAbo();
  const params = await props.searchParams;
  const factures = await prisma.factureAbonnement.findMany({
    include: { client: { select: { id: true, nom: true } }, abonnement: { select: { titre: true } } },
    orderBy: { dateEmission: "desc" },
    take: 5000,
  });
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <FacturesClient {...simple({ factures, aujourdhui: aujourdhuiQuebec(), vue: params?.vue || "ouvertes" })} />
    </div>
  );
}

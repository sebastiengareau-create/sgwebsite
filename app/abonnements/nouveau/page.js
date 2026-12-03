import { prisma } from "@/lib/prisma";
import EnTete from "../../components/EnTete";
import { lireReglagesAbo } from "@/lib/abonnements";
import { aujourdhuiQuebec } from "@/lib/abonnementsCalculs";
import { exigerAccesAbo, simple } from "../acces";
import NouvelAbonnementClient from "./NouvelAbonnementClient";

export default async function NouvelAbonnement(props) {
  const session = await exigerAccesAbo();
  const params = await props.searchParams;
  const [clients, reglages] = await Promise.all([
    prisma.client.findMany({ select: { id: true, nom: true, courriel: true }, orderBy: { nom: "asc" }, take: 3000 }),
    lireReglagesAbo(),
  ]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <NouvelAbonnementClient {...simple({ clients, reglages, aujourdhui: aujourdhuiQuebec(), clientId: params?.client || "" })} />
    </div>
  );
}

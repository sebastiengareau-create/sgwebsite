import { prisma } from "@/lib/prisma";
import EnTete from "../../../components/EnTete";
import { lireReglagesAbo } from "@/lib/abonnements";
import { aujourdhuiQuebec } from "@/lib/abonnementsCalculs";
import { exigerAccesAbo, simple } from "../../acces";
import NouvelleFactureClient from "./NouvelleFactureClient";

// Facture ponctuelle : frais d'installation, formation, heures de travail…
export default async function NouvelleFacture(props) {
  const session = await exigerAccesAbo();
  const params = await props.searchParams;
  const [clients, abonnements, reglages] = await Promise.all([
    prisma.client.findMany({ select: { id: true, nom: true, courriel: true }, orderBy: { nom: "asc" }, take: 3000 }),
    prisma.abonnement.findMany({ select: { id: true, clientId: true, titre: true, contactCourriel: true }, orderBy: { creeLe: "asc" } }),
    lireReglagesAbo(),
  ]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <NouvelleFactureClient {...simple({ clients, abonnements, reglages, aujourdhui: aujourdhuiQuebec(), clientId: params?.client || "", abonnementId: params?.abonnement || "", courriel: Boolean(process.env.RESEND_API_KEY) })} />
    </div>
  );
}

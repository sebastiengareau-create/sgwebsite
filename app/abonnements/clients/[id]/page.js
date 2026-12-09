import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import EnTete from "../../../components/EnTete";
import { aujourdhuiQuebec } from "@/lib/abonnementsCalculs";
import { listerDepenses, contexteDepenses } from "@/lib/abonnements";
import { lireReglagesAboAuto } from "@/lib/abonnementsAuto";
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
      installationAbo: { select: { projetRailway: true, adresseRailway: true, adresseRailway2: true, logiciel: true, baseDonnees: true } },
      abonnements: { orderBy: { creeLe: "asc" }, include: { lignes: { select: { quantite: true, prixUnitaire: true } }, ententes: { orderBy: { creeLe: "desc" }, take: 1, select: { statut: true } } } },
      facturesAbonnement: {
        orderBy: { dateEmission: "desc" },
        select: { id: true, numero: true, statut: true, dateEmission: true, dateEcheance: true, periodeDebut: true, periodeFin: true, sousTotal: true, total: true, montantPaye: true, envoyeeLe: true },
      },
    },
  });
  if (!client) notFound();
  const [depenses, contexte, auto] = await Promise.all([listerDepenses({ clientId: id }), contexteDepenses(), lireReglagesAboAuto()]);
  // Un client tout neuf (sans abonnement ni facture) : offert quand même dans ses dépenses
  if (!contexte.clients.some((x) => x.id === id)) contexte.clients.push({ id, nom: client.nom, actif: false });
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <ClientClient {...simple({ client, depenses, contexte, auto, aujourdhui: aujourdhuiQuebec() })} />
    </div>
  );
}

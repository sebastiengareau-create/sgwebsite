import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import EnTete from "../../../components/EnTete";
import { aujourdhuiQuebec } from "@/lib/abonnementsCalculs";
import { listerDepenses, contexteDepenses } from "@/lib/abonnements";
import { lireReglagesAboAuto } from "@/lib/abonnementsAuto";
import { documentsClient } from "@/lib/abonnementsEnvois";
import { courrielConfigure, courrielValide } from "@/lib/courrielDocuments";
import { parcOffert, lireInstallation, lienComparaison } from "@/lib/parcInstallations";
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
        select: { id: true, numero: true, statut: true, dateEmission: true, dateEcheance: true, periodeDebut: true, periodeFin: true, sousTotal: true, total: true, montantPaye: true, envoyeeLe: true, rappelEnvoyeLe: true },
      },
    },
  });
  if (!client) notFound();
  const parc = parcOffert();
  const [depenses, contexte, auto, envoyes, bibliotheque, installation] = await Promise.all([
    listerDepenses({ clientId: id }), contexteDepenses(), lireReglagesAboAuto(), documentsClient(id),
    prisma.documentAbo.findMany({ orderBy: { creeLe: "desc" }, select: { id: true, titre: true, description: true, taille: true } }),
    parc ? lireInstallation(id) : null,
  ]);
  // Parc des installations : l'installation avec son état (jamais le jeton)
  if (parc) client.installationAbo = installation ? { ...installation, lienGithub: lienComparaison(installation) } : null;
  // Courriel où partent les documents : celui de facturation d'un abonnement actif, sinon le sien
  const actif = client.abonnements.find((a) => a.statut === "ACTIF") || client.abonnements[client.abonnements.length - 1];
  const courrielDefaut = [actif?.contactCourriel, client.courriel].find(courrielValide) || "";
  // Un client tout neuf (sans abonnement ni facture) : offert quand même dans ses dépenses
  if (!contexte.clients.some((x) => x.id === id)) contexte.clients.push({ id, nom: client.nom, actif: false });
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <ClientClient {...simple({ client, depenses, contexte, auto, aujourdhui: aujourdhuiQuebec(), envoyes, bibliotheque, courriel: courrielConfigure(), courrielDefaut, parc, maintenant: new Date().toISOString() })} />
    </div>
  );
}

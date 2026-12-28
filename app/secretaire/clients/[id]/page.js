import { notFound, redirect } from "next/navigation";
import { adresseDeLaRequete } from "@/lib/adressePublique";
import { aAccesSection, estGerantOuDev, obtenirSession } from "@/lib/auth";
import { obtenirInfosEntreprise } from "@/lib/config";
import { courrielConfigure } from "@/lib/courrielDocuments";
import { peutGererDestinataire } from "@/lib/documentsServeur";
import { voisinsFiche } from "@/lib/navigationFiches";
import { lireParametre } from "@/lib/parametres";
import { lienPortailClient, portailActif } from "@/lib/portailClient";
import { prisma } from "@/lib/prisma";
import { apercuDuClient, chargerClients } from "@/lib/tableauClients";
import { assurerComptesTresorerie, obtenirComptesTresoreriePourSelection } from "@/lib/tresorerie";
import EnTete from "../../../components/EnTete";
import NavigationFiches from "../../../components/NavigationFiches";
import ClientDetailClient from "./ClientDetailClient";

const FACTURE = { select: { numero: true, bonId: true } };
const VEHICULE = { id: true, annee: true, marque: true, modele: true, version: true, plaque: true };

export default async function DetailClientPage(props) {
  const { id } = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "clients"))) redirect("/mecanicien");

  const dossier = await prisma.client.findUnique({
    where: { id },
    select: {
      id: true, numero: true, nom: true, telephone: true, courriel: true, adresse: true, ville: true, province: true, codePostal: true, garantieProlongee: true, jetonPortail: true, portailVuLe: true,
      bons: {
        orderBy: { creeLe: "desc" },
        select: { id: true, numero: true, statut: true, creeLe: true, vehiculeId: true, vehicule: { select: VEHICULE }, facture: { select: { statut: true, totalAvecTaxes: true, dateEmission: true, datePaiement: true } } },
      },
      soumissions: { orderBy: { creeLe: "desc" }, select: { id: true, numero: true, statut: true, bonId: true, creeLe: true, envoyeeLe: true, reponseClient: true, vehiculeInfo: true } },
      vehicules: { include: { _count: { select: { bons: true } } }, orderBy: { creeLe: "desc" } },
      // Crédit client (lib/creditClient.js) : historique, le plus récent en haut
      credits: { include: { compteTresorerie: { select: { nom: true } }, facture: FACTURE, paiementFacture: { select: { facture: FACTURE } } }, orderBy: { date: "desc" } },
    },
  });
  if (!dossier) notFound();

  const [bons, calendrier, moduleCalendrier, lettre, avecPortail, entreprise, ordre] = await Promise.all([
    aAccesSection(session, "operations"), aAccesSection(session, "calendrier"), lireParametre("module_calendrier"), peutGererDestinataire(session, "CLIENT"), portailActif(), obtenirInfosEntreprise(),
    prisma.client.findMany({ select: { id: true }, orderBy: { nom: "asc" } }),
  ]);
  if (bons) await assurerComptesTresorerie();
  const [{ clients: [situation] }, detail, comptesTresorerie] = await Promise.all([chargerClients(id), apercuDuClient(id), bons ? obtenirComptesTresoreriePourSelection() : []]);
  if (!situation || !detail) notFound(); // supprimé entretemps
  const { jetonPortail, portailVuLe, ...client } = dossier;
  const portail = avecPortail && {
    lien: jetonPortail ? lienPortailClient(jetonPortail, await adresseDeLaRequete()) : null, vuLe: portailVuLe, courrielPret: courrielConfigure(), nomEntreprise: entreprise.nomEntreprise,
  };

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <ClientDetailClient
        key={id} client={client} situation={situation} detail={detail} comptesTresorerie={comptesTresorerie} nomEntreprise={entreprise.nomEntreprise} portail={portail || null}
        acces={{ bons, calendrier: calendrier && moduleCalendrier !== "inactif", lettre, geste: estGerantOuDev(session) }} heure={new Date().toISOString()}
      />
      <NavigationFiches cle="clients" idCourant={id} base="/secretaire/clients" voisinsParDefaut={voisinsFiche(ordre.map((c) => c.id), id)} />
    </div>
  );
}

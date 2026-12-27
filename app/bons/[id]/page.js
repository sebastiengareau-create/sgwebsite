import { notFound, redirect } from "next/navigation";
import { peutGererJobsDeplacement } from "@/lib/envois";
import { obtenirSession, estGerantOuDev, estNiveauMaxOuDev, aAccesSection, ROLES_VALIDES } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { obtenirInfosEntreprise } from "@/lib/config";
import { lireParametres } from "@/lib/parametres";
import { assurerPlanComptable, COMPTES_REVENU_RESERVES } from "@/lib/comptabilite";
import { CLE as CLE_SITES_PIECES, lireSites } from "@/lib/recherchePieces";
import { assurerComptesTresorerie, obtenirComptesTresoreriePourSelection } from "@/lib/tresorerie";
import { CLIENT } from "@/lib/client";
import { kitsDisponibles } from "@/lib/kits";
import { soldeCredit } from "@/lib/creditClient";
import { inspectionActive, lireGrilles } from "@/lib/inspections";
import { pointsARevoir } from "@/lib/rappelsInspection";
import { pneusActif, lirePrixSaison, lirePlanEntrepot, lireSeuilsPneus, emplacementsOccupes } from "@/lib/pneus";
import { paiementEnLigneActif } from "@/lib/paiementEnLigne";
import { resumeGrilles } from "@/lib/grillesInspection";
import EnTete from "../../components/EnTete";
import BonDetailClient from "../BonDetailClient";
import { ORDRE_TACHES } from "@/lib/ordreTaches";
import { historiqueTemps } from "@/lib/baremeTempsDonnees";
import { estimerTemps } from "@/lib/baremeTemps";
import { estLignePieceSoumission } from "@/lib/piecesSoumission";
import { tempsPrevus } from "@/lib/suiviBon";
import { ficheVehicule, photoVehicule } from "@/lib/apercuVehicule";

export default async function DetailBonPage(props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!session) redirect("/login");

  // Tout ce qui ne dépend pas du bon est lu en parallèle avec lui, plutôt
  // qu'une lecture après l'autre
  const [
    bon, inventaireBrut, employes, postesRevenu, comptesTresorerie, dict,
    peutModifier, peutEnvoyer, peutCommander, { nomEntreprise }, moduleInspection, modulePneus, paiementEnLigne,
  ] = await Promise.all([
    prisma.bonTravail.findUnique({
      where: { id: params.id },
      include: {
        client: { include: { vehicules: { orderBy: { creeLe: "desc" } } } },
        vehicule: true,
        vehiculeVente: { select: { id: true, numero: true, vehicule: true } },
        // Positions seulement : les images se chargent sur demande
        photosArrivee: { select: { id: true, position: true, ajouteeLe: true } },
        problemes: {
          orderBy: ORDRE_TACHES,
          include: {
            // Sans les images : chacune se charge à part (GET …/photos/[photoId])
            photos: { select: { id: true } },
            retourPiece: { select: { numero: true, nom: true } }, // retour d'une pièce hors inventaire (lib/retours.js)
            pieces: { include: { piece: true } },
            entreesTemps: { include: { employe: true } },
            // Inspection donnée en tâche : où elle en est
            inspection: { select: { id: true, statut: true, points: { select: { etat: true } } } },
          },
        },
        facture: {
          include: {
            paiements: { include: { compteTresorerie: { select: { nom: true } }, depot: { select: { datePaiement: true } } }, orderBy: { datePaiement: "asc" } },
            // Excédents de paiement gardés en crédit client (lib/creditClient.js)
            creditsTropPaye: { where: { type: "TROP_PAYE" }, include: { compteTresorerie: { select: { nom: true } } }, orderBy: { date: "asc" } },
          },
        },
        // Dépôts reçus avant la facture (lib/depots.js)
        depots: {
          include: { compteTresorerie: { select: { nom: true } }, paiementFacture: { select: { montant: true } }, creditClient: { select: { montant: true } } },
          orderBy: { datePaiement: "asc" },
        },
        piecesACommander: {
          orderBy: { creeLe: "asc" },
          include: {
            piece: { select: { id: true, nom: true, numero: true, qte: true, actif: true } },
            pieceUtilisee: { select: { id: true, bo: true, problemeId: true } },
            commande: { select: { id: true, numero: true, statut: true, depenses: { select: { id: true, statut: true } } } },
          },
        },
        // Fichiers joints au rendez-vous d'où vient le bon : noms seulement
        rendezVous: { select: { fichiers: { select: { id: true, nom: true }, orderBy: { creeLe: "asc" } } } },
        // Inspections numériques : de quoi résumer chacune sur la carte du bon
        inspections: {
          orderBy: { creeLe: "asc" },
          select: {
            id: true, titre: true, statut: true, creeLe: true, envoyeeLe: true, reponseClient: true, problemeId: true,
            points: { select: { etat: true, approbation: true, problemeId: true } },
          },
        },
      },
    }),
    // Seulement ce qu'utilisent le choix de pièce, le scan et les pièces à
    // commander (AjoutPiece, PiecesACommander) — l'inventaire peut compter
    // des milliers de pièces, envoyées à chaque ouverture d'un bon
    prisma.piece.findMany({
      where: { actif: true },
      select: {
        id: true, nom: true, numero: true, autresNumeros: true, codeBarre: true, qte: true, prix: true, estKit: true, fraction: true, actif: true, fournisseurId: true,
        fournisseurs: { select: { numeroFournisseur: true, fournisseurId: true } },
        composantsKit: { select: { pieceId: true, qte: true, piece: { select: { qte: true } } } },
      },
      orderBy: { nom: "asc" },
    }),
    // Tous les employés actifs (pas seulement les mécaniciens) peuvent se voir
    // attribuer du temps manuellement sur une tâche.
    prisma.user.findMany({
      where: { actif: true, role: { in: ROLES_VALIDES } },
      select: { id: true, nom: true },
      orderBy: { nom: "asc" },
    }),
    // Inclut aussi les comptes désactivés (affichés grisés, non sélectionnables)
    // pour qu'une tâche déjà classée dessus ne se retrouve jamais avec une
    // valeur qui ne correspond à aucune option affichée.
    assurerPlanComptable().then(() => prisma.compte.findMany({
      where: { type: "REVENU", numero: { notIn: COMPTES_REVENU_RESERVES } },
      orderBy: { numero: "asc" },
    })),
    assurerComptesTresorerie().then(() => obtenirComptesTresoreriePourSelection()),
    lireParametres(["taux_horaire_client", "cout_horaire_mecanicien", "tps_taux", "tvq_taux", "tps_numero", "tvq_numero", CLE_SITES_PIECES]),
    aAccesSection(session, "operations"),
    peutGererJobsDeplacement(session),
    // « 🛒 Commander » une pièce à commander : circuit des commandes fournisseurs
    aAccesSection(session, "inventaire"),
    obtenirInfosEntreprise(), // signe les textos au client
    inspectionActive(),
    pneusActif(),
    paiementEnLigneActif(),
  ]);
  if (!bon) notFound();

  // N'importe quel mécanicien peut voir/travailler sur n'importe quel bon —
  // il n'y a plus d'assignation restrictive.

  // Un kit n'a pas de stock à lui : sa quantité est le nombre de kits que
  // le stock de ses pièces permet de faire (999 : kit sans pièce)
  const inventaire = inventaireBrut.map(({ composantsKit, ...p }) => (p.estKit ? { ...p, qte: kitsDisponibles(composantsKit) ?? 999 } : p));
  const tauxHoraireClient = Number(dict.taux_horaire_client || 195);
  const coutHoraireMecanicien = Number(dict.cout_horaire_mecanicien || 95);
  // Bon interne sur un véhicule à vendre : facturé sans taxes
  const tpsTaux = bon.vehiculeVente ? 0 : Number(dict.tps_taux || 5);
  const tvqTaux = bon.vehiculeVente ? 0 : Number(dict.tvq_taux || 9.975);
  const sitesPieces = lireSites(dict[CLE_SITES_PIECES]);
  const peutPoinconner = estGerantOuDev(session) || session.role === "MECANICIEN";
  const vehicule = bon.vehicule || bon.vehiculeVente?.vehicule || null;
  const [creditClient, fournisseurs, clients, grilles, aRevoir, jeux, reglagesPneus, photo, soumission] = await Promise.all([
    // Crédit du client disponible pour la facture (lib/creditClient.js)
    bon.vehiculeVenteId ? 0 : soldeCredit(bon.clientId),
    peutCommander
      ? prisma.fournisseur.findMany({ where: { actif: true }, select: { id: true, nom: true }, orderBy: { nom: "asc" } })
      : [],
    // Choix d'un autre client (« Changer » sous le nom) : bon modifiable seulement
    peutModifier && !bon.facture && !bon.vehiculeVenteId
      ? prisma.client.findMany({ select: { id: true, nom: true, numero: true, telephone: true }, orderBy: { nom: "asc" } })
      : [],
    // Grilles offertes pour commencer une inspection (Paramètres → Grilles d'inspection)
    moduleInspection ? lireGrilles().then(resumeGrilles) : [],
    // Points notés à surveiller aux visites précédentes de ce véhicule
    moduleInspection && bon.vehiculeId && !bon.comptoir
      ? pointsARevoir([bon.vehiculeId], { saufBonId: bon.id }).then((parVehicule) => parVehicule.get(bon.vehiculeId) || [])
      : [],
    // Pneus entreposés de ce véhicule (ou du client, sans véhicule précisé)
    modulePneus && !bon.comptoir
      ? prisma.jeuPneus.findMany({
          where: { clientId: bon.clientId, statut: { not: "REMIS" }, ...(bon.vehiculeId && { OR: [{ vehiculeId: bon.vehiculeId }, { vehiculeId: null }] }) },
          select: {
            id: true, numero: true, saison: true, dimension: true, marque: true, modele: true, statut: true, emplacement: true, quantite: true, jantes: true,
            usure: true, anneeFabrication: true, pneus: true, antivol: true, capteurs: true, enjoliveurs: true, couple: true, pression: true,
          },
          orderBy: { numero: "asc" },
        })
      : [],
    modulePneus && !bon.comptoir
      ? Promise.all([lirePrixSaison(), lirePlanEntrepot(), lireSeuilsPneus(), emplacementsOccupes()]).then(([prixSaison, plan, seuils, occupes]) => ({ prixSaison, plan, seuils, occupes }))
      : null,
    // Bandeau : la photo du véhicule, à l'arrivée ou à une autre visite
    bon.comptoir ? null : photoVehicule({ bonId: bon.id, vehiculeId: bon.vehiculeId }),
    // Temps promis au client, s'il vient d'une soumission
    bon.comptoir ? null : prisma.soumission.findUnique({ where: { bonId: bon.id }, select: { taches: { select: { description: true, tempsEstime: true, refusee: true } } } }),
  ]);

  // Barème de temps appris de l'atelier (lib/baremeTemps.js) : le temps
  // habituel de chaque tâche, d'après les travaux semblables déjà faits —
  // le bon lui-même écarté ; pas sur une facture comptoir
  const historique = bon.comptoir ? [] : await historiqueTemps();
  const bonAvecBareme = bon.comptoir ? bon : {
    ...bon,
    problemes: bon.problemes.map((pr) => (estLignePieceSoumission(pr) ? pr : { ...pr, bareme: estimerTemps(pr.description, historique, { sauf: bon.id, marque: bon.vehicule?.marque }) })),
  };

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <BonDetailClient
        bon={bonAvecBareme} vehicule={vehicule && ficheVehicule(vehicule, bon.kilometrage)} photo={photo} nomEntreprise={nomEntreprise} heure={new Date().toISOString()} moi={session.id}
        prevus={Object.fromEntries(bon.comptoir ? [] : tempsPrevus(bon, { soumission, historique }))}
        inventaire={inventaire} fournisseurs={fournisseurs} employes={employes} postesRevenu={postesRevenu} comptesTresorerie={comptesTresorerie} clients={clients} sitesPieces={sitesPieces}
        tauxHoraire={tauxHoraireClient} coutHoraire={coutHoraireMecanicien} creditClient={creditClient} paiementEnLigne={paiementEnLigne}
        taxes={{ tps: tpsTaux, tvq: tvqTaux, tpsNumero: dict.tps_numero || "", tvqNumero: dict.tvq_numero || "" }}
        droits={{ modifier: peutModifier, commander: peutCommander, envoyer: peutEnvoyer, poinconner: peutPoinconner, gerant: estGerantOuDev(session), arreterChrono: !!CLIENT.arretChronoNiveau4 && estNiveauMaxOuDev(session) }}
        inspection={moduleInspection ? { grilles, aRevoir } : null}
        pneus={reglagesPneus && { jeux, ...reglagesPneus }}
      />
    </div>
  );
}

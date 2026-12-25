import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { pageAccueil } from "@/lib/accueil";
import { bonsDuQuotidien, moisAnciensBons } from "@/lib/listeBons";
import EnTete from "../components/EnTete";
import OperationsTabs from "../components/OperationsTabs";
import FacturationPeriodes from "../components/FacturationPeriodes";
import ListeBonsClient from "./ListeBonsClient";
import BandeauPhoto from "../components/BandeauPhoto";
import { prisma } from "@/lib/prisma";
import { dateAujourdhuiQuebec, limitesJourQuebec } from "@/lib/temps";
import { ETATS_FICHE, choisirFiches, fichesDuRail, phraseComptoir } from "@/lib/bonsVisuel";
import { libelleVehicule } from "@/lib/vehicules";
import { separerPiecesSoumission } from "@/lib/piecesSoumission";
import { argent } from "@/lib/format";

const JOUR_COURT = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", timeZone: "America/Toronto" });

export default async function EspaceSecretaire(props) {
  const searchParams = await props.searchParams;
  const session = await obtenirSession();
  if (!session) redirect("/login");
  if (!(await aAccesSection(session, "operations"))) redirect(await pageAccueil(session));
  const filtre = searchParams?.statut;

  // Bons du quotidien, plus le nombre de bons facturés de chaque mois passé
  // (leurs dossiers se chargent à l'ouverture — voir lib/listeBons.js). Le
  // filtre (?statut=…) est appliqué côté client pour afficher le compte de
  // chaque catégorie, dont « Planifiés ».
  // En-tête : les bons ouverts sur les planchettes devant l'atelier
  // (BandeauPhoto.js), la phrase du comptoir (lib/bonsVisuel.js) et la
  // facturation du jour, de la semaine et du mois
  const { debut: debutJour, fin: finJour } = limitesJourQuebec(dateAujourdhuiQuebec());
  const [bons, moisAnciens, ouverts, chronos, factureJour, impayees] = await Promise.all([
    bonsDuQuotidien(),
    moisAnciensBons(),
    prisma.bonTravail.findMany({
      where: { statut: { in: ["EN_ATTENTE", "EN_COURS"] }, comptoir: false },
      select: { id: true, numero: true, statut: true, pretLe: true, datePrevue: true, clientNomAffiche: true, client: { select: { nom: true } }, vehicule: { select: { marque: true, modele: true, annee: true } } },
      orderBy: { creeLe: "asc" },
    }),
    prisma.entreeTemps.findMany({ where: { fin: null }, select: { probleme: { select: { bonId: true } } } }),
    prisma.facture.aggregate({ where: { dateEmission: { gte: debutJour, lte: finJour }, statut: { not: "ANNULEE" } }, _sum: { totalAvecTaxes: true } }),
    prisma.facture.findMany({ where: { statut: "IMPAYEE" }, select: { totalAvecTaxes: true, montantPaye: true } }),
  ]);
  const fiches = fichesDuRail(ouverts, new Set(chronos.map((c) => c.probleme?.bonId).filter(Boolean)), finJour);
  const factureAujourdhui = factureJour._sum.totalAvecTaxes || 0;
  const impaye = impayees.reduce((s, f) => s + Math.max(0, f.totalAvecTaxes - f.montantPaye), 0); // facture de retour (négative) : rien à encaisser
  // Bons prêts, ou au travail (chrono en marche) : dit sur leur carte
  const etats = Object.fromEntries(fiches.filter((f) => f.etat === "PRET" || f.etat === "TRAVAIL").map((f) => [f.id, f.etat]));
  const phrase = `${phraseComptoir({ fiches, factureAujourdhui })}${impaye > 0.005 ? ` ${argent(impaye, 0)} de factures impayées.` : ""}`;

  // Sur chaque planchette : le bon, son client, son véhicule, sa première
  // tâche (déjà lue pour la liste) et son état
  const parId = new Map(ouverts.map((b) => [b.id, b]));
  const premiereTache = new Map(bons.map((b) => [b.id, (separerPiecesSoumission(b.problemes).taches[0] || b.problemes[0])?.description]));
  const planchettes = (max) => choisirFiches(fiches, max).map((f) => ({
    id: f.id, href: `/bons/${f.id}`, texte: f.texte, genre: "planchette", entete: "Bon", numero: f.court, nom: f.nom || "Sans client",
    detail: libelleVehicule(parId.get(f.id).vehicule), note: premiereTache.get(f.id), couleur: ETATS_FICHE[f.etat].couleur,
    tampon: f.etat === "PLANIFIE" ? `Prévu ${JOUR_COURT.format(new Date(f.datePrevue))}` : ETATS_FICHE[f.etat].court,
  }));

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauPhoto decor="bons" titre="Bons de commande" phrase={phrase} papiers={planchettes(4)} papiersEtroit={planchettes(2)}><FacturationPeriodes bandeau /></BandeauPhoto>
      </div>
      <OperationsTabs bandeau={false} />
      <ListeBonsClient bons={bons} moisAnciens={moisAnciens} filtreActuel={filtre} etats={etats} />
    </div>
  );
}

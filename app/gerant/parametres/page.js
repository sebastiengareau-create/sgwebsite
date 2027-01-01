import { obtenirSession, aAccesSection } from "@/lib/auth";
import { pageAccueil } from "@/lib/accueil";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import crypto from "crypto";
import { chargerReglagesDisponibilites } from "@/lib/disponibilites";
import { dateAujourdhuiQuebec, limitesMoisQuebec, joursCalendairesQuebec } from "@/lib/temps";
import { calculerResumeRevenusDepenses } from "@/lib/rapportsComptables";
import EnTete from "../../components/EnTete";
import ParametresClient from "./ParametresClient";
import AProposSection from "./AProposSection";
import { inspectionActive, lireGrilles } from "@/lib/inspections";
import { nbPointsGrille } from "@/lib/grillesInspection";
import { lireConfig as lireConfigPartsTech } from "@/lib/partstech";
import { CLE as CLE_SITES_PIECES, lireSites } from "@/lib/recherchePieces";
import { CLIENT, sectionRetiree } from "@/lib/client";
import { obtenirInfosEntreprise } from "@/lib/config";
import { tachesInternesDuMois } from "@/lib/tachesInternes";
import { liensReglages } from "@/lib/menuReglages";

export default async function Parametres() {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "parametres"))) redirect(await pageAccueil(session));

  const parametres = await prisma.parametre.findMany();
  const dict = Object.fromEntries(parametres.map((p) => [p.cle, p.valeur]));

  let cleFlux = dict.calendrier_flux_cle;
  if (!cleFlux) {
    cleFlux = crypto.randomBytes(20).toString("hex");
    await prisma.parametre.create({ data: { cle: "calendrier_flux_cle", valeur: cleFlux } });
  }

  // Seulement ce qui concerne l'installation, selon ses sections : sans
  // atelier (Ferme, Immobilier, Copropriété), ni taux facturé au client, ni
  // grilles d'inspection, sites de pièces, PartsTech ou QuickBooks
  // (inventaire et clients) ; sans calendrier, ni synchronisation ni
  // réservation en ligne ; heures d'ouverture et tâches internes avec
  // l'horodateur. Textos (Twilio) et paiement en ligne (Stripe) :
  // Administrateur
  const sections = { atelier: !sectionRetiree("operations"), calendrier: !sectionRetiree("calendrier"), horodateur: !sectionRetiree("horodateur") };

  // Coût réel selon nos résultats : dépenses du mois précédent (au dernier
  // jour de ce mois), et combien de chaque jour de semaine ce mois-là
  // comptait — l'écran en tire les heures disponibles selon l'horaire.
  const [an, mois] = dateAujourdhuiQuebec().split("-").map(Number);
  const anPrecedent = mois === 1 ? an - 1 : an, moisPrecedent = mois === 1 ? 12 : mois - 1;
  const limites = limitesMoisQuebec(anPrecedent, moisPrecedent);
  const joursMois = { lun: 0, mar: 0, mer: 0, jeu: 0, ven: 0, sam: 0, dim: 0 };
  for (const j of joursCalendairesQuebec(limites.debut, limites.fin)) joursMois[j.jour] += 1;

  const [taches, disponibilites, entreprise, liens, { depenses }, grilles, partstech] = await Promise.all([
    tachesInternesDuMois(Number(dict.cout_horaire_mecanicien || 95)),
    chargerReglagesDisponibilites(),
    obtenirInfosEntreprise({ brut: true }),
    liensReglages(session),
    calculerResumeRevenusDepenses(limites),
    sections.atelier && inspectionActive().then(async (active) => (active ? (await lireGrilles()).map((g) => ({ cle: g.cle, titre: g.titre, active: g.active, points: nbPointsGrille(g) })) : null)),
    sections.atelier && CLIENT.partstech ? lireConfigPartsTech() : null,
  ]);
  const heures = { lun: "8", mar: "8", mer: "8", jeu: "8", ven: "5", sam: "0", dim: "0" };

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <ParametresClient
        sections={sections} liens={liens}
        depart={{
          taux_horaire_client: dict.taux_horaire_client || "195", cout_horaire_mecanicien: dict.cout_horaire_mecanicien || "95", employes_facturables: dict.employes_facturables || "",
          ...Object.fromEntries(Object.entries(heures).map(([j, h]) => [`heures_${j}`, dict[`heures_${j}`] ?? h])),
          ...Object.fromEntries(Object.keys(heures).flatMap((j) => [[`ouverture_${j}`, disponibilites.heures[j]?.ouverture || ""], [`fermeture_${j}`, disponibilites.heures[j]?.fermeture || ""]])),
          diner_debut: disponibilites.diner?.debut || "", diner_fin: disponibilites.diner?.fin || "",
          reservation_intervalle_minutes: String(disponibilites.intervalleMinutes), reservation_capacite: String(disponibilites.capacite),
          tps_numero: dict.tps_numero || "", tps_taux: dict.tps_taux || "5", tvq_numero: dict.tvq_numero || "", tvq_taux: dict.tvq_taux || "9.975",
          entreprise_personne_responsable: entreprise.personneResponsable || "", entreprise_numero_arc: entreprise.numeroEmployeurArc || "", entreprise_numero_rq: entreprise.numeroEmployeurRq || "",
        }}
        moisPasse={{ depenses, jours: joursMois, nom: new Date(Date.UTC(anPrecedent, moisPrecedent - 1, 15)).toLocaleDateString("fr-CA", { month: "long", year: "numeric", timeZone: "UTC" }) }}
        taches={sections.horodateur ? taches : null} grilles={grilles || null}
        sites={sections.atelier ? lireSites(dict[CLE_SITES_PIECES]) : null} partstech={partstech}
        quickbooks={sections.atelier && CLIENT.quickbooks ? !!dict.qb_access_token : null}
        flux={sections.calendrier ? `${process.env.APP_URL || "http://localhost:3000"}/api/calendrier/flux?cle=${cleFlux}` : null}
        aPropos={<AProposSection />}
      />
    </div>
  );
}

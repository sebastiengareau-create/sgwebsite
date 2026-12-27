import { obtenirSession, aAccesSection, peutGererRoles } from "@/lib/auth";
import { pageAccueil } from "@/lib/accueil";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import crypto from "crypto";
import { chargerReglagesDisponibilites } from "@/lib/disponibilites";
import { dateAujourdhuiQuebec, limitesMoisQuebec, joursCalendairesQuebec } from "@/lib/temps";
import { calculerResumeRevenusDepenses } from "@/lib/rapportsComptables";
import EnTete from "../../components/EnTete";
import ParametresClient from "./ParametresClient";
import TachesInternesSection from "./TachesInternesSection";
import SitesPiecesSection from "./SitesPiecesSection";
import PartsTechSection from "./PartsTechSection";
import AProposSection from "./AProposSection";
import GrillesInspectionSection from "./GrillesInspectionSection";
import { inspectionActive, lireGrilles, CLE_GRILLES } from "@/lib/inspections";
import { nbPointsGrille } from "@/lib/grillesInspection";
import { lireConfig as lireConfigPartsTech } from "@/lib/partstech";
import { CLE as CLE_SITES_PIECES, lireSites } from "@/lib/recherchePieces";
import { CLIENT, sectionRetiree } from "@/lib/client";
import { obtenirInfosEntreprise } from "@/lib/config";
import { tachesInternesDuMois } from "@/lib/tachesInternes";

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
  const urlFlux = `${process.env.APP_URL || "http://localhost:3000"}/api/calendrier/flux?cle=${cleFlux}`;

  // Heures et coût de chaque tâche interne ce mois-ci (lib/tachesInternes.js)
  const coutHoraireGarage = Number(dict.cout_horaire_mecanicien || 95);
  const tachesInternes = await tachesInternesDuMois(coutHoraireGarage);
  const reglagesDisponibilites = await chargerReglagesDisponibilites();

  // Coût réel selon nos résultats : dépenses du mois précédent (au dernier
  // jour de ce mois), et combien de chaque jour de semaine ce mois-là
  // comptait — le client en tire les heures disponibles selon l'horaire.
  const [anCourant, moisCourant] = dateAujourdhuiQuebec().split("-").map(Number);
  const anPrecedent = moisCourant === 1 ? anCourant - 1 : anCourant;
  const moisPrecedent = moisCourant === 1 ? 12 : moisCourant - 1;
  const limitesMoisPrecedent = limitesMoisQuebec(anPrecedent, moisPrecedent);
  const { depenses: depensesMoisPrecedent } = await calculerResumeRevenusDepenses(limitesMoisPrecedent);
  const joursMoisPrecedent = { lun: 0, mar: 0, mer: 0, jeu: 0, ven: 0, sam: 0, dim: 0 };
  for (const j of joursCalendairesQuebec(limitesMoisPrecedent.debut, limitesMoisPrecedent.fin)) joursMoisPrecedent[j.jour] += 1;
  const libelleMoisPrecedent = new Date(Date.UTC(anPrecedent, moisPrecedent - 1, 15))
    .toLocaleDateString("fr-CA", { month: "long", year: "numeric", timeZone: "UTC" });

  // Grilles d'inspection (module Inspection numérique) : résumé et lien vers l'éditeur
  const grillesInspection = (await inspectionActive())
    ? (await lireGrilles()).map((g) => ({ cle: g.cle, titre: g.titre, active: g.active, nbPoints: nbPointsGrille(g) }))
    : null;

  // Seulement ce qui concerne l'installation, selon ses sections : sans
  // atelier (Ferme, Immobilier, Copropriété), ni taux facturé au client, ni
  // grilles d'inspection, sites de pièces, PartsTech ou QuickBooks
  // (inventaire et clients) ; sans calendrier, ni synchronisation ni
  // réservation en ligne ; heures d'ouverture et tâches internes avec
  // l'horodateur. Textos (Twilio) et paiement en ligne (Stripe) :
  // Administrateur
  const sections = {
    atelier: !sectionRetiree("operations"),
    calendrier: !sectionRetiree("calendrier"),
    horodateur: !sectionRetiree("horodateur"),
    clients: !sectionRetiree("clients"),
  };
  // Signature et numéros d'employeur, sous les taxes (tels que saisis)
  const entreprise = await obtenirInfosEntreprise({ brut: true });
  // Rôles et accès : développeur, niveau 4 ou super-administrateur
  const rolesAcces = await peutGererRoles(session);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <ParametresClient
        sections={sections}
        tauxHoraireInit={dict.taux_horaire_client || "195"}
        coutHoraireInit={dict.cout_horaire_mecanicien || "95"}
        employesFacturablesInit={dict.employes_facturables || ""}
        depensesMoisPrecedent={depensesMoisPrecedent}
        joursMoisPrecedent={joursMoisPrecedent}
        libelleMoisPrecedent={libelleMoisPrecedent}
        horaireInit={{
          lun: dict.heures_lun ?? "8",
          mar: dict.heures_mar ?? "8",
          mer: dict.heures_mer ?? "8",
          jeu: dict.heures_jeu ?? "8",
          ven: dict.heures_ven ?? "5",
          sam: dict.heures_sam ?? "0",
          dim: dict.heures_dim ?? "0",
        }}
        heuresOuvertureInit={reglagesDisponibilites.heures}
        intervalleReservationInit={String(reglagesDisponibilites.intervalleMinutes)}
        capaciteReservationInit={String(reglagesDisponibilites.capacite)}
        dinerInit={reglagesDisponibilites.diner}
        tpsNumeroInit={dict.tps_numero || ""}
        tpsTauxInit={dict.tps_taux || "5"}
        tvqNumeroInit={dict.tvq_numero || ""}
        tvqTauxInit={dict.tvq_taux || "9.975"}
        personneResponsableInit={entreprise.personneResponsable || ""}
        numeroEmployeurArcInit={entreprise.numeroEmployeurArc || ""}
        numeroEmployeurRqInit={entreprise.numeroEmployeurRq || ""}
        quickbooksConnecte={!!dict.qb_access_token}
        urlFluxCalendrier={urlFlux}
        rolesAcces={rolesAcces}
      />
      {sections.horodateur && <TachesInternesSection tachesInitiales={tachesInternes} />}
      {sections.atelier && grillesInspection && <GrillesInspectionSection grilles={grillesInspection} personnalisees={!!dict[CLE_GRILLES]} />}
      {sections.atelier && <SitesPiecesSection sitesInitiaux={lireSites(dict[CLE_SITES_PIECES])} />}
      {sections.atelier && CLIENT.partstech && <PartsTechSection configInitiale={await lireConfigPartsTech()} />}
      <AProposSection />
    </div>
  );
}

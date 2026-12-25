import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { cleJourQuebec } from "@/lib/regroupementDates";
import { estJour, premierRdv, prochainJourOuvert, situer } from "@/lib/calendrierVisuel";
import { obtenirInfosEntreprise } from "@/lib/config";
import { chargerReglagesDisponibilites } from "@/lib/disponibilites";
import { lireParametre } from "@/lib/parametres";
import { prisma } from "@/lib/prisma";
import { apercuDuRendezVous, chargerCalendrier } from "@/lib/tableauCalendrier";
import { dateAujourdhuiQuebec } from "@/lib/temps";
import EnTete from "../../components/EnTete";
import CalendrierClient from "./CalendrierClient";

// Calendrier : les rendez-vous du jour, de la semaine ou du mois, à côté de
// l'aperçu de celui choisi. ?date=<jour> : celui à montrer ; ?voir=<id> : le
// rendez-vous à montrer.
export default async function Calendrier(props) {
  const { date, voir } = (await props.searchParams) || {};
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "calendrier"))) redirect("/mecanicien");
  if ((await lireParametre("module_calendrier")) === "inactif") redirect("/secretaire");

  const [demande, clients, parametres, { nomEntreprise }, { heures }] = await Promise.all([
    typeof voir === "string" ? prisma.rendezVous.findUnique({ where: { id: voir }, select: { id: true, date: true } }) : null,
    aAccesSection(session, "clients"), aAccesSection(session, "parametres"), obtenirInfosEntreprise(), chargerReglagesDisponibilites(),
  ]);
  const jour = demande ? cleJourQuebec(demande.date) : estJour(date) ? date : prochainJourOuvert(dateAujourdhuiQuebec(), heures);
  const donnees = await chargerCalendrier(jour);
  const premier = demande?.id || premierRdv(donnees.rdvs.map(situer))?.id;

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <CalendrierClient
        {...donnees} jour={jour} demande={demande?.id || null} apercuInitial={premier ? await apercuDuRendezVous(premier) : null}
        acces={{ clients, parametres }} nomEntreprise={nomEntreprise} heure={new Date().toISOString()}
      />
    </div>
  );
}

import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection, estDeveloppeur } from "@/lib/auth";
import { premierClient } from "@/lib/clientsVisuel";
import { obtenirInfosEntreprise } from "@/lib/config";
import { lireParametre } from "@/lib/parametres";
import { apercuDuClient, chargerClients } from "@/lib/tableauClients";
import { assurerComptesTresorerie, obtenirComptesTresoreriePourSelection } from "@/lib/tresorerie";
import EnTete from "../../components/EnTete";
import ClientsClient from "./ClientsClient";

// Clients : le tableau de qui est attendu, chez nous, à encaisser ou à
// relancer, à côté de l'aperçu de celui choisi. ?voir=<id> : celui à montrer ;
// ?nouveau=1 : le formulaire d'un nouveau client.
export default async function ListeClients(props) {
  const { voir, nouveau } = (await props.searchParams) || {};
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "clients"))) redirect("/mecanicien");

  const [bons, calendrier, moduleCalendrier] = await Promise.all([aAccesSection(session, "operations"), aAccesSection(session, "calendrier"), lireParametre("module_calendrier")]);
  if (bons) await assurerComptesTresorerie();
  const [donnees, comptesTresorerie, { nomEntreprise }] = await Promise.all([chargerClients(), bons ? obtenirComptesTresoreriePourSelection() : [], obtenirInfosEntreprise()]);
  const demande = typeof voir === "string" && donnees.clients.some((c) => c.id === voir) ? voir : null;
  const premier = demande || premierClient(donnees.clients)?.client.id;

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <ClientsClient
        key={demande || ""} {...donnees} demande={demande} apercuInitial={premier ? await apercuDuClient(premier) : null} nouveauInitial={nouveau === "1"}
        acces={{ bons, calendrier: calendrier && moduleCalendrier !== "inactif" }} comptesTresorerie={comptesTresorerie} nomEntreprise={nomEntreprise}
        peutImporter={estDeveloppeur(session)} heure={new Date().toISOString()}
      />
    </div>
  );
}

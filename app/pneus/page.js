import { aAccesSection } from "@/lib/auth";
import { obtenirInfosEntreprise } from "@/lib/config";
import { courrielConfigure } from "@/lib/courrielDocuments";
import { lireParametre } from "@/lib/parametres";
import { lireReglagesPneus } from "@/lib/pneus";
import { saisonAVenir } from "@/lib/pneusCalculs";
import { etatPneus, jeuxPressants } from "@/lib/pneusVisuel";
import { apercuDuJeu, chargerPneus } from "@/lib/tableauPneus";
import { dateAujourdhuiQuebec } from "@/lib/temps";
import EnTete from "../components/EnTete";
import { exigerAccesPneus, simple } from "./acces";
import PneusClient from "./PneusClient";

// Entreposage de pneus (lib/pneus.js) : plan de l'entrepôt, listes, rappels de
// changement de saison et réglages (prix, plan, seuils de l'état, conditions du
// reçu), avec l'aperçu du jeu choisi. ?voir=<id> : le jeu à montrer
export default async function PagePneus(props) {
  const session = await exigerAccesPneus();
  const { voir } = (await props.searchParams) || {};
  const [jeux, reglages, regler, calendrier, moduleCalendrier, operations, { nomEntreprise }] = await Promise.all([
    chargerPneus(), lireReglagesPneus(),
    aAccesSection(session, "parametres"), aAccesSection(session, "calendrier"), lireParametre("module_calendrier"), aAccesSection(session, "operations"),
    obtenirInfosEntreprise(),
  ]);
  const maintenant = new Date(), aVenir = saisonAVenir(maintenant);
  const etats = new Map(jeux.map((j) => [j.id, etatPneus(j, { aVenir, seuils: reglages.seuils, maintenant })]));
  const demande = typeof voir === "string" && jeux.some((j) => j.id === voir);
  const premier = demande ? voir : (jeuxPressants(jeux, etats, 1)[0] || jeux.find((j) => j.statut === "ENTREPOSE") || jeux[0])?.id;
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <PneusClient
        jeux={simple(jeux)} reglages={reglages} apercuInitial={premier ? simple(await apercuDuJeu(premier)) : null} demande={demande}
        acces={{ regler, operations, calendrier: calendrier && moduleCalendrier !== "inactif" }}
        nomEntreprise={nomEntreprise} courrielPret={courrielConfigure()} aujourdhui={dateAujourdhuiQuebec()} heure={maintenant.toISOString()}
      />
    </div>
  );
}

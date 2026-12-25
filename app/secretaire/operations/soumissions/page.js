import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { obtenirInfosEntreprise } from "@/lib/config";
import { reparerEcrituresFacturesSoumissions } from "@/lib/soumissions";
import { cleMoisQuebec } from "@/lib/regroupementDates";
import { assurerComptesTresorerie, obtenirComptesTresoreriePourSelection } from "@/lib/tresorerie";
import { apercuSoumission, chiffresTaux, moisAnciennesSoumissions, soumissionsAccepteesDuMois, soumissionsOuvertes } from "@/lib/tableauSoumissions";
import EnTete from "../../../components/EnTete";
import SoumissionsClient from "./SoumissionsClient";

// Accueil des Soumissions : le tableau des soumissions en attente à côté de
// l'aperçu de celle choisie, et les acceptées, classées par mois.
// ?voir=<id> : celle à montrer (avis de réponse d'un client) ; ?vue=acceptees
export default async function ListeSoumissions(props) {
  const { voir, vue } = (await props.searchParams) || {};
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) redirect("/login");
  await reparerEcrituresFacturesSoumissions(session.nom);
  await assurerComptesTresorerie();
  const [cartes, acceptees, moisAnciens, taux, comptesTresorerie, { nomEntreprise }, demandee] = await Promise.all([
    soumissionsOuvertes(), soumissionsAccepteesDuMois(cleMoisQuebec(new Date())), moisAnciennesSoumissions(), chiffresTaux(),
    obtenirComptesTresoreriePourSelection(), obtenirInfosEntreprise(), typeof voir === "string" ? apercuSoumission(voir) : null,
  ]);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <SoumissionsClient
        key={demandee?.id || "toutes"} cartes={cartes} acceptees={acceptees} moisAnciens={moisAnciens} taux={taux} comptesTresorerie={comptesTresorerie} nomEntreprise={nomEntreprise}
        apercuInitial={demandee || (cartes[0] ? await apercuSoumission(cartes[0].id) : null)} demandee={!!demandee} vueInitiale={vue === "acceptees" ? "ACCEPTEES" : "TABLEAU"} heure={new Date().toISOString()}
      />
    </div>
  );
}

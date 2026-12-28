import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { pageAccueil } from "@/lib/accueil";
import { obtenirInfosEntreprise } from "@/lib/config";
import { chargerEnsemble } from "@/lib/tableauEnsemble";
import EnTete from "../components/EnTete";
import EnsembleClient from "./EnsembleClient";

// Vue d'ensemble : ce qui demande quelque chose aujourd'hui, l'argent des douze
// derniers mois et la rentabilité. ?annee=&mois= : le mois à montrer ; la vue
// se lit aussi dans l'adresse (EnsembleClient.js).
export default async function VueEnsemble(props) {
  const { annee, mois } = (await props.searchParams) || {};
  const session = await obtenirSession();
  if (!session) redirect("/login");
  // Sans la vue d'ensemble (décochée dans Rôles et accès, ou retirée du
  // profil) : sa page d'arrivée, une section qu'il peut ouvrir
  if (!(await aAccesSection(session, "vue-ensemble"))) redirect(await pageAccueil(session));

  const [donnees, { nomEntreprise }] = await Promise.all([chargerEnsemble(session, { annee, mois }), obtenirInfosEntreprise()]);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      {/* Dates en texte, comme les reçoit une page qui se relit */}
      <EnsembleClient d={JSON.parse(JSON.stringify({ ...donnees, nom: session.nom, nomEntreprise }))} cacheDepart={(await cookies()).get("ensemble_cache")?.value === "1"} />
    </div>
  );
}

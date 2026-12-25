import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection, estDeveloppeur, nomAffichageRole, estNiveauMaxOuDev, niveauRole, ROLES_VALIDES } from "@/lib/auth";
import { ordreCasiers } from "@/lib/employesVisuel";
import { apercuEmploye, chargerEmployes } from "@/lib/tableauEmployes";
import EnTete from "../../components/EnTete";
import EmployesClient from "./EmployesClient";

// Employés : qui est au travail et ce que fait chacun, sa journée, ses heures
// de la semaine, à côté de l'aperçu de celui choisi. ?voir=<id> : celui à
// montrer ; ?nouveau=1 : le formulaire d'un nouveau compte.
export default async function GestionEmployes(props) {
  const { voir, nouveau } = (await props.searchParams) || {};
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "employes"))) redirect("/gerant");

  const [donnees, ouvrirBons, noms] = await Promise.all([
    chargerEmployes(session), aAccesSection(session, "operations"),
    Promise.all(ROLES_VALIDES.map(async (r) => [r, await nomAffichageRole(r)])),
  ]);
  const acces = { ...donnees.acces, ouvrirBons };
  // Un employé (même un GERANT) ne peut créer de compte qu'à son propre
  // niveau de sécurité ou en dessous — seul le niveau 4/développeur voit
  // tous les rôles.
  const rolesAssignables = estNiveauMaxOuDev(session) ? ROLES_VALIDES : ROLES_VALIDES.filter((r) => niveauRole(r) <= niveauRole(session.role));
  const demande = typeof voir === "string" && donnees.employes.some((e) => e.id === voir) ? voir : null;
  // Le premier montré : celui de la première fiche du bandeau
  const premier = demande || ordreCasiers(donnees.employes, acces)[0]?.id || null;

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <EmployesClient
        key={demande || ""} {...donnees} acces={acces} moi={session.id} nomsRoles={Object.fromEntries(noms)} rolesAssignables={rolesAssignables}
        demande={demande} premier={premier} apercuInitial={premier ? await apercuEmploye(premier, acces) : null} nouveauInitial={nouveau === "1"} peutImporter={estDeveloppeur(session)}
      />
    </div>
  );
}

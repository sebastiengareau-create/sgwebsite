import { obtenirSession, aAccesSection, estGerantOuDev, estDeveloppeur, nomAffichageRole, estNiveauMaxOuDev, niveauRole, ROLES_VALIDES } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { obtenirInfosEntreprise } from "@/lib/config";
import { dateAujourdhuiQuebec, limitesJourQuebec, jourSemaineQuebec } from "@/lib/temps";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { etatsEquipe, heuresParEmploye } from "@/lib/equipeVisuel";
import { redirect } from "next/navigation";
import EnTete from "../../components/EnTete";
import EmployesClient from "./EmployesClient";
import TachesInternesSection from "../parametres/TachesInternesSection";
import { tachesInternesDansEmployes, tachesInternesDuMois } from "@/lib/tachesInternes";

export default async function GestionEmployes() {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "employes"))) redirect("/gerant");

  // Seulement ce que la liste affiche — jamais le mot de passe haché ni le NIP
  const employes = await prisma.user.findMany({
    select: { id: true, nom: true, courriel: true, role: true, actif: true, assignation: true, telephone: true, numeroEmploye: true },
    orderBy: { nom: "asc" },
  });
  const nomsRoles = Object.fromEntries(await Promise.all(ROLES_VALIDES.map(async (r) => [r, await nomAffichageRole(r)])));
  // Un employé (même un GERANT) ne peut créer de compte qu'à son propre
  // niveau de sécurité ou en dessous — seul le niveau 4/développeur voit
  // tous les rôles.
  const rolesAssignables = estNiveauMaxOuDev(session) ? ROLES_VALIDES : ROLES_VALIDES.filter((r) => niveauRole(r) <= niveauRole(session.role));

  // En-tête : qui est au travail en ce moment (chrono sur un bon, tâche
  // interne, quart en cours) et les heures poinçonnées depuis lundi
  const maintenant = new Date();
  const indexJour = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"].indexOf(jourSemaineQuebec(maintenant));
  const lundi = new Date(`${dateAujourdhuiQuebec()}T12:00:00Z`);
  lundi.setUTCDate(lundi.getUTCDate() - indexJour);
  const debutSemaine = limitesJourQuebec(lundi.toISOString().slice(0, 10)).debut;
  const semaine = { OR: [{ fin: null }, { fin: { gte: debutSemaine } }] };
  const [entrees, entreesInternes, quarts, entreprise] = await Promise.all([
    prisma.entreeTemps.findMany({ where: semaine, select: { employeId: true, debut: true, fin: true, probleme: { select: { bon: { select: { numero: true } } } } } }),
    prisma.entreeTempsInterne.findMany({ where: semaine, select: { employeId: true, debut: true, fin: true, tacheInterne: { select: { nom: true } } } }),
    prisma.quart.findMany({ where: { fin: null }, select: { employeId: true, type: true }, orderBy: { debut: "asc" } }),
    obtenirInfosEntreprise(),
  ]);
  const etats = etatsEquipe({
    chronos: entrees.filter((e) => !e.fin).map((e) => ({ employeId: e.employeId, bon: e.probleme?.bon?.numero || "" })),
    internes: entreesInternes.filter((e) => !e.fin).map((e) => ({ employeId: e.employeId, tache: e.tacheInterne?.nom || "Tâche interne" })),
    quarts,
  });
  const heures = heuresParEmploye([...entrees, ...entreesInternes], debutSemaine, maintenant);

  // Sans Paramètres dans l'installation (la Ferme), les tâches internes
  // pointées à l'horodateur se gèrent ici — gérant et développeur, comme
  // leur route (/api/taches-internes)
  const tachesInternes = tachesInternesDansEmployes() && estGerantOuDev(session) ? await tachesInternesDuMois() : null;

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <EmployesClient
        employes={employes} moi={session.id} nomsRoles={nomsRoles} rolesAssignables={rolesAssignables} peutImporter={estDeveloppeur(session)}
        etats={etats} heures={heures} nomEntreprise={entreprise.nomEntreprise}
        visuel={{ ...momentQuebec(), prenom: (session.nom || "").trim().split(/\s+/)[0] || "" }}
      />
      {tachesInternes && <TachesInternesSection tachesInitiales={tachesInternes} conteneur="conteneur-page" />}
    </div>
  );
}

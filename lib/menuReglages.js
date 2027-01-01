// Les tuiles communes aux pages de Configuration : Paramètres, Rôles et accès,
// Grilles d'inspection, Réservation en ligne, Tâches internes, Entreprise,
// Google, Sauvegarde, Administrateur — seulement celles que la personne peut ouvrir,
// dans ce que l'installation offre. → [adresse, icône, nom]
import { aAccesSection, estAdministrateur, estGerantOuDev, peutGererRoles } from "./auth";
import { sectionRetiree } from "./client";
import { inspectionActive } from "./inspections";

export async function liensReglages(session) {
  const [parametres, roles, admin, inspection, calendrier] = await Promise.all([aAccesSection(session, "parametres"), peutGererRoles(session), estAdministrateur(session), inspectionActive(), aAccesSection(session, "calendrier")]);
  return [
    parametres && ["/gerant/parametres", "reglages", "Paramètres"],
    roles && ["/gerant/parametres/acces", "cle", "Accès"],
    parametres && inspection && !sectionRetiree("operations") && ["/gerant/parametres/grilles-inspection", "liste", "Inspections"],
    calendrier && !sectionRetiree("calendrier") && ["/secretaire/calendrier/parametres-web", "globe", "Réservations"],
    parametres && !sectionRetiree("horodateur") && ["/gerant/parametres/taches-internes/historique", "outils", "Tâches"],
    estGerantOuDev(session) && ["/gerant/administrateur/entreprise", "immeuble", "Entreprise"],
    estGerantOuDev(session) && ["/gerant/administrateur/google-places", "epingle", "Google"],
    estGerantOuDev(session) && ["/gerant/administrateur/sauvegarde", "boite", "Sauvegarde"],
    admin && ["/gerant/administrateur", "bouclier", "Administrateur"],
  ].filter(Boolean);
}

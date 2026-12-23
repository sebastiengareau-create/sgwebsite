// Page d'arrivée de la personne connectée : après la connexion, et quand une
// page lui est refusée. Suit les mêmes règles que le menu (module actif,
// section permise à son rôle, sections retirées du profil), pour ne jamais
// l'envoyer vers une page qui la renverrait à son tour — ce qui rechargeait
// l'appli en boucle.
import { aAccesSection, CLES_MODULES } from "@/lib/auth";
import { accueilDuRole } from "@/lib/client";
import { lireParametres } from "@/lib/parametres";
import { destinatairesPermis } from "@/lib/documentsServeur";
import { SECTIONS_EMPRUNTABLES, moduleActif, choisirAccueil } from "@/lib/sectionsMenu";

export async function pageAccueil(session) {
  if (!session) return "/login";
  const dictModules = await lireParametres(CLES_MODULES);
  const sections = SECTIONS_EMPRUNTABLES.filter((section) => moduleActif(section, dictModules));
  const [acces, documents] = await Promise.all([
    Promise.all(sections.map((section) => aAccesSection(session, section.cle))),
    destinatairesPermis(session),
  ]);
  const ouvertes = sections.filter((_, i) => acces[i]).map((section) => section.href);
  if (documents.length > 0) ouvertes.push("/gerant/documents");
  // Ouvertes à tout employé, peu importe ses sections (voir EnTete.js)
  if (session.id && session.role !== "DEVELOPPEUR") {
    if (dictModules.module_jobs_deplacement === "actif") ouvertes.push("/mes-taches");
    if (dictModules.module_notifications !== "inactif") ouvertes.push("/notifications");
  }
  return choisirAccueil(accueilDuRole(session.role), ouvertes);
}

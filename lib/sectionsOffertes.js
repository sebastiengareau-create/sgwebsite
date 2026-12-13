// Sections de Rôles et accès (Paramètres) offertes dans cette installation :
// ni celles retirées du profil (sectionsRetirees), ni celles d'un module
// inactif — mêmes règles que le menu (app/components/EnTete.js). Une section
// cachée garde ce qui était coché : elle revient telle quelle si son module
// est réactivé.
import { CLIENT } from "@/lib/client";
import { lireParametres } from "@/lib/parametres";

// Section → module qui la porte. « actif » : module inactif par défaut
// (offert seulement une fois activé) ; sinon actif tant qu'il n'est pas
// désactivé.
const MODULES_SECTIONS = {
  calendrier: ["module_calendrier"],
  comptabilite: ["module_comptabilite"],
  "jobs-temps-reel": ["module_productivite"],
  notifications: ["module_notifications"],
  "jobs-deplacement": ["module_jobs_deplacement", "actif"],
  paie: ["module_paie", "actif"],
  documents: ["module_documents", "actif"],
  pneus: ["module_pneus", "actif"],
  elevage: ["module_elevage", "actif"],
  copropriete: ["module_copropriete", "actif"],
  immobilier: ["module_immobilier", "actif"],
  abonnements: ["module_abonnements", "actif"],
};

export function sectionOfferte(cle, dictModules) {
  if ((CLIENT.sectionsRetirees || []).includes(cle)) return false;
  const module = MODULES_SECTIONS[cle];
  if (!module) return true;
  const [param, seulementSi] = module;
  return seulementSi ? dictModules[param] === seulementSi : dictModules[param] !== "inactif";
}

export async function sectionsOffertes(cles) {
  const params = [...new Set(Object.values(MODULES_SECTIONS).map(([p]) => p))];
  const dict = await lireParametres(params);
  return cles.filter((cle) => sectionOfferte(cle, dict));
}

// Chaque section "empruntable" (configurable dans Administrateur → Rôles et
// accès), avec son lien et son icône — évite de dupliquer cette liste dans
// chaque bloc de rôle séparément. Sert au menu (app/components/EnTete.js) et
// à la page d'arrivée de chacun (lib/accueil.js).
export const SECTIONS_EMPRUNTABLES = [
  { cle: "vue-ensemble", href: "/gerant", label: "Vue d'ensemble", icone: "graphique", groupe: "Accueil" },
  { cle: "operations", href: "/secretaire", label: "Bons de commande / Factures", icone: "outils", groupe: "Opérations" },
  { cle: "calendrier", href: "/secretaire/calendrier", label: "Calendrier", icone: "calendrier", groupe: "Opérations", moduleParam: "module_calendrier" },
  { cle: "clients", href: "/secretaire/clients", label: "Clients", icone: "personne", groupe: "Opérations" },
  { cle: "jobs-deplacement", href: "/gerant/jobs-deplacement", label: "Jobs en déplacement", icone: "vehicule", groupe: "Opérations", moduleParam: "module_jobs_deplacement", moduleActifSeulementSi: "actif" },
  { cle: "horodateur", href: "/mecanicien", label: "Horodateur", icone: "horloge", groupe: "Opérations" },
  { cle: "pneus", href: "/pneus", label: "Entreposage de pneus", icone: "pneu", groupe: "Opérations", moduleParam: "module_pneus", moduleActifSeulementSi: "actif" },
  { cle: "copropriete", href: "/copropriete", label: "Copropriété", icone: "immeuble", groupe: "Opérations", moduleParam: "module_copropriete", moduleActifSeulementSi: "actif" },
  { cle: "abonnements", href: "/abonnements", label: "Abonnements", icone: "echange", groupe: "Opérations", moduleParam: "module_abonnements", moduleActifSeulementSi: "actif" },
  { cle: "immobilier", href: "/immobilier", label: "Immobilier", icone: "maison", groupe: "Opérations", moduleParam: "module_immobilier", moduleActifSeulementSi: "actif" },
  { cle: "inventaire", href: "/secretaire/inventaire", label: "Inventaire", icone: "boite", groupe: "Achats et stock" },
  { cle: "fournisseurs", href: "/gerant/fournisseurs", label: "Fournisseurs", icone: "immeuble", groupe: "Achats et stock" },
  { cle: "elevage", href: "/elevage", label: "Élevage", icone: "drapeau", groupe: "Achats et stock", moduleParam: "module_elevage", moduleActifSeulementSi: "actif" },
  { cle: "comptabilite", href: "/gerant/comptabilite", label: "Comptabilité", icone: "banque", groupe: "Finances", moduleParam: "module_comptabilite" },
  { cle: "paie", href: "/gerant/paie", label: "Paie", icone: "calculatrice", groupe: "Finances", moduleParam: "module_paie", moduleActifSeulementSi: "actif" },
  { cle: "employes", href: "/gerant/employes", label: "Employés", icone: "utilisateurs", groupe: "Équipe" },
  { cle: "employes", href: "/gerant/feuilles-temps", label: "Feuilles de temps", icone: "horloge", groupe: "Équipe", moduleParam: "module_quarts", moduleActifSeulementSi: "actif" },
  { cle: "jobs-temps-reel", href: "/gerant/rapports", label: "Productivité par employés", icone: "tendance", groupe: "Équipe", moduleParam: "module_productivite" },
  { cle: "parametres", href: "/gerant/parametres", label: "Paramètres", icone: "reglages", groupe: "Configuration" },
];

// Module de la section actif ? dictModules : réglages module_* déjà lus
export function moduleActif(section, dictModules) {
  if (!section.moduleParam) return true;
  if (section.moduleActifSeulementSi) return dictModules[section.moduleParam] === section.moduleActifSeulementSi;
  return dictModules[section.moduleParam] !== "inactif";
}

// Page d'arrivée parmi celles que la personne peut ouvrir (dans l'ordre du
// menu) : celle de son rôle si elle y a accès, sinon la première, sinon Mon
// compte, ouverte à tous — donc jamais une page qui la renverrait ailleurs
export function choisirAccueil(prefere, ouvertes) {
  return ouvertes.includes(prefere) ? prefere : ouvertes[0] || "/mon-compte";
}

// Sections de Rôles et accès, dans l'ordre affiché — lues par la page
// (serveur, pour ne garder que celles de cette version) et par l'écran.
export const TOUTES_LES_SECTIONS = [
  { cle: "operations", icone: "outils", nom: "Bons de commande et factures" },
  { cle: "calendrier", icone: "calendrier", nom: "Calendrier" },
  { cle: "clients", icone: "personne", nom: "Clients" },
  { cle: "fournisseurs", icone: "camion", nom: "Fournisseurs" },
  { cle: "inventaire", icone: "boite", nom: "Inventaire" },
  { cle: "pneus", icone: "pneu", nom: "Entreposage de pneus", sous: "Jeux, emplacements, rappels de saison" },
  { cle: "elevage", icone: "drapeau", nom: "Élevage", sous: "Troupeau, découpe, vente de viande" },
  { cle: "copropriete", icone: "immeuble", nom: "Copropriété", sous: "Unités, charges, entretien, documents" },
  { cle: "immobilier", icone: "maison", nom: "Immobilier", sous: "Immeubles, baux, loyers, réparations" },
  { cle: "abonnements", icone: "echange", nom: "Abonnements", sous: "Forfaits, factures, paiements, ententes" },
  { cle: "comptabilite", icone: "banque", nom: "Comptabilité" },
  { cle: "paie", icone: "calculatrice", nom: "Paie" },
  { cle: "employes", icone: "utilisateurs", nom: "Employés" },
  { cle: "documents", icone: "document", nom: "Documents", sous: "Lettres et courriels" },
  { cle: "vue-ensemble", icone: "graphique", nom: "Vue d'ensemble" },
  { cle: "jobs-temps-reel", icone: "tendance", nom: "Productivité par employés" },
  { cle: "jobs-deplacement", icone: "epingle", nom: "Jobs en déplacement" },
  { cle: "horodateur", icone: "horloge", nom: "Horodateur" },
  { cle: "parametres", icone: "reglages", nom: "Paramètres" },
  { cle: "notifications", icone: "cloche", nom: "Notifications", sous: "Envoyer des messages à l'équipe" },
];

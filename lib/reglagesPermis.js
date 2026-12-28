// Les réglages (table Parametre) que PATCH /api/parametres accepte : ceux des
// Paramètres, de la Paie et de la Comptabilité, pour un gérant ; et l'affichage
// du développeur, dans Administrateur. Tout le reste — modules, clés de Google,
// de PartsTech ou des notifications, accès par rôle, textos, paiement en
// ligne — a sa propre route, avec sa propre vérification. Vérifié par
// npm run test:garage.
const JOURS = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"];
const GERANT = new Set([
  // Paramètres (ParametresClient.js)
  "taux_horaire_client", "cout_horaire_mecanicien", "employes_facturables", "diner_debut", "diner_fin", "reservation_intervalle_minutes", "reservation_capacite",
  ...JOURS.flatMap((j) => [`heures_${j}`, `ouverture_${j}`, `fermeture_${j}`]),
  "tps_numero", "tps_taux", "tvq_numero", "tvq_taux", "entreprise_personne_responsable", "entreprise_numero_arc", "entreprise_numero_rq",
  // Paie (BoitesPaie.js) et Comptabilité (BoitesCompta.js)
  "paie_fss_taux", "paie_cnesst_taux", "paie_ferie_paques", "remise_retenues_frequence", "remise_taxes_frequence",
]);
const ADMINISTRATEUR = new Set(["theme_developpeur", "taille_texte_developpeur"]);

// Celles, parmi ces clés, que la personne ne peut pas changer par cette route
export const reglagesRefuses = (cles, administrateur) => cles.filter((cle) => !GERANT.has(cle) && !(administrateur && ADMINISTRATEUR.has(cle)));

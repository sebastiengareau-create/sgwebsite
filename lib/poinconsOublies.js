// Poinçons oubliés de Productivité par employés (/gerant/rapports), sans
// base de données — vérifié par npm run test:garage.
//
// Un poinçon (sur un bon ou une tâche interne) est suspect s'il dure plus de
// SEUIL_POINCON_OUBLIE_HEURES, ou s'il déborde sur un autre jour (commencé un
// jour, terminé — ou toujours ouvert — le lendemain ou plus tard). Un poinçon
// encore ouvert compte jusqu'à maintenant.
//
// Parfois, il est correct (longue job de VR, soirée de travail) : le gérant
// l'accepte tel quel (« C'est correct ») ou avec la fin corrigée
// (« Corriger »). Le poinçon garde alors l'intervalle accepté
// (accepteDebut → accepteFin) et ne revient plus tant qu'il y tient — s'il
// est ensuite allongé (début plus tôt, fin plus tard) ou reste ouvert au-delà,
// il redevient suspect.

import { dateQuebecStr, limitesJourQuebec } from "./temps";

export const SEUIL_POINCON_OUBLIE_HEURES = 10;

// Combien de jours en arrière chercher les poinçons déjà fermés mais suspects
export const JOURS_POINCONS_OUBLIES = 7;

// Le poinçon tient dans l'intervalle accepté par le gérant
export function estPoinconAccepte(entree, maintenant = new Date()) {
  if (!entree.accepteDebut || !entree.accepteFin) return false;
  const fin = entree.fin ? new Date(entree.fin) : maintenant;
  return new Date(entree.debut) >= new Date(entree.accepteDebut) && fin <= new Date(entree.accepteFin);
}

export function estPoinconSuspect(entree, maintenant = new Date()) {
  if (estPoinconAccepte(entree, maintenant)) return false;
  const fin = entree.fin ? new Date(entree.fin) : maintenant;
  const heures = (fin - new Date(entree.debut)) / 3600000;
  return heures > SEUIL_POINCON_OUBLIE_HEURES || dateQuebecStr(entree.debut) !== dateQuebecStr(fin);
}

// Intervalle accepté par « C'est correct » : un poinçon terminé, tel quel ;
// un poinçon encore ouvert (l'employé y travaille encore), jusqu'à la fin de
// la journée au Québec — s'il est encore ouvert demain, il revient.
export function intervalleAccepte(entree, maintenant = new Date()) {
  const debut = new Date(entree.debut);
  const fin = entree.fin ? new Date(entree.fin) : limitesJourQuebec(dateQuebecStr(maintenant)).fin;
  return { accepteDebut: debut, accepteFin: fin };
}

// Temps et montant d'un bon pas encore facturé, sans base de données : le
// temps poinçonné et le temps prévu de chaque travail, et le total que donnera
// sa facture (même calcul que app/api/bons/[id]/facturer). Tant que les
// travaux ne sont pas finis, un total estimé quand le temps prévu est connu :
// les pièces du bon et les heures prévues, ou la soumission acceptée. Utilisé
// par lib/tableauBons.js, vérifié par npm run test:garage.

import { normaliserRecherche } from "./recherche";
import { estimerTemps } from "./baremeTemps";
import { heuresFacturablesTache, tacheAuForfait } from "./kits";
import { estLignePieceSoumission } from "./piecesSoumission";
import { totalAvantTaxesBon } from "./totalBon";

export const tachesDuBon = (bon) => bon.problemes.filter((pr) => !estLignePieceSoumission(pr));

const heuresEntre = (debut, fin) => Math.max(0, new Date(fin) - new Date(debut)) / 3600000;

// Temps d'une tâche : { fait } en heures terminées, { actifs } les débuts des
// chronos qui tournent, { qui } le nom de ceux qui y travaillent
export function tempsTache(pr) {
  const entrees = pr.entreesTemps || [];
  const enMarche = entrees.filter((t) => !t.fin);
  return {
    fait: entrees.filter((t) => t.fin).reduce((s, t) => s + heuresEntre(t.debut, t.fin), 0),
    actifs: enMarche.map((t) => t.debut),
    qui: [...new Set(enMarche.map((t) => t.employe?.nom).filter(Boolean))],
  };
}

// Où en est une tâche : VIF (un chrono tourne), FAIT (le bon est prêt ou
// facturé), COMMENCE (du temps y est inscrit) ou FAIRE
export function etatTache(bon, pr) {
  const { fait, actifs } = tempsTache(pr);
  return actifs.length ? "VIF" : bon.pretLe || bon.statut === "TERMINE" ? "FAIT" : fait > 0 ? "COMMENCE" : "FAIRE";
}

// Heures prévues de chaque tâche : celles de la soumission acceptée pour le
// même travail, sinon le temps habituel de l'atelier (lib/baremeTemps.js).
// → Map id → heures ; une tâche au temps inconnu n'y est pas
export function tempsPrevus(bon, { soumission = null, historique = [] } = {}) {
  const parTravail = new Map((soumission?.taches || []).filter((t) => !t.refusee && t.tempsEstime > 0).map((t) => [normaliserRecherche(t.description), t.tempsEstime]));
  const prevus = new Map();
  for (const pr of tachesDuBon(bon)) {
    const promis = parTravail.get(normaliserRecherche(pr.description));
    const habituel = promis ? null : estimerTemps(pr.description, historique, { sauf: bon.id, marque: bon.vehicule?.marque });
    const heures = promis || (habituel?.suffisant ? habituel.marque?.mediane || habituel.mediane : null);
    if (heures) prevus.set(pr.id, heures);
  }
  return prevus;
}

// taux : { horaire, tps, tvq } ; soumission : total de la soumission acceptée,
// taxes comprises (0 : aucune) ; maintenant : pour les chronos qui tournent.
// → { fait, actifs, qui, prevu (null : au moins un travail au temps inconnu),
//   jour (total à ce jour, taxes comprises), estime (total prévu, ou null),
//   montant (celui à montrer), estEstime }
export function chiffrerBon(bon, { taux, prevus = new Map(), soumission = 0, maintenant = new Date() }) {
  const taxes = bon.vehiculeVenteId ? 0 : (taux.tps + taux.tvq) / 100; // bon interne : sans taxes
  const total = (heuresDe) => totalAvantTaxesBon(bon, taux.horaire, heuresDe) * (1 + taxes);
  const taches = tachesDuBon(bon);
  const temps = taches.map(tempsTache);
  const connu = taches.length > 0 && taches.every((pr) => prevus.has(pr.id));
  const jour = total(heuresFacturablesTache);
  let estime = null;
  if (!bon.pretLe && !bon.comptoir && (connu || soumission > 0)) {
    const prevue = (pr) => {
      if ((pr.categorieRevenu || "MAIN_OEUVRE") !== "MAIN_OEUVRE" || tacheAuForfait(pr)) return 0;
      const t = tempsTache(pr);
      return Math.max(t.fait + t.actifs.reduce((s, d) => s + heuresEntre(d, maintenant), 0), prevus.get(pr.id) || 0);
    };
    estime = Math.max(total(prevue), soumission);
    if (estime < jour + 0.005) estime = null; // rien de plus à prévoir
  }
  return {
    fait: temps.reduce((s, t) => s + t.fait, 0),
    actifs: temps.flatMap((t) => t.actifs),
    qui: [...new Set(temps.flatMap((t) => t.qui))],
    prevu: connu ? taches.reduce((s, pr) => s + prevus.get(pr.id), 0) : null,
    jour, estime, montant: estime ?? jour, estEstime: estime !== null,
  };
}

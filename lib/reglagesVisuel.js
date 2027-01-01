// Les textes des Paramètres et de l'Administrateur : la semaine d'ouverture en
// clair, la phrase du bandeau. Aucun accès à la base : vérifié par
// npm run test:garage.

import { argent } from "./format";

export const JOURS_SEMAINE = [["lun", "Lundi"], ["mar", "Mardi"], ["mer", "Mercredi"], ["jeu", "Jeudi"], ["ven", "Vendredi"], ["sam", "Samedi"], ["dim", "Dimanche"]];

// « 08:00 » → « 8 h », « 17:30 » → « 17 h 30 »
export const heureLisible = (t) => {
  const [h, m] = String(t || "").split(":").map(Number);
  return t && Number.isFinite(h) ? `${h} h${m ? ` ${String(m).padStart(2, "0")}` : ""}` : "";
};

// heures : { lun: { ouverture, fermeture } ou null… } → « du lundi au
// vendredi », « lundi et mercredi », « tous les jours », « aucun jour »
export function joursOuverts(heures) {
  const n = JOURS_SEMAINE.flatMap(([cle], i) => (heures[cle] ? [i] : []));
  const nom = (i) => JOURS_SEMAINE[i][1].toLowerCase();
  if (!n.length) return "aucun jour";
  if (n.length === 7) return "tous les jours";
  if (n.length > 2 && n[n.length - 1] - n[0] === n.length - 1) return `du ${nom(n[0])} au ${nom(n[n.length - 1])}`;
  const noms = n.map(nom);
  return noms.length === 1 ? `le ${noms[0]}` : `${noms.slice(0, -1).join(", ")} et ${noms[noms.length - 1]}`;
}

// L'heure d'ouverture la plus courante de la semaine : « 8 h à 17 h »
export function heuresCourantes(heures) {
  const compte = new Map();
  for (const [cle] of JOURS_SEMAINE) if (heures[cle]) { const t = `${heureLisible(heures[cle].ouverture)} à ${heureLisible(heures[cle].fermeture)}`; compte.set(t, (compte.get(t) || 0) + 1); }
  return [...compte].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
}

const nombre = (n) => String(Math.round(n * 100) / 100).replace(".", ",");

// Ce que les Paramètres disent de l'entreprise, en une phrase
export function phraseParametres({ atelier, ouverture, taux, cout, heuresSemaine, heures, taxes }) {
  const debut = atelier ? `Tu factures ${argent(Number(taux) || 0)} l'heure` : `Le taux de paie par défaut est de ${argent(Number(cout) || 0)} l'heure`;
  const jours = joursOuverts(heures), suite = ouverture && jours !== "aucun jour" ? ` et c'est ouvert ${jours}` : ` et la semaine compte ${nombre(heuresSemaine)} h`;
  return `${debut}${suite}.${taxes ? "" : " Les numéros de taxes restent à inscrire."}`;
}

// La phrase de l'Administrateur : ce qui est actif, et ce qui presse
export const phraseAdministrateur = ({ actifs, total, verrouille, entreprise }) => (verrouille
  ? `L'accès est verrouillé : personne d'autre que toi ne peut utiliser l'appli de ${entreprise}.`
  : `${actifs} modules actifs sur ${total} dans l'appli de ${entreprise}. Cette section n'est visible que par toi.`);

// 1.5 → « 1 h 30 », 0.25 → « 15 min »
export function heuresMinutes(h) {
  const m = Math.round(h * 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}`;
}

// Les premières sections d'une grille d'inspection : « Freins, pneus, batterie »
export const motsGrille = (g) => g.sections.map((s) => s.titre.trim()).filter(Boolean).slice(0, 3).join(", ");

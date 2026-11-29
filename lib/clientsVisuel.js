// Visuel de l'accueil des Clients, sans base de données : les villages où
// habitent les clients (en-tête, app/secretaire/clients/VillagesClients.js)
// et la phrase de l'en-tête.

import { argent } from "./format";

// Clé d'une ville : sans accents ni majuscules ni espaces en trop
export const cleVille = (ville) => String(ville || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase().replace(/\s+/g, " ");

// Les villes des clients, la plus nombreuse d'abord (à égalité, par nom) :
// [{ cle, ville, nb, maisons }] — maisons : de 1 à `maisons`, selon le
// nombre de clients comparé à la ville la plus nombreuse. sansVille : les
// clients sans ville au dossier.
export function villagesDesClients(clients, { maisons = 6 } = {}) {
  const parCle = new Map();
  let sansVille = 0;
  for (const c of clients) {
    const cle = cleVille(c.ville);
    if (!cle) { sansVille += 1; continue; }
    const v = parCle.get(cle) || { cle, ville: String(c.ville).trim(), nb: 0 };
    v.nb += 1;
    parCle.set(cle, v);
  }
  const villes = [...parCle.values()].sort((a, b) => b.nb - a.nb || a.ville.localeCompare(b.ville, "fr"));
  const max = Math.max(1, ...villes.map((v) => v.nb));
  return { villes: villes.map((v) => ({ ...v, maisons: Math.max(1, Math.round((v.nb / max) * maisons)) })), sansVille };
}

// Nouveaux clients depuis le début du mois (heure du Québec, « YYYY-MM »)
export function nouveauxDuMois(clients, moisCourant) {
  const mois = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", timeZone: "America/Toronto" });
  return clients.filter((c) => c.creeLe && mois.format(new Date(c.creeLe)) === moisCourant).length;
}

// Phrase de l'en-tête : la clientèle, les nouveaux du mois et ce qui est dû
export function phraseClients({ nb, nouveaux = 0, aRecevoir = 0, nbSolde = 0, villes = 0 }) {
  if (!nb) return "Aucun client encore : ajoute le premier, ou démarre un bon de travail.";
  const base = `${nb} client${nb > 1 ? "s" : ""}${villes > 1 ? ` dans ${villes} villes` : ""}`;
  const nouv = nouveaux ? `, dont ${nouveaux} nouveau${nouveaux > 1 ? "x" : ""} ce mois-ci` : "";
  const du = nbSolde ? ` · ${argent(aRecevoir)} à recevoir de ${nbSolde} client${nbSolde > 1 ? "s" : ""}` : " · aucun solde à recevoir";
  return `${base}${nouv}${du}.`;
}

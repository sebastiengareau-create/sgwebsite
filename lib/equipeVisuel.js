// Visuel de l'équipe, sans base de données : la couleur de chaque rôle
// (vêtements des personnages de EquipeIllustree.js, pastilles des listes) et
// qui est au travail en ce moment. L'accueil des Employés a le sien :
// lib/employesVisuel.js.

// Une couleur fixe par rôle — la même dans le dessin et dans la liste
export const COULEURS_ROLES = { MECANICIEN: "#2f6fbf", SECRETAIRE: "#2f9e57", GERANT: "#d08a12", NIVEAU4: "#8b5cf6", DEVELOPPEUR: "#475569" };
export const couleurRole = (role) => COULEURS_ROLES[role] || "#64748b";

export const prenomDe = (nom) => String(nom || "").trim().split(/\s+/)[0] || "";

// Ce que fait chaque employé en ce moment : un chrono sur un bon d'abord,
// sinon une tâche interne, sinon son quart (en poste, au dîner, en pause).
// chronos : [{ employeId, bon }] ; internes : [{ employeId, tache }] ;
// quarts : [{ employeId, type }] → { [employeId]: { etat, detail } },
// etat : TACHE, PRESENT ou PAUSE
export function etatsEquipe({ chronos = [], internes = [], quarts = [] }) {
  const etats = {};
  for (const q of quarts) {
    etats[q.employeId] = q.type === "TRAVAIL" ? { etat: "PRESENT", detail: "En poste" } : { etat: "PAUSE", detail: q.type === "DINER" ? "Au dîner" : "En pause" };
  }
  for (const i of internes) etats[i.employeId] = { etat: "TACHE", detail: i.tache };
  const bons = {};
  for (const c of chronos) (bons[c.employeId] ||= []).push(c.bon);
  for (const [id, liste] of Object.entries(bons)) {
    const uniques = [...new Set(liste)];
    etats[id] = { etat: "TACHE", detail: `${uniques.length > 1 ? "Bons" : "Bon"} ${uniques.join(", ")}` };
  }
  return etats;
}

export const auTravail = (e) => e?.etat === "TACHE" || e?.etat === "PRESENT";

// Nom de rôle au pluriel, pour un compte (« 5 mécaniciens ») : un nom qui
// finit par un chiffre ou par s, x ou z reste tel quel
export function roleAuPluriel(nom, n) {
  const t = String(nom || "").toLowerCase();
  return n > 1 && /[a-zà-ÿ]$/i.test(t) && !/[sxz]$/i.test(t) ? `${t}s` : t;
}

export function formaterHeures(h) {
  const minutes = Math.round((h || 0) * 60);
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`;
}

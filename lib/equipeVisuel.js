// Visuel de la section Employés, sans base de données : la couleur de
// chaque rôle (vêtements des personnages de l'en-tête, pastilles de la
// liste), qui est au travail en ce moment, les heures poinçonnées et la
// phrase de l'en-tête (app/gerant/employes/EquipeIllustree.js).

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

// Ce que fait l'employé, en quelques mots : « Au travail · Bon 2026-114 »,
// « En poste », « Au dîner »
export function texteEtat(e) {
  if (!e) return "";
  if (e.etat === "TACHE") return `Au travail · ${e.detail}`;
  return e.detail;
}

// Nom de rôle au pluriel, pour un compte (« 5 mécaniciens ») : un nom qui
// finit par un chiffre ou par s, x ou z reste tel quel
export function roleAuPluriel(nom, n) {
  const t = String(nom || "").toLowerCase();
  return n > 1 && /[a-zà-ÿ]$/i.test(t) && !/[sxz]$/i.test(t) ? `${t}s` : t;
}

// Heures poinçonnées depuis `depuis`, par employé : bons et tâches internes,
// un poinçon encore actif comptant jusqu'à maintenant
export function heuresParEmploye(entrees, depuis, maintenant = new Date()) {
  const heures = {};
  for (const e of entrees) {
    const debut = Math.max(new Date(e.debut).getTime(), new Date(depuis).getTime());
    const fin = (e.fin ? new Date(e.fin) : maintenant).getTime();
    if (fin > debut) heures[e.employeId] = (heures[e.employeId] || 0) + (fin - debut) / 3600000;
  }
  return heures;
}

export function formaterHeures(h) {
  const minutes = Math.round((h || 0) * 60);
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`;
}

// Phrase de l'en-tête : l'équipe et qui est au travail en ce moment
// presents : noms des employés au travail
export function phraseEquipe({ nbActifs, presents = [] }) {
  if (!nbActifs) return "Aucun employé actif pour l'instant : crée le premier compte.";
  const equipe = `${nbActifs} employé${nbActifs > 1 ? "s" : ""} actif${nbActifs > 1 ? "s" : ""}`;
  if (!presents.length) return `${equipe} · personne n'est au travail en ce moment.`;
  const prenoms = presents.map(prenomDe);
  const liste = prenoms.length <= 3
    ? prenoms.length === 1 ? prenoms[0] : `${prenoms.slice(0, -1).join(", ")} et ${prenoms.at(-1)}`
    : `${prenoms.slice(0, 3).join(", ")} et ${prenoms.length - 3} autre${prenoms.length - 3 > 1 ? "s" : ""}`;
  return `${equipe} · ${liste} au travail en ce moment.`;
}

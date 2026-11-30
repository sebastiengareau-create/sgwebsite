// Ordre des tâches d'un bon (Probleme.ordre) : refait à la main depuis la
// fiche du bon (flèches ▲ ▼ de chaque tâche, PUT /api/bons/[id]/problemes).
// Le numéro d'une tâche est sa position : il suit donc l'ordre partout —
// fiche du bon, horodateur, impression, facture, portail. Une tâche jamais
// déplacée (ordre vide) garde l'ordre de création, après celles qui ont un
// ordre : une tâche ajoutée arrive à la fin. Client et serveur.

// orderBy Prisma de la liste des tâches d'un bon
export const ORDRE_TACHES = [{ ordre: { sort: "asc", nulls: "last" } }, { id: "asc" }];

// Liste d'ids avec `id` monté (sens -1) ou descendu (sens 1) d'une place ;
// la même liste si elle ne peut pas bouger
export function deplacerTache(ids, id, sens) {
  const i = ids.indexOf(id);
  const j = i + sens;
  if (i < 0 || j < 0 || j >= ids.length) return ids;
  const liste = [...ids];
  [liste[i], liste[j]] = [liste[j], liste[i]];
  return liste;
}

// Nouvel ordre de toutes les lignes d'un bon. idsActuels : toutes ses lignes
// dans l'ordre actuel (tâches et lignes de pièces mêlées) ; idsTaches : les
// tâches dans le nouvel ordre. Les tâches prennent, dans le nouvel ordre,
// les places qu'occupaient les tâches ; les autres lignes gardent la leur.
// → [{ id, ordre }] (ordre 1, 2, 3…), ou null si idsTaches ne contient pas
// exactement les tâches du bon.
export function ordreDesLignes(idsActuels, idsTaches, estTache) {
  const actuelles = idsActuels.filter(estTache);
  if (idsTaches.length !== actuelles.length || new Set(idsTaches).size !== idsTaches.length) return null;
  if (!idsTaches.every((id) => actuelles.includes(id))) return null;
  let k = 0;
  return idsActuels.map((id, i) => ({ id: estTache(id) ? idsTaches[k++] : id, ordre: i + 1 }));
}

// Historique du barème de temps (lib/baremeTemps.js) : les tâches des bons
// facturés des deux dernières années, avec leur temps réel — la somme des
// poinçons terminés, tous employés confondus. Les lignes de pièces (4010)
// sont écartées. Gardé 10 minutes en mémoire : la soumission le consulte à
// chaque description tapée.
import { prisma } from "./prisma";
import { COMPTE_PIECES_SOUMISSION } from "./piecesSoumission";
import { preparerHistorique } from "./baremeTemps";

const DUREE_CACHE_MS = 10 * 60 * 1000;
const PROFONDEUR_JOURS = 730;
let cache = { quand: 0, historique: null };

export async function historiqueTemps() {
  if (cache.historique && Date.now() - cache.quand < DUREE_CACHE_MS) return cache.historique;
  const depuis = new Date(Date.now() - PROFONDEUR_JOURS * 86400000);
  const taches = await prisma.probleme.findMany({
    where: {
      categorieRevenu: { not: COMPTE_PIECES_SOUMISSION },
      retourDeProblemeId: null,
      bon: { statut: "TERMINE", creeLe: { gte: depuis } },
      entreesTemps: { some: { fin: { not: null } } },
    },
    select: {
      id: true, description: true, bonId: true,
      bon: { select: { creeLe: true, vehicule: { select: { marque: true } } } },
      entreesTemps: { where: { fin: { not: null } }, select: { debut: true, fin: true } },
    },
  });
  const historique = preparerHistorique(taches.map((t) => ({
    id: t.id, bonId: t.bonId, description: t.description, date: t.bon.creeLe, marque: t.bon.vehicule?.marque || null,
    heures: t.entreesTemps.reduce((s, e) => s + (new Date(e.fin) - new Date(e.debut)) / 3600000, 0),
  })));
  cache = { quand: Date.now(), historique };
  return historique;
}

// Façade illustrée en tête des fiches de l'Immobilier (logement, bail,
// locataire) : l'immeuble avec une fenêtre par logement de la couleur de son
// état, sous le ciel du moment (app/immobilier/EnTeteFiche.js).

import { prisma } from "./prisma";
import { comptesDesBaux } from "./immobilier";
import { momentQuebec } from "./immobilierVisuel";

// → { visuel, immeubles, comptes } pour ces immeubles (le premier d'abord)
export async function facadeImmeubles(ids) {
  const uniques = [...new Set(ids.filter(Boolean))].slice(0, 3);
  if (uniques.length === 0) return { visuel: momentQuebec(), immeubles: [], comptes: {} };
  const [immeubles, comptes] = await Promise.all([
    prisma.immeubleImmo.findMany({
      where: { id: { in: uniques } },
      select: {
        id: true, nom: true, type: true, adresse: true, ville: true,
        logements: {
          select: {
            id: true, numero: true, type: true, etage: true,
            baux: { where: { statut: "ACTIF" }, select: { id: true, statut: true, dateDebut: true, dateFin: true, loyer: true, avisEnvoyeLe: true, reponseAvis: true, nouveauLoyer: true, locataires: { select: { nom: true } } } },
          },
        },
      },
    }),
    comptesDesBaux({ bail: { statut: "ACTIF", logement: { immeubleId: { in: uniques } } } }),
  ]);
  immeubles.sort((a, b) => uniques.indexOf(a.id) - uniques.indexOf(b.id));
  return { visuel: momentQuebec(), immeubles, comptes };
}

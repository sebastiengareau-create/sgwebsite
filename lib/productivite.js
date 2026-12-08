// Indicateurs de productivité (Productivité par employés). Serveur seulement.

import { prisma } from "./prisma";
import { lireParametre } from "@/lib/parametres";

// Module Productivité par employés (Administrateur → Modules) : actif tant
// que le super-administrateur ne le désactive pas — offert ou non au client.
// Couvre le rapport de productivité (/gerant/rapports) et la rentabilité par
// employé (/gerant/rapports/rentabilite). L'horodateur, lui, reste toujours.
export const CLE_MODULE_PRODUCTIVITE = "module_productivite";

export async function productiviteActif() {
  return (await lireParametre(CLE_MODULE_PRODUCTIVITE)) !== "inactif";
}

// Poinçons oubliés (suspects, acceptés par le gérant) : lib/poinconsOublies.js
export { SEUIL_POINCON_OUBLIE_HEURES, JOURS_POINCONS_OUBLIES, estPoinconSuspect, estPoinconAccepte, intervalleAccepte } from "./poinconsOublies";

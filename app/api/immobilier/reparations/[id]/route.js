import { routesElement } from "@/lib/immobilierRoutes";
import { suiteReparation, appliquerFournisseur } from "@/lib/immobilier";
import { statutAutomatique, STATUTS_AUTO } from "@/lib/taxesTravaux";

// Passée à « Terminée » sans date de fin : aujourd'hui. Sans changement à la
// main, le statut suit la date prévue : planifiée, puis en cours le jour venu
// (lib/taxesTravaux.js). Le locataire qui l'a demandée est avisé par
// courriel quand l'état, la date prévue ou la réponse changent
// (suiteReparation).
export const { PATCH, DELETE } = routesElement("reparationImmo", "reparation", {
  avant: (data, { element }) => {
    if (data.statut === undefined || data.statut === element.statut) {
      const auto = statutAutomatique({ ...element, ...data }, STATUTS_AUTO.immo);
      if (auto !== element.statut) data.statut = auto;
    }
    if (data.statut === "TERMINEE" && !element.dateFin && data.dateFin === undefined) data.dateFin = new Date(`${new Date().toISOString().slice(0, 10)}T12:00:00Z`);
    return appliquerFournisseur(data, "entrepreneur");
  },
  apres: (r, { avant }) => suiteReparation(r, avant),
});

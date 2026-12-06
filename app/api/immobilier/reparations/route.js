import { routesCollection } from "@/lib/immobilierRoutes";
import { creerReparation, appliquerFournisseur } from "@/lib/immobilier";
import { statutAutomatique, STATUTS_AUTO } from "@/lib/taxesTravaux";

// Nouvelle réparation : planifiée dès qu'une date est prévue, en cours si
// elle est déjà venue (lib/taxesTravaux.js)
export const { POST } = routesCollection("reparationImmo", "reparation", {
  avant: (data, { session }) => {
    data.creePar = session.nom;
    if (!["TERMINEE", "ANNULEE"].includes(data.statut)) data.statut = statutAutomatique({ ...data, statut: data.statut || "NOUVELLE" }, STATUTS_AUTO.immo);
    return appliquerFournisseur(data, "entrepreneur");
  },
  creer: (data) => creerReparation(data),
});

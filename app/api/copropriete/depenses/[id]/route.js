import { routesElement } from "@/lib/coproprieteRoutes";
import { appliquerFournisseurCopro } from "@/lib/copropriete";

export const { PATCH, DELETE } = routesElement("depenseCopro", "depense", {
  avant: (data) => appliquerFournisseurCopro(data),
});

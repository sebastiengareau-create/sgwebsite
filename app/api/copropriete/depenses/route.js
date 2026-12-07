import { routesCollection } from "@/lib/coproprieteRoutes";
import { appliquerFournisseurCopro } from "@/lib/copropriete";

// Dépense du syndicat (Charges → Dépenses). Avec la Copropriété reliée à la
// comptabilité : { payee: true, modePaiement } paie tout de suite la facture
// aux comptes à payer (lib/coproprieteRoutes.js)
export const { POST } = routesCollection("depenseCopro", "depense", {
  avant: (data, { session }) => {
    data.creePar = session.nom;
    return appliquerFournisseurCopro(data);
  },
});

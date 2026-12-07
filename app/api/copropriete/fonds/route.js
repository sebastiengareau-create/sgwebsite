import { routesCollection } from "@/lib/coproprieteRoutes";

// Mouvement du fonds de prévoyance (Charges → Prévoyance) : solde de départ,
// intérêts, cotisation spéciale, ajustement — suivi seulement, rien aux livres
export const { POST } = routesCollection("mouvementFondsCopro", "mouvementFonds", {
  avant: (data, { session }) => {
    data.creePar = session.nom;
  },
});

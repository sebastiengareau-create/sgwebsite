import { routesCollection } from "@/lib/immobilierRoutes";
import { declencherImmo } from "@/lib/immobilierRegles";

export const { POST } = routesCollection("paiementImmo", "paiement", {
  avant: (data, { session }) => { data.creePar = session.nom; },
  // Automatisations « un paiement de loyer est inscrit » (lib/immobilierRegles.js)
  apres: (paiement) => declencherImmo("PAIEMENT_RECU", { paiementId: paiement.id }),
});

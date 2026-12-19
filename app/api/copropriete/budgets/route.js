import { routesCollection } from "@/lib/coproprieteRoutes";
import { verifierBudgetUnique } from "@/lib/copropriete";
import { lirePostesBudget, totalPostes } from "@/lib/coproprieteCalculs";
import { synchroniserBudgetsComptablesCopro } from "@/lib/budget";

// Un budget par exercice et par bâtiment (sans bâtiment : la copropriété entière).
// postes (facultatif) : prévisions par poste — les charges courantes en sont
// alors la somme
export const { POST } = routesCollection("budgetCopro", "budget", {
  doublon: "Le budget de cet exercice existe déjà pour ce bâtiment.",
  // Le budget comptable relié (Comptabilité → Budget et réel) suit
  apres: () => synchroniserBudgetsComptablesCopro().catch((e) => console.error("[budget] synchronisation copropriété", e)),
  avant: async (data, { body }) => {
    const erreur = await verifierBudgetUnique({ annee: data.annee, batimentId: data.batimentId });
    if (erreur) return { erreur };
    if (body.postes !== undefined) {
      const r = lirePostesBudget(body.postes);
      if (r.erreur) return { erreur: r.erreur };
      data.postes = r.postes;
      if (totalPostes(r.postes) > 0) data.chargesCourantes = totalPostes(r.postes);
    }
  },
});

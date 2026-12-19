import { routesElement } from "@/lib/coproprieteRoutes";
import { verifierBudgetUnique } from "@/lib/copropriete";
import { lirePostesBudget, totalPostes } from "@/lib/coproprieteCalculs";
import { synchroniserBudgetsComptablesCopro } from "@/lib/budget";

// Un budget par exercice et par bâtiment (sans bâtiment : la copropriété entière).
// postes : prévisions par poste — remplies, les charges courantes en sont la
// somme (un budget sans postes garde ses charges courantes saisies d'un bloc)
export const { PATCH, DELETE } = routesElement("budgetCopro", "budget", {
  doublon: "Le budget de cet exercice existe déjà pour ce bâtiment.",
  // Le budget comptable relié (Comptabilité → Budget et réel) suit
  apres: () => synchroniserBudgetsComptablesCopro().catch((e) => console.error("[budget] synchronisation copropriété", e)),
  avant: async (data, { element, body }) => {
    if (body.postes !== undefined) {
      const r = lirePostesBudget(body.postes);
      if (r.erreur) return { erreur: r.erreur };
      data.postes = r.postes;
      if (totalPostes(r.postes) > 0) data.chargesCourantes = totalPostes(r.postes);
    } else if (data.chargesCourantes !== undefined && totalPostes(element.postes) > 0) {
      // Les charges courantes suivent les postes
      data.chargesCourantes = totalPostes(element.postes);
    }
    if (data.annee === undefined && data.batimentId === undefined) return;
    const erreur = await verifierBudgetUnique({
      annee: data.annee ?? element.annee,
      batimentId: data.batimentId !== undefined ? data.batimentId : element.batimentId,
      id: element.id,
    });
    if (erreur) return { erreur };
  },
});

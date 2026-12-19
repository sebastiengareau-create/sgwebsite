-- Copropriété : budget par poste (prévision et réel) — colonne ajoutée seulement.

-- AlterTable
ALTER TABLE "BudgetCopro" ADD COLUMN "postes" JSONB;

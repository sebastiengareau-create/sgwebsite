-- Budget comptable relié au budget de la Copropriété — colonne ajoutée seulement.

-- AlterTable
ALTER TABLE "BudgetComptable" ADD COLUMN "relieCopro" BOOLEAN NOT NULL DEFAULT false;

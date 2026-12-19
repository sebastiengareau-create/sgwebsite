-- Comptabilité : budget et réel — table ajoutée seulement.

-- CreateTable
CREATE TABLE "BudgetComptable" (
    "id" TEXT NOT NULL,
    "annee" INTEGER NOT NULL,
    "moisDebut" INTEGER NOT NULL DEFAULT 1,
    "lignes" JSONB NOT NULL DEFAULT '{}',
    "notes" TEXT,
    "adopteLe" TIMESTAMP(3),
    "adoptePar" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "majLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BudgetComptable_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BudgetComptable_annee_key" ON "BudgetComptable"("annee");

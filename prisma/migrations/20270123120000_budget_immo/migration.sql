-- Immobilier : budget annuel par immeuble, relié au budget comptable — table et colonne ajoutées seulement.

-- AlterTable
ALTER TABLE "BudgetComptable" ADD COLUMN "relieImmo" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "BudgetImmo" (
    "id" TEXT NOT NULL,
    "immeubleId" TEXT NOT NULL,
    "annee" INTEGER NOT NULL,
    "loyers" DOUBLE PRECISION,
    "vacance" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "autresRevenus" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "postes" JSONB NOT NULL DEFAULT '{}',
    "notes" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "majLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BudgetImmo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BudgetImmo_immeubleId_annee_key" ON "BudgetImmo"("immeubleId", "annee");

-- AddForeignKey
ALTER TABLE "BudgetImmo" ADD CONSTRAINT "BudgetImmo_immeubleId_fkey" FOREIGN KEY ("immeubleId") REFERENCES "ImmeubleImmo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

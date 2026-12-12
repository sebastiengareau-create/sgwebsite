-- Prélèvement bancaire préautorisé des factures des Abonnements
-- (lib/prelevements.js, module « ABO ») : colonnes ajoutées seulement.

-- AlterTable
ALTER TABLE "PrelevementBancaire" ADD COLUMN "abonnementId" TEXT;
ALTER TABLE "PrelevementBancaire" ADD COLUMN "clientId" TEXT;

-- AlterTable
ALTER TABLE "DebitBancaire" ADD COLUMN "factureAboId" TEXT;

-- AlterTable
ALTER TABLE "Abonnement" ADD COLUMN "jetonPrelevement" TEXT;

-- CreateIndex
CREATE INDEX "PrelevementBancaire_abonnementId_idx" ON "PrelevementBancaire"("abonnementId");

-- CreateIndex
CREATE INDEX "DebitBancaire_factureAboId_idx" ON "DebitBancaire"("factureAboId");

-- CreateIndex
CREATE UNIQUE INDEX "Abonnement_jetonPrelevement_key" ON "Abonnement"("jetonPrelevement");

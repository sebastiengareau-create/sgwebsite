-- Textos des Abonnements (lib/abonnementsTextos.js) : cellulaire de
-- facturation de l'abonnement et facture liée à un texto — colonnes
-- ajoutées seulement.

-- AlterTable
ALTER TABLE "Abonnement" ADD COLUMN "contactTelephone" TEXT;

-- AlterTable
ALTER TABLE "Texto" ADD COLUMN "factureAboId" TEXT;

-- CreateIndex
CREATE INDEX "Texto_factureAboId_idx" ON "Texto"("factureAboId");

-- Virement Interac déclaré depuis la page de paiement d'une facture des Abonnements
ALTER TABLE "DeclarationInterac" ADD COLUMN "factureAboId" TEXT;
CREATE INDEX "DeclarationInterac_factureAboId_idx" ON "DeclarationInterac"("factureAboId");

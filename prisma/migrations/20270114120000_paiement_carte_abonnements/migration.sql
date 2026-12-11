-- Factures des Abonnements payables par carte (Stripe)
ALTER TABLE "FactureAbonnement" ADD COLUMN "jetonPaiement" TEXT;
CREATE UNIQUE INDEX "FactureAbonnement_jetonPaiement_key" ON "FactureAbonnement"("jetonPaiement");

ALTER TABLE "PaiementEnLigne" ADD COLUMN "factureAboId" TEXT;
ALTER TABLE "PaiementEnLigne" ADD COLUMN "paiementAboId" TEXT;
CREATE INDEX "PaiementEnLigne_factureAboId_idx" ON "PaiementEnLigne"("factureAboId");

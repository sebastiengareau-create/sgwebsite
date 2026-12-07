-- Paiement en ligne (Stripe) du solde d'une unité de copropriété, depuis le
-- portail du copropriétaire : l'unité payée et le paiement inscrit à son compte
ALTER TABLE "PaiementEnLigne" ADD COLUMN "uniteCoproId" TEXT;
ALTER TABLE "PaiementEnLigne" ADD COLUMN "paiementCoproId" TEXT;

CREATE INDEX "PaiementEnLigne_uniteCoproId_idx" ON "PaiementEnLigne"("uniteCoproId");

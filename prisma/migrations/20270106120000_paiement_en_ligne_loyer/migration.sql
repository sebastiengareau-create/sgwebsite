-- Loyer payé en ligne à l'espace locataire (Immobilier) : bail payé et
-- paiement inscrit à son compte
ALTER TABLE "PaiementEnLigne" ADD COLUMN "bailImmoId" TEXT;
ALTER TABLE "PaiementEnLigne" ADD COLUMN "paiementImmoId" TEXT;
CREATE INDEX "PaiementEnLigne_bailImmoId_idx" ON "PaiementEnLigne"("bailImmoId");

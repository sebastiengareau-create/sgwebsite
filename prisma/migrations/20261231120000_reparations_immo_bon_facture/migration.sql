-- Immobilier : bon de commande (contrat) à l'entrepreneur et facture de
-- l'entrepreneur au bon poste des comptes à payer
ALTER TABLE "ReparationImmo" ADD COLUMN "poste" TEXT;
ALTER TABLE "ReparationImmo" ADD COLUMN "dateFacture" TIMESTAMP(3);
ALTER TABLE "ReparationImmo" ADD COLUMN "conditions" TEXT;
ALTER TABLE "ReparationImmo" ADD COLUMN "bonEnvoyeLe" TIMESTAMP(3);
ALTER TABLE "ReparationImmo" ADD COLUMN "bonEnvoyeA" TEXT;

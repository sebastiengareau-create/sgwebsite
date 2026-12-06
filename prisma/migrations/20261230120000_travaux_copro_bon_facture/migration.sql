-- Copropriété : bon de commande (contrat) au fournisseur et facture du
-- fournisseur au bon poste des comptes à payer
ALTER TABLE "TravailCopro" ADD COLUMN "poste" TEXT;
ALTER TABLE "TravailCopro" ADD COLUMN "dateFacture" TIMESTAMP(3);
ALTER TABLE "TravailCopro" ADD COLUMN "conditions" TEXT;
ALTER TABLE "TravailCopro" ADD COLUMN "bonEnvoyeLe" TIMESTAMP(3);
ALTER TABLE "TravailCopro" ADD COLUMN "bonEnvoyeA" TEXT;

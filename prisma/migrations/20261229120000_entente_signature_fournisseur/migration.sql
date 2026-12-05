-- Lettre d'entente des abonnements : signature du fournisseur avant l'envoi
ALTER TABLE "EntenteAbonnement" ADD COLUMN "fournisseurNom" TEXT;
ALTER TABLE "EntenteAbonnement" ADD COLUMN "fournisseurSignature" TEXT;
ALTER TABLE "EntenteAbonnement" ADD COLUMN "fournisseurSigneLe" TIMESTAMP(3);
ALTER TABLE "EntenteAbonnement" ADD COLUMN "fournisseurSignePar" TEXT;
ALTER TABLE "EntenteAbonnement" ADD COLUMN "fournisseurIp" TEXT;

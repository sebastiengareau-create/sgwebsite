-- Abonnements : parc des installations (branche suivie, fréquence de vérification, jeton de santé, dernière vérification, panne en cours, alertes envoyées)
ALTER TABLE "InstallationClientAbo" ADD COLUMN "branche" TEXT;
ALTER TABLE "InstallationClientAbo" ADD COLUMN "surveillance" TEXT NOT NULL DEFAULT 'HEURE';
ALTER TABLE "InstallationClientAbo" ADD COLUMN "jetonSante" TEXT;
ALTER TABLE "InstallationClientAbo" ADD COLUMN "sante" JSONB;
ALTER TABLE "InstallationClientAbo" ADD COLUMN "horsLigneDepuis" TIMESTAMP(3);
ALTER TABLE "InstallationClientAbo" ADD COLUMN "alertes" JSONB;

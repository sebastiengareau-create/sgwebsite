-- Nouveau contrat : premiers mois payés d'avance sur la première facture
ALTER TABLE "Abonnement" ADD COLUMN "moisAvance" INTEGER NOT NULL DEFAULT 0;

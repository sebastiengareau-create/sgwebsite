-- Feuilles de temps : temps payé ajusté par le gérant, sans toucher au
-- pointage — colonnes ajoutées seulement.
ALTER TABLE "Quart" ADD COLUMN "payeDebut" TIMESTAMP(3),
ADD COLUMN "payeFin" TIMESTAMP(3),
ADD COLUMN "payeAjustePar" TEXT;

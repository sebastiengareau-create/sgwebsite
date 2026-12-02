-- Inspection numérique : mention au bas du rapport, et tâche du bon qui la
-- porte (inspection donnée à faire à l'horodateur)
ALTER TABLE "Inspection" ADD COLUMN "mention" TEXT;
ALTER TABLE "Inspection" ADD COLUMN "problemeId" TEXT;

CREATE UNIQUE INDEX "Inspection_problemeId_key" ON "Inspection"("problemeId");

ALTER TABLE "Inspection" ADD CONSTRAINT "Inspection_problemeId_fkey" FOREIGN KEY ("problemeId") REFERENCES "Probleme"("id") ON DELETE SET NULL ON UPDATE CASCADE;

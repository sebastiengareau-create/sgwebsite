-- Calendrier : employé assigné à un rendez-vous (vue « Par mécanicien »)
-- — colonne ajoutée seulement.

-- AlterTable
ALTER TABLE "RendezVous" ADD COLUMN "employeId" TEXT;

-- CreateIndex
CREATE INDEX "RendezVous_employeId_idx" ON "RendezVous"("employeId");

-- AddForeignKey
ALTER TABLE "RendezVous" ADD CONSTRAINT "RendezVous_employeId_fkey" FOREIGN KEY ("employeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

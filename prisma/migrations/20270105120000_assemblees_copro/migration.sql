-- Assemblées des copropriétaires : ordre du jour, convocation, présences et
-- procurations, votes selon les quotes-parts, procès-verbal
CREATE TABLE "AssembleeCopro" (
    "id" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'ANNUELLE',
    "date" TIMESTAMP(3) NOT NULL,
    "heure" TEXT,
    "lieu" TEXT,
    "batimentId" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'PREPARATION',
    "convoqueeLe" TIMESTAMP(3),
    "convoqueeA" TEXT,
    "presences" JSONB,
    "president" TEXT,
    "secretaire" TEXT,
    "ouverteA" TEXT,
    "leveeA" TEXT,
    "notes" TEXT,
    "pvDocumentId" TEXT,
    "creePar" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssembleeCopro_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PointAssembleeCopro" (
    "id" TEXT NOT NULL,
    "assembleeId" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "titre" TEXT NOT NULL,
    "description" TEXT,
    "vote" BOOLEAN NOT NULL DEFAULT false,
    "majorite" TEXT NOT NULL DEFAULT 'SIMPLE',
    "votes" JSONB,
    "decision" TEXT,

    CONSTRAINT "PointAssembleeCopro_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AssembleeCopro_date_idx" ON "AssembleeCopro"("date");
CREATE INDEX "PointAssembleeCopro_assembleeId_ordre_idx" ON "PointAssembleeCopro"("assembleeId", "ordre");

ALTER TABLE "AssembleeCopro" ADD CONSTRAINT "AssembleeCopro_batimentId_fkey" FOREIGN KEY ("batimentId") REFERENCES "BatimentCopro"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PointAssembleeCopro" ADD CONSTRAINT "PointAssembleeCopro_assembleeId_fkey" FOREIGN KEY ("assembleeId") REFERENCES "AssembleeCopro"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Vote à distance aux assemblées des copropriétaires (lib/assemblees.js)
ALTER TABLE "AssembleeCopro" ADD COLUMN "voteDistance" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "AssembleeCopro" ADD COLUMN "lienVisio" TEXT;
ALTER TABLE "PointAssembleeCopro" ADD COLUMN "voteOuvert" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "ParticipationDistanceCopro" (
    "id" TEXT NOT NULL,
    "assembleeId" TEXT NOT NULL,
    "uniteId" TEXT NOT NULL,
    "coproprietaireId" TEXT,
    "nom" TEXT NOT NULL,
    "ip" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ParticipationDistanceCopro_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ParticipationDistanceCopro_assembleeId_uniteId_key" ON "ParticipationDistanceCopro"("assembleeId", "uniteId");
ALTER TABLE "ParticipationDistanceCopro" ADD CONSTRAINT "ParticipationDistanceCopro_assembleeId_fkey" FOREIGN KEY ("assembleeId") REFERENCES "AssembleeCopro"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "VoteDistanceCopro" (
    "id" TEXT NOT NULL,
    "pointId" TEXT NOT NULL,
    "uniteId" TEXT NOT NULL,
    "choix" TEXT NOT NULL,
    "coproprietaireId" TEXT,
    "nom" TEXT NOT NULL,
    "ip" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "VoteDistanceCopro_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "VoteDistanceCopro_pointId_uniteId_key" ON "VoteDistanceCopro"("pointId", "uniteId");
ALTER TABLE "VoteDistanceCopro" ADD CONSTRAINT "VoteDistanceCopro_pointId_fkey" FOREIGN KEY ("pointId") REFERENCES "PointAssembleeCopro"("id") ON DELETE CASCADE ON UPDATE CASCADE;

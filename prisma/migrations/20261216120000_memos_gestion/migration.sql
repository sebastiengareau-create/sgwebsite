-- Mémos internes de l'Immobilier et de la Copropriété (lib/memos.js)
CREATE TABLE "MemoGestion" (
    "id" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'NOTE',
    "texte" TEXT NOT NULL,
    "sujet" TEXT,
    "destinataire" TEXT,
    "envoi" TEXT,
    "erreurEnvoi" TEXT,
    "epingle" BOOLEAN NOT NULL DEFAULT false,
    "confidentiel" BOOLEAN NOT NULL DEFAULT false,
    "auteurId" TEXT,
    "auteurNom" TEXT,
    "rappelLe" TIMESTAMP(3),
    "responsableId" TEXT,
    "responsableNom" TEXT,
    "rappelAvise" BOOLEAN NOT NULL DEFAULT false,
    "faitLe" TIMESTAMP(3),
    "faitPar" TEXT,
    "modifieLe" TIMESTAMP(3),
    "modifiePar" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MemoGestion_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LienMemo" (
    "id" TEXT NOT NULL,
    "memoId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "cibleId" TEXT NOT NULL,
    "libelle" TEXT,

    CONSTRAINT "LienMemo_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MemoGestion_module_creeLe_idx" ON "MemoGestion"("module", "creeLe");
CREATE INDEX "MemoGestion_rappelLe_idx" ON "MemoGestion"("rappelLe");
CREATE UNIQUE INDEX "LienMemo_memoId_type_cibleId_key" ON "LienMemo"("memoId", "type", "cibleId");
CREATE INDEX "LienMemo_type_cibleId_idx" ON "LienMemo"("type", "cibleId");

ALTER TABLE "LienMemo" ADD CONSTRAINT "LienMemo_memoId_fkey" FOREIGN KEY ("memoId") REFERENCES "MemoGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

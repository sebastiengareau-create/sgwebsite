-- Dépenses du syndicat de copropriété (Charges → Dépenses)
CREATE TABLE "DepenseCopro" (
    "id" TEXT NOT NULL,
    "batimentId" TEXT,
    "date" TIMESTAMP(3) NOT NULL,
    "poste" TEXT NOT NULL,
    "description" TEXT,
    "montant" DOUBLE PRECISION NOT NULL,
    "tps" DOUBLE PRECISION,
    "tvq" DOUBLE PRECISION,
    "payeA" TEXT,
    "fournisseurId" TEXT,
    "reference" TEXT,
    "creePar" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DepenseCopro_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DepenseCopro_date_idx" ON "DepenseCopro"("date");
CREATE INDEX "DepenseCopro_batimentId_idx" ON "DepenseCopro"("batimentId");

ALTER TABLE "DepenseCopro" ADD CONSTRAINT "DepenseCopro_batimentId_fkey" FOREIGN KEY ("batimentId") REFERENCES "BatimentCopro"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DepenseCopro" ADD CONSTRAINT "DepenseCopro_fournisseurId_fkey" FOREIGN KEY ("fournisseurId") REFERENCES "Fournisseur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

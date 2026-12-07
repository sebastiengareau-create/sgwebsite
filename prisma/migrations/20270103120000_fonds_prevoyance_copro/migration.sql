-- Mouvements du fonds de prévoyance de la copropriété (solde de départ, intérêts…)
CREATE TABLE "MouvementFondsCopro" (
    "id" TEXT NOT NULL,
    "batimentId" TEXT,
    "date" TIMESTAMP(3) NOT NULL,
    "type" TEXT NOT NULL,
    "montant" DOUBLE PRECISION NOT NULL,
    "description" TEXT,
    "creePar" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MouvementFondsCopro_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MouvementFondsCopro_batimentId_date_idx" ON "MouvementFondsCopro"("batimentId", "date");

ALTER TABLE "MouvementFondsCopro" ADD CONSTRAINT "MouvementFondsCopro_batimentId_fkey" FOREIGN KEY ("batimentId") REFERENCES "BatimentCopro"("id") ON DELETE CASCADE ON UPDATE CASCADE;

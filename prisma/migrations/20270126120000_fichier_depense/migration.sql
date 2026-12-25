-- CreateTable
CREATE TABLE "FichierDepense" (
    "id" TEXT NOT NULL,
    "depenseId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "typeMime" TEXT NOT NULL,
    "taille" INTEGER NOT NULL,
    "donnees" BYTEA NOT NULL,
    "ajoutePar" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FichierDepense_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FichierDepense_depenseId_idx" ON "FichierDepense"("depenseId");

-- AddForeignKey
ALTER TABLE "FichierDepense" ADD CONSTRAINT "FichierDepense_depenseId_fkey" FOREIGN KEY ("depenseId") REFERENCES "Depense"("id") ON DELETE CASCADE ON UPDATE CASCADE;

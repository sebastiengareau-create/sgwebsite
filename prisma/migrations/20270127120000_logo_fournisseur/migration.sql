-- CreateTable
CREATE TABLE "LogoFournisseur" (
    "id" TEXT NOT NULL,
    "fournisseurId" TEXT NOT NULL,
    "donnees" BYTEA NOT NULL,
    "ajoutePar" TEXT,
    "ajouteLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LogoFournisseur_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LogoFournisseur_fournisseurId_key" ON "LogoFournisseur"("fournisseurId");

-- AddForeignKey
ALTER TABLE "LogoFournisseur" ADD CONSTRAINT "LogoFournisseur_fournisseurId_fkey" FOREIGN KEY ("fournisseurId") REFERENCES "Fournisseur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

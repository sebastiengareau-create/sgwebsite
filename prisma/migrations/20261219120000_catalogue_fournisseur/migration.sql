-- Listes de prix des fournisseurs (lib/catalogueFournisseur.js)
CREATE TABLE "ArticleCatalogue" (
    "id" TEXT NOT NULL,
    "fournisseurId" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "numeroCle" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "coutant" DOUBLE PRECISION,
    "prixSuggere" DOUBLE PRECISION,
    "codeBarre" TEXT,
    "marque" TEXT,
    "majLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ArticleCatalogue_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ImportCatalogue" (
    "id" TEXT NOT NULL,
    "fournisseurId" TEXT NOT NULL,
    "fichier" TEXT NOT NULL,
    "nbArticles" INTEGER NOT NULL,
    "nbNouveaux" INTEGER NOT NULL DEFAULT 0,
    "nbHausses" INTEGER NOT NULL DEFAULT 0,
    "nbBaisses" INTEGER NOT NULL DEFAULT 0,
    "nbRetires" INTEGER NOT NULL DEFAULT 0,
    "nbPiecesMaj" INTEGER NOT NULL DEFAULT 0,
    "creePar" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImportCatalogue_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ArticleCatalogue_fournisseurId_numeroCle_key" ON "ArticleCatalogue"("fournisseurId", "numeroCle");
CREATE INDEX "ArticleCatalogue_numeroCle_idx" ON "ArticleCatalogue"("numeroCle");
CREATE INDEX "ImportCatalogue_fournisseurId_idx" ON "ImportCatalogue"("fournisseurId");

ALTER TABLE "ArticleCatalogue" ADD CONSTRAINT "ArticleCatalogue_fournisseurId_fkey" FOREIGN KEY ("fournisseurId") REFERENCES "Fournisseur"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ImportCatalogue" ADD CONSTRAINT "ImportCatalogue_fournisseurId_fkey" FOREIGN KEY ("fournisseurId") REFERENCES "Fournisseur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

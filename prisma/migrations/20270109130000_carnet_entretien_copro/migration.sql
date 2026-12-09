-- Carnet d'entretien de la Loi 16 (Copropriété → Entretien → Carnet)
CREATE TABLE "CarnetCopro" (
    "id" TEXT NOT NULL,
    "batimentId" TEXT,
    "professionnel" TEXT,
    "ordre" TEXT,
    "numeroMembre" TEXT,
    "firme" TEXT,
    "dateCarnet" TIMESTAMP(3),
    "documentId" TEXT,
    "notes" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CarnetCopro_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CarnetCopro_batimentId_idx" ON "CarnetCopro"("batimentId");
ALTER TABLE "CarnetCopro" ADD CONSTRAINT "CarnetCopro_batimentId_fkey" FOREIGN KEY ("batimentId") REFERENCES "BatimentCopro"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ComposanteCopro" (
    "id" TEXT NOT NULL,
    "carnetId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "categorie" TEXT NOT NULL DEFAULT 'AUTRE',
    "emplacement" TEXT,
    "anneeInstallation" INTEGER,
    "dureeVie" INTEGER,
    "anneeRemplacement" INTEGER,
    "coutRemplacement" DOUBLE PRECISION,
    "etat" TEXT NOT NULL DEFAULT 'BON',
    "entretienRequis" TEXT,
    "derniereInspection" TIMESTAMP(3),
    "notes" TEXT,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ComposanteCopro_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ComposanteCopro_carnetId_idx" ON "ComposanteCopro"("carnetId");
ALTER TABLE "ComposanteCopro" ADD CONSTRAINT "ComposanteCopro_carnetId_fkey" FOREIGN KEY ("carnetId") REFERENCES "CarnetCopro"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TravailCopro" ADD COLUMN "composanteId" TEXT;
ALTER TABLE "TravailCopro" ADD CONSTRAINT "TravailCopro_composanteId_fkey" FOREIGN KEY ("composanteId") REFERENCES "ComposanteCopro"("id") ON DELETE SET NULL ON UPDATE CASCADE;

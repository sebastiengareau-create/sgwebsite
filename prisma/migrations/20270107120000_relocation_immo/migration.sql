-- Relocation des logements (module Immobilier) : annonce, photos, candidats
CREATE TABLE "AnnonceImmo" (
    "id" TEXT NOT NULL,
    "logementId" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'BROUILLON',
    "jeton" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "description" TEXT,
    "loyer" DOUBLE PRECISION NOT NULL,
    "disponibleLe" TIMESTAMP(3),
    "dureeMois" INTEGER NOT NULL DEFAULT 12,
    "services" TEXT,
    "animaux" TEXT,
    "fumeur" TEXT,
    "stationnement" TEXT,
    "visites" TEXT,
    "publieeLe" TIMESTAMP(3),
    "bailId" TEXT,
    "creePar" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "majLe" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AnnonceImmo_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PhotoAnnonceImmo" (
    "id" TEXT NOT NULL,
    "annonceId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PhotoAnnonceImmo_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CandidatImmo" (
    "id" TEXT NOT NULL,
    "annonceId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "courriel" TEXT,
    "telephone" TEXT,
    "adresseActuelle" TEXT,
    "locateurActuel" TEXT,
    "occupants" INTEGER,
    "animaux" TEXT,
    "emmenagementLe" TIMESTAMP(3),
    "message" TEXT,
    "consentementCredit" BOOLEAN NOT NULL DEFAULT false,
    "dateNaissance" TIMESTAMP(3),
    "statut" TEXT NOT NULL DEFAULT 'NOUVEAU',
    "visiteLe" TIMESTAMP(3),
    "note" TEXT,
    "ip" TEXT,
    "locataireId" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "majLe" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CandidatImmo_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AnnonceImmo_jeton_key" ON "AnnonceImmo"("jeton");
CREATE INDEX "AnnonceImmo_logementId_idx" ON "AnnonceImmo"("logementId");
CREATE INDEX "AnnonceImmo_statut_idx" ON "AnnonceImmo"("statut");
CREATE INDEX "PhotoAnnonceImmo_annonceId_idx" ON "PhotoAnnonceImmo"("annonceId");
CREATE INDEX "CandidatImmo_annonceId_idx" ON "CandidatImmo"("annonceId");

ALTER TABLE "AnnonceImmo" ADD CONSTRAINT "AnnonceImmo_logementId_fkey" FOREIGN KEY ("logementId") REFERENCES "LogementImmo"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PhotoAnnonceImmo" ADD CONSTRAINT "PhotoAnnonceImmo_annonceId_fkey" FOREIGN KEY ("annonceId") REFERENCES "AnnonceImmo"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CandidatImmo" ADD CONSTRAINT "CandidatImmo_annonceId_fkey" FOREIGN KEY ("annonceId") REFERENCES "AnnonceImmo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

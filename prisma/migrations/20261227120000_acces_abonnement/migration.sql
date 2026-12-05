-- Abonnements : accès du client à son appli et lettre de bienvenue
CREATE TABLE "AccesAbonnement" (
    "id" TEXT NOT NULL,
    "abonnementId" TEXT NOT NULL,
    "adresse" TEXT,
    "utilisateur" TEXT,
    "motDePasse" TEXT,
    "envoiAuto" BOOLEAN NOT NULL DEFAULT false,
    "envoyeeLe" TIMESTAMP(3),
    "envoyeeA" TEXT,
    "envoyeePar" TEXT,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AccesAbonnement_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AccesAbonnement_abonnementId_key" ON "AccesAbonnement"("abonnementId");

ALTER TABLE "AccesAbonnement" ADD CONSTRAINT "AccesAbonnement_abonnementId_fkey" FOREIGN KEY ("abonnementId") REFERENCES "Abonnement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "DocumentAbo" (
    "id" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "description" TEXT,
    "nomFichier" TEXT NOT NULL,
    "taille" INTEGER NOT NULL,
    "empreinte" TEXT NOT NULL,
    "donnees" BYTEA NOT NULL,
    "creePar" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentAbo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EnvoiAbo" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "abonnementId" TEXT,
    "type" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "sujet" TEXT,
    "a" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'ENVOYE',
    "erreur" TEXT,
    "idCourriel" TEXT,
    "nomFichier" TEXT,
    "taille" INTEGER,
    "empreinte" TEXT,
    "pdf" BYTEA,
    "factureId" TEXT,
    "ententeId" TEXT,
    "documentId" TEXT,
    "envoyePar" TEXT,
    "envoyeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EnvoiAbo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EnvoiAbo_clientId_envoyeLe_idx" ON "EnvoiAbo"("clientId", "envoyeLe");

-- CreateIndex
CREATE INDEX "EnvoiAbo_documentId_idx" ON "EnvoiAbo"("documentId");

-- AddForeignKey
ALTER TABLE "EnvoiAbo" ADD CONSTRAINT "EnvoiAbo_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnvoiAbo" ADD CONSTRAINT "EnvoiAbo_abonnementId_fkey" FOREIGN KEY ("abonnementId") REFERENCES "Abonnement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnvoiAbo" ADD CONSTRAINT "EnvoiAbo_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "DocumentAbo"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- CreateTable
CREATE TABLE "Abonnement" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "contactNom" TEXT,
    "contactCourriel" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'ACTIF',
    "frequence" TEXT NOT NULL DEFAULT 'MENSUEL',
    "jourFacturation" INTEGER NOT NULL DEFAULT 1,
    "dateDebut" TIMESTAMP(3) NOT NULL,
    "dateFin" TIMESTAMP(3),
    "prochaineFacturation" TIMESTAMP(3) NOT NULL,
    "proratiser" BOOLEAN NOT NULL DEFAULT true,
    "delaiPaiement" INTEGER NOT NULL DEFAULT 15,
    "note" TEXT,
    "notesInternes" TEXT,
    "creePar" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Abonnement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneAbonnement" (
    "id" TEXT NOT NULL,
    "abonnementId" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "description" TEXT NOT NULL,
    "quantite" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "prixUnitaire" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "LigneAbonnement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FactureAbonnement" (
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "abonnementId" TEXT,
    "clientId" TEXT NOT NULL,
    "periodeDebut" TIMESTAMP(3),
    "periodeFin" TIMESTAMP(3),
    "dateEmission" TIMESTAMP(3) NOT NULL,
    "dateEcheance" TIMESTAMP(3) NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'IMPAYEE',
    "sousTotal" DOUBLE PRECISION NOT NULL,
    "tpsTaux" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tvqTaux" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tpsMontant" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tvqMontant" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "total" DOUBLE PRECISION NOT NULL,
    "montantPaye" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "note" TEXT,
    "envoyeeLe" TIMESTAMP(3),
    "envoyeeA" TEXT,
    "rappelEnvoyeLe" TIMESTAMP(3),
    "annuleeLe" TIMESTAMP(3),
    "motifAnnulation" TEXT,
    "creePar" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FactureAbonnement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneFactureAbonnement" (
    "id" TEXT NOT NULL,
    "factureId" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "description" TEXT NOT NULL,
    "quantite" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "prixUnitaire" DOUBLE PRECISION NOT NULL,
    "montant" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "LigneFactureAbonnement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaiementAbonnement" (
    "id" TEXT NOT NULL,
    "factureId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "montant" DOUBLE PRECISION NOT NULL,
    "mode" TEXT NOT NULL,
    "reference" TEXT,
    "note" TEXT,
    "compteTresorerieId" TEXT,
    "creePar" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaiementAbonnement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EntenteAbonnement" (
    "id" TEXT NOT NULL,
    "abonnementId" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "contenu" TEXT NOT NULL,
    "pdf" BYTEA NOT NULL,
    "empreinte" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'BROUILLON',
    "jeton" TEXT,
    "signataireNom" TEXT,
    "courriel" TEXT,
    "demandeLe" TIMESTAMP(3),
    "vuLe" TIMESTAMP(3),
    "reponduLe" TIMESTAMP(3),
    "nomInscrit" TEXT,
    "signature" TEXT,
    "ip" TEXT,
    "navigateur" TEXT,
    "note" TEXT,
    "pdfSigne" BYTEA,
    "empreinteSignee" TEXT,
    "creePar" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EntenteAbonnement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Abonnement_clientId_idx" ON "Abonnement"("clientId");

-- CreateIndex
CREATE INDEX "Abonnement_statut_prochaineFacturation_idx" ON "Abonnement"("statut", "prochaineFacturation");

-- CreateIndex
CREATE INDEX "LigneAbonnement_abonnementId_idx" ON "LigneAbonnement"("abonnementId");

-- CreateIndex
CREATE UNIQUE INDEX "FactureAbonnement_numero_key" ON "FactureAbonnement"("numero");

-- CreateIndex
CREATE INDEX "FactureAbonnement_clientId_idx" ON "FactureAbonnement"("clientId");

-- CreateIndex
CREATE INDEX "FactureAbonnement_abonnementId_idx" ON "FactureAbonnement"("abonnementId");

-- CreateIndex
CREATE INDEX "FactureAbonnement_statut_dateEcheance_idx" ON "FactureAbonnement"("statut", "dateEcheance");

-- CreateIndex
CREATE INDEX "FactureAbonnement_dateEmission_idx" ON "FactureAbonnement"("dateEmission");

-- CreateIndex
CREATE INDEX "LigneFactureAbonnement_factureId_idx" ON "LigneFactureAbonnement"("factureId");

-- CreateIndex
CREATE INDEX "PaiementAbonnement_factureId_idx" ON "PaiementAbonnement"("factureId");

-- CreateIndex
CREATE INDEX "PaiementAbonnement_date_idx" ON "PaiementAbonnement"("date");

-- CreateIndex
CREATE UNIQUE INDEX "EntenteAbonnement_jeton_key" ON "EntenteAbonnement"("jeton");

-- CreateIndex
CREATE INDEX "EntenteAbonnement_abonnementId_idx" ON "EntenteAbonnement"("abonnementId");

-- AddForeignKey
ALTER TABLE "Abonnement" ADD CONSTRAINT "Abonnement_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneAbonnement" ADD CONSTRAINT "LigneAbonnement_abonnementId_fkey" FOREIGN KEY ("abonnementId") REFERENCES "Abonnement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FactureAbonnement" ADD CONSTRAINT "FactureAbonnement_abonnementId_fkey" FOREIGN KEY ("abonnementId") REFERENCES "Abonnement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FactureAbonnement" ADD CONSTRAINT "FactureAbonnement_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneFactureAbonnement" ADD CONSTRAINT "LigneFactureAbonnement_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES "FactureAbonnement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaiementAbonnement" ADD CONSTRAINT "PaiementAbonnement_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES "FactureAbonnement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EntenteAbonnement" ADD CONSTRAINT "EntenteAbonnement_abonnementId_fkey" FOREIGN KEY ("abonnementId") REFERENCES "Abonnement"("id") ON DELETE CASCADE ON UPDATE CASCADE;


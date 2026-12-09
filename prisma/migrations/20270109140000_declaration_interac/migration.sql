-- Virements Interac déclarés au portail (copropriété, immobilier)
CREATE TABLE "DeclarationInterac" (
    "id" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "uniteId" TEXT,
    "coproprietaireId" TEXT,
    "bailId" TEXT,
    "locataireId" TEXT,
    "nom" TEXT NOT NULL,
    "courriel" TEXT,
    "montant" DOUBLE PRECISION NOT NULL,
    "dateEnvoi" TIMESTAMP(3) NOT NULL,
    "reference" TEXT,
    "message" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'EN_ATTENTE',
    "paiementId" TEXT,
    "motif" TEXT,
    "traitePar" TEXT,
    "traiteLe" TIMESTAMP(3),
    "ip" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DeclarationInterac_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "DeclarationInterac_module_statut_idx" ON "DeclarationInterac"("module", "statut");
CREATE INDEX "DeclarationInterac_uniteId_idx" ON "DeclarationInterac"("uniteId");
CREATE INDEX "DeclarationInterac_bailId_idx" ON "DeclarationInterac"("bailId");

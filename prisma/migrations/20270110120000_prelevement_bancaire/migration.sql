-- Prélèvements bancaires préautorisés (Stripe, copropriété et immobilier)
CREATE TABLE "PrelevementBancaire" (
    "id" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "uniteId" TEXT,
    "coproprietaireId" TEXT,
    "bailId" TEXT,
    "locataireId" TEXT,
    "nom" TEXT NOT NULL,
    "courriel" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'OUVERT',
    "sessionId" TEXT NOT NULL,
    "customerId" TEXT,
    "setupIntentId" TEXT,
    "paymentMethodId" TEXT,
    "mandatId" TEXT,
    "banque" TEXT,
    "activeLe" TIMESTAMP(3),
    "annuleLe" TIMESTAMP(3),
    "annulePar" TEXT,
    "erreur" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PrelevementBancaire_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PrelevementBancaire_sessionId_key" ON "PrelevementBancaire"("sessionId");
CREATE INDEX "PrelevementBancaire_module_statut_idx" ON "PrelevementBancaire"("module", "statut");
CREATE INDEX "PrelevementBancaire_uniteId_idx" ON "PrelevementBancaire"("uniteId");
CREATE INDEX "PrelevementBancaire_bailId_idx" ON "PrelevementBancaire"("bailId");
CREATE INDEX "PrelevementBancaire_setupIntentId_idx" ON "PrelevementBancaire"("setupIntentId");

CREATE TABLE "DebitBancaire" (
    "id" TEXT NOT NULL,
    "prelevementId" TEXT NOT NULL,
    "periode" TEXT NOT NULL,
    "montant" DOUBLE PRECISION NOT NULL,
    "paymentIntentId" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'EN_COURS',
    "paiementId" TEXT,
    "frais" DOUBLE PRECISION,
    "erreur" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "regleLe" TIMESTAMP(3),
    CONSTRAINT "DebitBancaire_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DebitBancaire_paymentIntentId_key" ON "DebitBancaire"("paymentIntentId");
CREATE UNIQUE INDEX "DebitBancaire_prelevementId_periode_key" ON "DebitBancaire"("prelevementId", "periode");
ALTER TABLE "DebitBancaire" ADD CONSTRAINT "DebitBancaire_prelevementId_fkey" FOREIGN KEY ("prelevementId") REFERENCES "PrelevementBancaire"("id") ON DELETE CASCADE ON UPDATE CASCADE;

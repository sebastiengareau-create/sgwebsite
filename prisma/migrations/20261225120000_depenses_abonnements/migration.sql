-- Dépenses engagées pour des clients des abonnements, réparties entre eux
CREATE TABLE "DepenseAbonnement" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "categorie" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "montant" DOUBLE PRECISION NOT NULL,
    "tpsPayee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tvqPayee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "fournisseurId" TEXT,
    "payeA" TEXT,
    "reference" TEXT,
    "note" TEXT,
    "creePar" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DepenseAbonnement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PartDepenseAbonnement" (
    "id" TEXT NOT NULL,
    "depenseId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "montant" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "PartDepenseAbonnement_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DepenseAbonnement_date_idx" ON "DepenseAbonnement"("date");
CREATE INDEX "DepenseAbonnement_fournisseurId_idx" ON "DepenseAbonnement"("fournisseurId");
CREATE INDEX "PartDepenseAbonnement_depenseId_idx" ON "PartDepenseAbonnement"("depenseId");
CREATE INDEX "PartDepenseAbonnement_clientId_idx" ON "PartDepenseAbonnement"("clientId");

ALTER TABLE "DepenseAbonnement" ADD CONSTRAINT "DepenseAbonnement_fournisseurId_fkey" FOREIGN KEY ("fournisseurId") REFERENCES "Fournisseur"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PartDepenseAbonnement" ADD CONSTRAINT "PartDepenseAbonnement_depenseId_fkey" FOREIGN KEY ("depenseId") REFERENCES "DepenseAbonnement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PartDepenseAbonnement" ADD CONSTRAINT "PartDepenseAbonnement_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

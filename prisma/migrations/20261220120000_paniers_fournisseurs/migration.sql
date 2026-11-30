-- Paniers des sources de pièces (lib/paniersFournisseurs.js) : la table des
-- sessions PartsTech sert à toutes les sources ; les liens fournisseur ↔
-- fournisseur externe passent dans leur propre table (repris de partstechId,
-- qui reste en place pour les installations en retard).
ALTER TABLE "SessionPartsTech" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'partstech';

CREATE TABLE "LienFournisseurExterne" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "externeId" TEXT NOT NULL,
    "fournisseurId" TEXT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LienFournisseurExterne_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "LienFournisseurExterne_source_externeId_key" ON "LienFournisseurExterne"("source", "externeId");
CREATE INDEX "LienFournisseurExterne_fournisseurId_idx" ON "LienFournisseurExterne"("fournisseurId");

ALTER TABLE "LienFournisseurExterne" ADD CONSTRAINT "LienFournisseurExterne_fournisseurId_fkey" FOREIGN KEY ("fournisseurId") REFERENCES "Fournisseur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Les associations PartsTech déjà faites
INSERT INTO "LienFournisseurExterne" ("id", "source", "externeId", "fournisseurId")
SELECT 'lien_pt_' || "id", 'partstech', CAST("partstechId" AS TEXT), "id"
FROM "Fournisseur" WHERE "partstechId" IS NOT NULL;

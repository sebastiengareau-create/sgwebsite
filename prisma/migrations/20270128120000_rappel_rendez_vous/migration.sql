-- AlterTable
ALTER TABLE "RendezVous" ADD COLUMN     "rappelLe" TIMESTAMP(3);

-- Les rappels déjà partis par texto comptent
UPDATE "RendezVous" r SET "rappelLe" = t."le"
FROM (SELECT "rendezVousId", MAX("creeLe") AS "le" FROM "Texto" WHERE "type" = 'RAPPEL_RDV' AND "statut" <> 'ECHEC' AND "rendezVousId" IS NOT NULL GROUP BY 1) t
WHERE t."rendezVousId" = r."id";

-- Pièces vendues en fraction (au dixième) : ½ tube de graisse, 4,5 L d'huile.
-- Les quantités entières deviennent décimales ; les valeurs existantes ne
-- changent pas (5 devient 5.0).
ALTER TABLE "Piece" ADD COLUMN "fraction" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Piece" ALTER COLUMN "qte" SET DATA TYPE DOUBLE PRECISION;
ALTER TABLE "PieceUtilisee" ALTER COLUMN "qte" SET DATA TYPE DOUBLE PRECISION;
ALTER TABLE "MouvementInventaire" ALTER COLUMN "qte" SET DATA TYPE DOUBLE PRECISION;
ALTER TABLE "MouvementInventaire" ALTER COLUMN "solde" SET DATA TYPE DOUBLE PRECISION;
ALTER TABLE "PieceEstimee" ALTER COLUMN "qte" SET DATA TYPE DOUBLE PRECISION;

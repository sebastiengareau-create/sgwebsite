-- Poinçons oubliés acceptés par le gérant (Productivité par employés) :
-- intervalle accepté, qui et quand (lib/poinconsOublies.js)
ALTER TABLE "EntreeTemps" ADD COLUMN "accepteDebut" TIMESTAMP(3);
ALTER TABLE "EntreeTemps" ADD COLUMN "accepteFin" TIMESTAMP(3);
ALTER TABLE "EntreeTemps" ADD COLUMN "acceptePar" TEXT;
ALTER TABLE "EntreeTemps" ADD COLUMN "accepteLe" TIMESTAMP(3);

ALTER TABLE "EntreeTempsInterne" ADD COLUMN "accepteDebut" TIMESTAMP(3);
ALTER TABLE "EntreeTempsInterne" ADD COLUMN "accepteFin" TIMESTAMP(3);
ALTER TABLE "EntreeTempsInterne" ADD COLUMN "acceptePar" TEXT;
ALTER TABLE "EntreeTempsInterne" ADD COLUMN "accepteLe" TIMESTAMP(3);

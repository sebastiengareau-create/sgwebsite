-- Soumission : comment le client l'a reçue (courriel, texto ou lien) —
-- colonne ajoutée seulement.
ALTER TABLE "Soumission" ADD COLUMN "envoyeeA" TEXT;

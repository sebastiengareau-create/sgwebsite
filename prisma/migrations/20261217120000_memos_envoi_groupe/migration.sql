-- Mémos : résultat de chaque destinataire d'un envoi groupé (lib/memos.js)
ALTER TABLE "MemoGestion" ADD COLUMN "resultats" JSONB;

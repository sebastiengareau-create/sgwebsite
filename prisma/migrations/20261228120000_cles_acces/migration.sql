-- Clés d'accès (passkeys) des utilisateurs : connexion sans mot de passe
CREATE TABLE "CleAcces" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "credentialId" TEXT NOT NULL,
    "clePublique" BYTEA NOT NULL,
    "compteur" INTEGER NOT NULL DEFAULT 0,
    "transports" TEXT,
    "nom" TEXT NOT NULL,
    "rpId" TEXT NOT NULL,
    "synchronisee" BOOLEAN NOT NULL DEFAULT false,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "utiliseeLe" TIMESTAMP(3),

    CONSTRAINT "CleAcces_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CleAcces_credentialId_key" ON "CleAcces"("credentialId");
CREATE INDEX "CleAcces_userId_idx" ON "CleAcces"("userId");

ALTER TABLE "CleAcces" ADD CONSTRAINT "CleAcces_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

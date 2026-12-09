-- Abonnements : où roule l'installation d'un client
CREATE TABLE "InstallationClientAbo" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "adresseRailway" TEXT,
    "adresseRailway2" TEXT,
    "logiciel" TEXT,
    "baseDonnees" TEXT,
    "modifieLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InstallationClientAbo_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "InstallationClientAbo_clientId_key" ON "InstallationClientAbo"("clientId");

ALTER TABLE "InstallationClientAbo" ADD CONSTRAINT "InstallationClientAbo_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

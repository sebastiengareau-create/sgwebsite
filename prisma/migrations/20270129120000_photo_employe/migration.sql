-- CreateTable
CREATE TABLE "PhotoEmploye" (
    "id" TEXT NOT NULL,
    "employeId" TEXT NOT NULL,
    "donnees" BYTEA NOT NULL,
    "ajoutePar" TEXT,
    "ajouteLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PhotoEmploye_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PhotoEmploye_employeId_key" ON "PhotoEmploye"("employeId");

-- AddForeignKey
ALTER TABLE "PhotoEmploye" ADD CONSTRAINT "PhotoEmploye_employeId_fkey" FOREIGN KEY ("employeId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

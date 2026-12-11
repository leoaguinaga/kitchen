-- AlterTable
ALTER TABLE "empresas" ADD COLUMN     "documento_titular" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "empresas_documento_titular_key" ON "empresas"("documento_titular");


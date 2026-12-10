-- AlterTable
ALTER TABLE "auditoria" ADD COLUMN     "ip" TEXT,
ADD COLUMN     "user_agent" TEXT;

-- CreateIndex
CREATE INDEX "auditoria_empresa_id_accion_creado_en_idx" ON "auditoria"("empresa_id", "accion", "creado_en");

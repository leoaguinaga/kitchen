-- CreateTable
CREATE TABLE "expedientes" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "generado_por_id" TEXT NOT NULL,
    "rango_desde" TEXT NOT NULL,
    "rango_hasta" TEXT NOT NULL,
    "plantillas_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "total_registros" INTEGER NOT NULL,
    "storage_path" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expedientes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "expedientes_storage_path_key" ON "expedientes"("storage_path");

-- CreateIndex
CREATE INDEX "expedientes_empresa_id_idx" ON "expedientes"("empresa_id");

-- CreateIndex
CREATE INDEX "expedientes_empresa_id_creado_en_idx" ON "expedientes"("empresa_id", "creado_en");

-- AddForeignKey
ALTER TABLE "expedientes" ADD CONSTRAINT "expedientes_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expedientes" ADD CONSTRAINT "expedientes_generado_por_id_fkey" FOREIGN KEY ("generado_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

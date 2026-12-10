-- CreateTable
CREATE TABLE "recetas" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "codigo" TEXT,
    "descripcion" TEXT,
    "rendimiento_unidades" INTEGER NOT NULL DEFAULT 1,
    "unidad_rendimiento" TEXT NOT NULL DEFAULT 'unidad',
    "merma_pct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "precio_venta" DECIMAL(10,2),
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recetas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "receta_insumos" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "receta_id" TEXT NOT NULL,
    "insumo_id" TEXT NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "receta_insumos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ordenes_produccion" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "receta_id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "cantidad_producida" INTEGER NOT NULL,
    "costo_teorico_total" DECIMAL(12,2),
    "costo_real_total" DECIMAL(12,2),
    "tiene_precios_pendientes" BOOLEAN NOT NULL DEFAULT false,
    "notas" TEXT,
    "confirmada_en" TIMESTAMP(3) NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ordenes_produccion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consumos_produccion" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "orden_id" TEXT NOT NULL,
    "insumo_id" TEXT NOT NULL,
    "lote_id" TEXT NOT NULL,
    "codigo_lote" TEXT NOT NULL,
    "cantidad_consumida" INTEGER NOT NULL,
    "costo_unitario" DECIMAL(12,6),
    "costo_subtotal" DECIMAL(12,2),
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consumos_produccion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "recetas_empresa_id_idx" ON "recetas"("empresa_id");

-- CreateIndex
CREATE INDEX "recetas_empresa_id_activa_idx" ON "recetas"("empresa_id", "activa");

-- CreateIndex
CREATE UNIQUE INDEX "recetas_empresa_id_nombre_key" ON "recetas"("empresa_id", "nombre");

-- CreateIndex
CREATE INDEX "receta_insumos_empresa_id_idx" ON "receta_insumos"("empresa_id");

-- CreateIndex
CREATE INDEX "receta_insumos_empresa_id_receta_id_idx" ON "receta_insumos"("empresa_id", "receta_id");

-- CreateIndex
CREATE UNIQUE INDEX "receta_insumos_receta_id_insumo_id_key" ON "receta_insumos"("receta_id", "insumo_id");

-- CreateIndex
CREATE UNIQUE INDEX "ordenes_produccion_codigo_key" ON "ordenes_produccion"("codigo");

-- CreateIndex
CREATE INDEX "ordenes_produccion_empresa_id_idx" ON "ordenes_produccion"("empresa_id");

-- CreateIndex
CREATE INDEX "ordenes_produccion_empresa_id_confirmada_en_idx" ON "ordenes_produccion"("empresa_id", "confirmada_en");

-- CreateIndex
CREATE INDEX "ordenes_produccion_empresa_id_receta_id_idx" ON "ordenes_produccion"("empresa_id", "receta_id");

-- CreateIndex
CREATE INDEX "consumos_produccion_empresa_id_idx" ON "consumos_produccion"("empresa_id");

-- CreateIndex
CREATE INDEX "consumos_produccion_empresa_id_orden_id_idx" ON "consumos_produccion"("empresa_id", "orden_id");

-- AddForeignKey
ALTER TABLE "recetas" ADD CONSTRAINT "recetas_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "receta_insumos" ADD CONSTRAINT "receta_insumos_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "receta_insumos" ADD CONSTRAINT "receta_insumos_receta_id_fkey" FOREIGN KEY ("receta_id") REFERENCES "recetas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "receta_insumos" ADD CONSTRAINT "receta_insumos_insumo_id_fkey" FOREIGN KEY ("insumo_id") REFERENCES "insumos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordenes_produccion" ADD CONSTRAINT "ordenes_produccion_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordenes_produccion" ADD CONSTRAINT "ordenes_produccion_receta_id_fkey" FOREIGN KEY ("receta_id") REFERENCES "recetas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordenes_produccion" ADD CONSTRAINT "ordenes_produccion_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consumos_produccion" ADD CONSTRAINT "consumos_produccion_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consumos_produccion" ADD CONSTRAINT "consumos_produccion_orden_id_fkey" FOREIGN KEY ("orden_id") REFERENCES "ordenes_produccion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consumos_produccion" ADD CONSTRAINT "consumos_produccion_insumo_id_fkey" FOREIGN KEY ("insumo_id") REFERENCES "insumos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consumos_produccion" ADD CONSTRAINT "consumos_produccion_lote_id_fkey" FOREIGN KEY ("lote_id") REFERENCES "lotes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

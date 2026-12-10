-- CreateEnum
CREATE TYPE "UnidadInsumo" AS ENUM ('g', 'ml', 'u');

-- CreateEnum
CREATE TYPE "TipoMovimientoAlmacen" AS ENUM ('INGRESO', 'SALIDA', 'PRODUCCION', 'AJUSTE');

-- CreateEnum
CREATE TYPE "EstadoAjusteInventario" AS ENUM ('PENDIENTE', 'APROBADO', 'RECHAZADO');

-- CreateTable
CREATE TABLE "proveedores" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "ruc" TEXT,
    "telefono" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "proveedores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "insumos" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "categoria" TEXT,
    "unidad" "UnidadInsumo" NOT NULL DEFAULT 'g',
    "stock_minimo" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "insumos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lotes" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "insumo_id" TEXT NOT NULL,
    "proveedor_id" TEXT,
    "registro_recepcion_id" TEXT,
    "codigo_lote" TEXT NOT NULL,
    "comprobante" TEXT,
    "cantidad_inicial" INTEGER NOT NULL,
    "cantidad_disponible" INTEGER NOT NULL,
    "fecha_vencimiento" TIMESTAMP(3),
    "precio_total" DECIMAL(12,2),
    "precio_unitario" DECIMAL(12,6),
    "moneda" TEXT NOT NULL DEFAULT 'PEN',
    "precio_pendiente" BOOLEAN NOT NULL DEFAULT false,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lotes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movimientos_almacen" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "insumo_id" TEXT NOT NULL,
    "lote_id" TEXT,
    "usuario_id" TEXT NOT NULL,
    "tipo" "TipoMovimientoAlmacen" NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "saldo_despues" INTEGER NOT NULL,
    "costo_unitario" DECIMAL(12,6),
    "costo_total" DECIMAL(12,2),
    "motivo" TEXT,
    "referencia" TEXT,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movimientos_almacen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ajustes_inventario" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "insumo_id" TEXT NOT NULL,
    "solicitado_por_id" TEXT NOT NULL,
    "visto_bueno_por_id" TEXT,
    "stock_sistema" INTEGER NOT NULL,
    "stock_fisico" INTEGER NOT NULL,
    "diferencia" INTEGER NOT NULL,
    "porcentaje_diferencia" DECIMAL(8,2) NOT NULL,
    "requiere_visto_bueno" BOOLEAN NOT NULL,
    "estado" "EstadoAjusteInventario" NOT NULL DEFAULT 'PENDIENTE',
    "motivo" TEXT NOT NULL,
    "comentario_visto_bueno" TEXT,
    "visto_bueno_en" TIMESTAMP(3),
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ajustes_inventario_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "proveedores_empresa_id_idx" ON "proveedores"("empresa_id");

-- CreateIndex
CREATE UNIQUE INDEX "proveedores_empresa_id_nombre_key" ON "proveedores"("empresa_id", "nombre");

-- CreateIndex
CREATE INDEX "insumos_empresa_id_idx" ON "insumos"("empresa_id");

-- CreateIndex
CREATE INDEX "insumos_empresa_id_activo_idx" ON "insumos"("empresa_id", "activo");

-- CreateIndex
CREATE UNIQUE INDEX "insumos_empresa_id_nombre_key" ON "insumos"("empresa_id", "nombre");

-- CreateIndex
CREATE INDEX "lotes_empresa_id_idx" ON "lotes"("empresa_id");

-- CreateIndex
CREATE INDEX "lotes_empresa_id_insumo_id_cantidad_disponible_fecha_vencim_idx" ON "lotes"("empresa_id", "insumo_id", "cantidad_disponible", "fecha_vencimiento");

-- CreateIndex
CREATE INDEX "lotes_empresa_id_precio_pendiente_idx" ON "lotes"("empresa_id", "precio_pendiente");

-- CreateIndex
CREATE INDEX "movimientos_almacen_empresa_id_idx" ON "movimientos_almacen"("empresa_id");

-- CreateIndex
CREATE INDEX "movimientos_almacen_empresa_id_insumo_id_creado_en_idx" ON "movimientos_almacen"("empresa_id", "insumo_id", "creado_en");

-- CreateIndex
CREATE INDEX "movimientos_almacen_empresa_id_tipo_creado_en_idx" ON "movimientos_almacen"("empresa_id", "tipo", "creado_en");

-- CreateIndex
CREATE INDEX "ajustes_inventario_empresa_id_idx" ON "ajustes_inventario"("empresa_id");

-- CreateIndex
CREATE INDEX "ajustes_inventario_empresa_id_estado_idx" ON "ajustes_inventario"("empresa_id", "estado");

-- AddForeignKey
ALTER TABLE "proveedores" ADD CONSTRAINT "proveedores_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "insumos" ADD CONSTRAINT "insumos_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lotes" ADD CONSTRAINT "lotes_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lotes" ADD CONSTRAINT "lotes_insumo_id_fkey" FOREIGN KEY ("insumo_id") REFERENCES "insumos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lotes" ADD CONSTRAINT "lotes_proveedor_id_fkey" FOREIGN KEY ("proveedor_id") REFERENCES "proveedores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_almacen" ADD CONSTRAINT "movimientos_almacen_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_almacen" ADD CONSTRAINT "movimientos_almacen_insumo_id_fkey" FOREIGN KEY ("insumo_id") REFERENCES "insumos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_almacen" ADD CONSTRAINT "movimientos_almacen_lote_id_fkey" FOREIGN KEY ("lote_id") REFERENCES "lotes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_almacen" ADD CONSTRAINT "movimientos_almacen_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ajustes_inventario" ADD CONSTRAINT "ajustes_inventario_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ajustes_inventario" ADD CONSTRAINT "ajustes_inventario_insumo_id_fkey" FOREIGN KEY ("insumo_id") REFERENCES "insumos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ajustes_inventario" ADD CONSTRAINT "ajustes_inventario_solicitado_por_id_fkey" FOREIGN KEY ("solicitado_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ajustes_inventario" ADD CONSTRAINT "ajustes_inventario_visto_bueno_por_id_fkey" FOREIGN KEY ("visto_bueno_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateEnum
CREATE TYPE "TipoEquipo" AS ENUM ('CAMARA_FRIO', 'REFRIGERADORA', 'CONGELADORA', 'HORNO', 'VITRINA_FRIA', 'OTRO');

-- CreateTable
CREATE TABLE "areas" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "areas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "equipos" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "area_id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "codigo" TEXT,
    "tipo" "TipoEquipo" NOT NULL DEFAULT 'REFRIGERADORA',
    "t_min" DECIMAL(6,2) NOT NULL,
    "t_max" DECIMAL(6,2) NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "equipos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "areas_empresa_id_idx" ON "areas"("empresa_id");

-- CreateIndex
CREATE INDEX "areas_empresa_id_activo_idx" ON "areas"("empresa_id", "activo");

-- CreateIndex
CREATE UNIQUE INDEX "areas_empresa_id_nombre_key" ON "areas"("empresa_id", "nombre");

-- CreateIndex
CREATE INDEX "equipos_empresa_id_idx" ON "equipos"("empresa_id");

-- CreateIndex
CREATE INDEX "equipos_empresa_id_area_id_idx" ON "equipos"("empresa_id", "area_id");

-- CreateIndex
CREATE INDEX "equipos_empresa_id_activo_idx" ON "equipos"("empresa_id", "activo");

-- CreateIndex
CREATE UNIQUE INDEX "equipos_empresa_id_nombre_key" ON "equipos"("empresa_id", "nombre");

-- AddForeignKey
ALTER TABLE "areas" ADD CONSTRAINT "areas_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipos" ADD CONSTRAINT "equipos_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipos" ADD CONSTRAINT "equipos_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

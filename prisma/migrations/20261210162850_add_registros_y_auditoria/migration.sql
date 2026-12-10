-- CreateEnum
CREATE TYPE "CategoriaPlantilla" AS ENUM ('TEMPERATURAS', 'RECEPCION', 'LIMPIEZA', 'HIGIENE_PERSONAL', 'COCCION_PCC', 'OTRO');

-- CreateEnum
CREATE TYPE "FrecuenciaPlantilla" AS ENUM ('DIARIA', 'POR_TURNO', 'SEMANAL', 'A_DEMANDA');

-- CreateEnum
CREATE TYPE "EstadoTarea" AS ENUM ('PENDIENTE', 'VENCIDA', 'HECHA');

-- CreateEnum
CREATE TYPE "EstadoRegistro" AS ENUM ('FIRMADO', 'REEMPLAZADO');

-- CreateEnum
CREATE TYPE "TipoEvidencia" AS ENUM ('REGISTRO', 'ACCION_CORRECTIVA');

-- CreateEnum
CREATE TYPE "EstadoVistoBueno" AS ENUM ('PENDIENTE', 'APROBADO', 'OBSERVADO');

-- CreateEnum
CREATE TYPE "TipoFirma" AS ENUM ('OPERARIO', 'CORRECCION', 'VISTO_BUENO');

-- CreateTable
CREATE TABLE "plantillas" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "norma" TEXT,
    "bloqueada_por_norma" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "categoria" "CategoriaPlantilla" NOT NULL,
    "icono" TEXT NOT NULL DEFAULT 'clipboard-check',
    "frecuencia" "FrecuenciaPlantilla" NOT NULL,
    "horarios" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "foto_obligatoria" BOOLEAN NOT NULL DEFAULT false,
    "campos" JSONB NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "plantillas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tareas" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "plantilla_id" TEXT NOT NULL,
    "area_id" TEXT,
    "equipo_id" TEXT,
    "fecha" TEXT NOT NULL,
    "hora_programada" TEXT NOT NULL,
    "clave_programacion" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "subtitulo" TEXT NOT NULL,
    "vence_en" TIMESTAMP(3) NOT NULL,
    "estado" "EstadoTarea" NOT NULL DEFAULT 'PENDIENTE',
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tareas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "registros" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "codigo_verificacion" TEXT NOT NULL,
    "plantilla_id" TEXT NOT NULL,
    "plantilla_version" INTEGER NOT NULL,
    "tarea_id" TEXT,
    "area_id" TEXT,
    "equipo_id" TEXT,
    "titulo" TEXT NOT NULL,
    "valores" JSONB NOT NULL,
    "fuera_de_rango" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "reemplaza_a_id" TEXT,
    "motivo_correccion" TEXT,
    "estado" "EstadoRegistro" NOT NULL DEFAULT 'FIRMADO',
    "firmado_en" TIMESTAMP(3) NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registros_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidencias" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "registro_id" TEXT,
    "accion_correctiva_id" TEXT,
    "subida_por_id" TEXT NOT NULL,
    "tipo" "TipoEvidencia" NOT NULL DEFAULT 'REGISTRO',
    "storage_path" TEXT NOT NULL,
    "content_type" TEXT NOT NULL,
    "tamano_bytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "tomada_en" TIMESTAMP(3) NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evidencias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "acciones_correctivas" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "registro_id" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "medida_inmediata" TEXT,
    "estado_visto_bueno" "EstadoVistoBueno" NOT NULL DEFAULT 'PENDIENTE',
    "visto_bueno_por_id" TEXT,
    "visto_bueno_en" TIMESTAMP(3),
    "visto_bueno_comentario" TEXT,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "acciones_correctivas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "firmas" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "registro_id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "tipo" "TipoFirma" NOT NULL DEFAULT 'OPERARIO',
    "firmado_en" TIMESTAMP(3) NOT NULL,
    "hash" TEXT NOT NULL,
    "dispositivo" TEXT,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "firmas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auditoria" (
    "id" TEXT NOT NULL,
    "empresa_id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "accion" TEXT NOT NULL,
    "entidad" TEXT NOT NULL,
    "entidad_id" TEXT NOT NULL,
    "detalle" JSONB,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "plantillas_empresa_id_idx" ON "plantillas"("empresa_id");

-- CreateIndex
CREATE INDEX "plantillas_empresa_id_activa_idx" ON "plantillas"("empresa_id", "activa");

-- CreateIndex
CREATE UNIQUE INDEX "plantillas_empresa_id_codigo_version_key" ON "plantillas"("empresa_id", "codigo", "version");

-- CreateIndex
CREATE INDEX "tareas_empresa_id_idx" ON "tareas"("empresa_id");

-- CreateIndex
CREATE INDEX "tareas_empresa_id_fecha_estado_idx" ON "tareas"("empresa_id", "fecha", "estado");

-- CreateIndex
CREATE INDEX "tareas_empresa_id_vence_en_idx" ON "tareas"("empresa_id", "vence_en");

-- CreateIndex
CREATE UNIQUE INDEX "tareas_empresa_id_plantilla_id_clave_programacion_key" ON "tareas"("empresa_id", "plantilla_id", "clave_programacion");

-- CreateIndex
CREATE UNIQUE INDEX "registros_codigo_verificacion_key" ON "registros"("codigo_verificacion");

-- CreateIndex
CREATE UNIQUE INDEX "registros_reemplaza_a_id_key" ON "registros"("reemplaza_a_id");

-- CreateIndex
CREATE INDEX "registros_empresa_id_idx" ON "registros"("empresa_id");

-- CreateIndex
CREATE INDEX "registros_empresa_id_firmado_en_idx" ON "registros"("empresa_id", "firmado_en");

-- CreateIndex
CREATE INDEX "registros_empresa_id_plantilla_id_firmado_en_idx" ON "registros"("empresa_id", "plantilla_id", "firmado_en");

-- CreateIndex
CREATE INDEX "registros_empresa_id_fuera_de_rango_estado_idx" ON "registros"("empresa_id", "fuera_de_rango", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "evidencias_storage_path_key" ON "evidencias"("storage_path");

-- CreateIndex
CREATE INDEX "evidencias_empresa_id_idx" ON "evidencias"("empresa_id");

-- CreateIndex
CREATE INDEX "evidencias_empresa_id_registro_id_idx" ON "evidencias"("empresa_id", "registro_id");

-- CreateIndex
CREATE INDEX "evidencias_empresa_id_tomada_en_idx" ON "evidencias"("empresa_id", "tomada_en");

-- CreateIndex
CREATE UNIQUE INDEX "acciones_correctivas_registro_id_key" ON "acciones_correctivas"("registro_id");

-- CreateIndex
CREATE INDEX "acciones_correctivas_empresa_id_idx" ON "acciones_correctivas"("empresa_id");

-- CreateIndex
CREATE INDEX "acciones_correctivas_empresa_id_estado_visto_bueno_idx" ON "acciones_correctivas"("empresa_id", "estado_visto_bueno");

-- CreateIndex
CREATE INDEX "firmas_empresa_id_idx" ON "firmas"("empresa_id");

-- CreateIndex
CREATE INDEX "firmas_empresa_id_registro_id_idx" ON "firmas"("empresa_id", "registro_id");

-- CreateIndex
CREATE INDEX "firmas_empresa_id_usuario_id_firmado_en_idx" ON "firmas"("empresa_id", "usuario_id", "firmado_en");

-- CreateIndex
CREATE INDEX "auditoria_empresa_id_idx" ON "auditoria"("empresa_id");

-- CreateIndex
CREATE INDEX "auditoria_empresa_id_entidad_entidad_id_idx" ON "auditoria"("empresa_id", "entidad", "entidad_id");

-- CreateIndex
CREATE INDEX "auditoria_empresa_id_creado_en_idx" ON "auditoria"("empresa_id", "creado_en");

-- AddForeignKey
ALTER TABLE "plantillas" ADD CONSTRAINT "plantillas_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_plantilla_id_fkey" FOREIGN KEY ("plantilla_id") REFERENCES "plantillas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_equipo_id_fkey" FOREIGN KEY ("equipo_id") REFERENCES "equipos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registros" ADD CONSTRAINT "registros_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registros" ADD CONSTRAINT "registros_plantilla_id_fkey" FOREIGN KEY ("plantilla_id") REFERENCES "plantillas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registros" ADD CONSTRAINT "registros_tarea_id_fkey" FOREIGN KEY ("tarea_id") REFERENCES "tareas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registros" ADD CONSTRAINT "registros_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registros" ADD CONSTRAINT "registros_equipo_id_fkey" FOREIGN KEY ("equipo_id") REFERENCES "equipos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registros" ADD CONSTRAINT "registros_reemplaza_a_id_fkey" FOREIGN KEY ("reemplaza_a_id") REFERENCES "registros"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidencias" ADD CONSTRAINT "evidencias_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidencias" ADD CONSTRAINT "evidencias_registro_id_fkey" FOREIGN KEY ("registro_id") REFERENCES "registros"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidencias" ADD CONSTRAINT "evidencias_accion_correctiva_id_fkey" FOREIGN KEY ("accion_correctiva_id") REFERENCES "acciones_correctivas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidencias" ADD CONSTRAINT "evidencias_subida_por_id_fkey" FOREIGN KEY ("subida_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "acciones_correctivas" ADD CONSTRAINT "acciones_correctivas_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "acciones_correctivas" ADD CONSTRAINT "acciones_correctivas_registro_id_fkey" FOREIGN KEY ("registro_id") REFERENCES "registros"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "acciones_correctivas" ADD CONSTRAINT "acciones_correctivas_visto_bueno_por_id_fkey" FOREIGN KEY ("visto_bueno_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "firmas" ADD CONSTRAINT "firmas_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "firmas" ADD CONSTRAINT "firmas_registro_id_fkey" FOREIGN KEY ("registro_id") REFERENCES "registros"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "firmas" ADD CONSTRAINT "firmas_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Trigger append-only para auditoria (ARQUITECTURA.md §4): rechaza UPDATE y DELETE.
CREATE OR REPLACE FUNCTION impedir_modificacion_append_only()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'La tabla % es de solo inserción: operación % no permitida', TG_TABLE_NAME, TG_OP
    USING ERRCODE = '55000';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_auditoria_append_only
BEFORE UPDATE OR DELETE ON "auditoria"
FOR EACH ROW
EXECUTE FUNCTION impedir_modificacion_append_only();

CREATE TRIGGER trg_firmas_append_only
BEFORE UPDATE OR DELETE ON "firmas"
FOR EACH ROW
EXECUTE FUNCTION impedir_modificacion_append_only();

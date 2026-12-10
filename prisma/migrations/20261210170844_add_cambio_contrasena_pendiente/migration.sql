-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "cambio_contrasena_pendiente" BOOLEAN NOT NULL DEFAULT true;

-- Backfill existing users based on their current primer_ingreso_pendiente flag
UPDATE "usuarios"
SET "cambio_contrasena_pendiente" = "primer_ingreso_pendiente";

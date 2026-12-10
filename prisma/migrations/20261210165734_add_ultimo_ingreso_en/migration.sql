-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "ultimo_ingreso_en" TIMESTAMP(3);

-- Backfill from existing sessions if present
UPDATE "usuarios" u
SET "ultimo_ingreso_en" = s."ultimo"
FROM (
  SELECT "user_id", MAX("created_at") AS "ultimo"
  FROM "sesiones"
  GROUP BY "user_id"
) s
WHERE u."id" = s."user_id" AND u."ultimo_ingreso_en" IS NULL;

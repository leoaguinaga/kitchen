import "server-only";
import { z } from "zod";

const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

export const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z
    .string()
    .url("DATABASE_URL debe ser una URL válida de Postgres"),
  DIRECT_URL: z.preprocess(
    emptyToUndefined,
    z.string().url("DIRECT_URL debe ser una URL válida de Postgres").optional(),
  ),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET debe tener al menos 32 caracteres"),
  BETTER_AUTH_URL: z.preprocess(
    emptyToUndefined,
    z.string().url("BETTER_AUTH_URL debe ser una URL válida").default("http://localhost:3000"),
  ),
  R2_ACCOUNT_ID: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  R2_ACCESS_KEY_ID: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  R2_SECRET_ACCESS_KEY: z.preprocess(
    emptyToUndefined,
    z.string().min(1).optional(),
  ),
  R2_BUCKET: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
});

export const r2EnvSchema = z.object({
  R2_ACCOUNT_ID: z.string().min(1, "Falta R2_ACCOUNT_ID"),
  R2_ACCESS_KEY_ID: z.string().min(1, "Falta R2_ACCESS_KEY_ID"),
  R2_SECRET_ACCESS_KEY: z.string().min(1, "Falta R2_SECRET_ACCESS_KEY"),
  R2_BUCKET: z.string().min(1, "Falta R2_BUCKET"),
});

export type Env = z.infer<typeof envSchema>;
export type R2Env = z.infer<typeof r2EnvSchema>;

export function parseEnv(
  source: Record<string, string | undefined> = process.env,
): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const detalle = result.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("\n  - ");
    throw new Error(`Variables de entorno inválidas:\n  - ${detalle}`);
  }
  return result.data;
}

export function parseR2Env(
  source: Record<string, string | undefined> = process.env,
): R2Env {
  const result = r2EnvSchema.safeParse(source);
  if (!result.success) {
    const detalle = result.error.issues
      .map((issue) => `${issue.path.join(".") || "r2"}: ${issue.message}`)
      .join("\n  - ");
    throw new Error(`Variables de entorno de R2 incompletas:\n  - ${detalle}`);
  }
  return result.data;
}

let cachedEnv: Env | undefined;

export function getEnv(): Env {
  cachedEnv ??= parseEnv(process.env);
  return cachedEnv;
}

export function requireR2Env(): R2Env {
  return parseR2Env(process.env);
}

export const env: Env = new Proxy({} as Env, {
  get(_target, prop) {
    return Reflect.get(getEnv(), prop);
  },
});

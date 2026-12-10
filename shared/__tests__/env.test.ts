import { describe, expect, it } from "vitest";
import { parseEnv, parseR2Env } from "@/shared/env";

describe("shared/env", () => {
  const baseValida = {
    DATABASE_URL: "postgresql://kitchen:pass@localhost:5432/kitchen_dev",
    DIRECT_URL: "postgresql://kitchen:pass@localhost:5432/kitchen_dev",
    BETTER_AUTH_SECRET: "a".repeat(32),
    BETTER_AUTH_URL: "http://localhost:3000",
  };

  it("acepta configuración base válida sin R2 en desarrollo", () => {
    const parsed = parseEnv(baseValida);
    expect(parsed.DATABASE_URL).toBe(baseValida.DATABASE_URL);
    expect(parsed.NODE_ENV).toBe("development");
    expect(parsed.R2_BUCKET).toBeUndefined();
  });

  it("rechaza BETTER_AUTH_SECRET demasiado corto o faltante", () => {
    expect(() =>
      parseEnv({ ...baseValida, BETTER_AUTH_SECRET: "corto" }),
    ).toThrow(/BETTER_AUTH_SECRET/);
  });

  it("trata cadenas vacías opcionales como undefined", () => {
    const parsed = parseEnv({
      ...baseValida,
      DIRECT_URL: "",
      R2_BUCKET: "   ",
    });
    expect(parsed.DIRECT_URL).toBeUndefined();
    expect(parsed.R2_BUCKET).toBeUndefined();
  });

  it("exige las 4 variables de R2 en parseR2Env", () => {
    expect(() => parseR2Env({ R2_BUCKET: "kitchen" })).toThrow(/R2_ACCOUNT_ID/);

    const r2 = parseR2Env({
      R2_ACCOUNT_ID: "acc",
      R2_ACCESS_KEY_ID: "key",
      R2_SECRET_ACCESS_KEY: "secret",
      R2_BUCKET: "kitchen",
    });
    expect(r2.R2_BUCKET).toBe("kitchen");
  });
});

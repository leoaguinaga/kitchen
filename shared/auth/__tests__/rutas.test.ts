import { describe, expect, it } from "vitest";
import { esRutaPublica } from "@/shared/auth/rutas";

describe("shared/auth/rutas", () => {
  it("reconoce rutas públicas y sus subrutas", () => {
    expect(esRutaPublica("/ingresar", "production")).toBe(true);
    expect(esRutaPublica("/verificar", "production")).toBe(true);
    expect(esRutaPublica("/verificar/REG-2026-001", "production")).toBe(true);
  });

  it("permite /dev solo en development", () => {
    expect(esRutaPublica("/dev/tokens", "development")).toBe(true);
    expect(esRutaPublica("/dev/componentes", "development")).toBe(true);
    expect(esRutaPublica("/dev/tokens", "production")).toBe(false);
  });

  it("protege rutas privadas y prefijos engañosos", () => {
    expect(esRutaPublica("/", "production")).toBe(false);
    expect(esRutaPublica("/hoy", "production")).toBe(false);
    expect(esRutaPublica("/registros", "production")).toBe(false);
    expect(esRutaPublica("/ingresar-admin", "production")).toBe(false);
    expect(esRutaPublica("/verificar-interno", "production")).toBe(false);
  });
});

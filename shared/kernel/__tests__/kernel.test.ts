import { describe, expect, it } from "vitest";
import {
  asegurarRol,
  crearRelojFijo,
  err,
  ErrorDominio,
  esErrorDominio,
  esRolValido,
  isErr,
  isOk,
  mapResult,
  ok,
  tieneRol,
  type Ctx,
} from "@/shared/kernel";

describe("shared/kernel", () => {
  const ctxOperario: Ctx = {
    empresaId: "emp_1",
    usuarioId: "usr_1",
    rol: "OPERARIO",
  };

  const ctxDueno: Ctx = {
    empresaId: "emp_1",
    usuarioId: "usr_2",
    rol: "DUENO",
  };

  it("valida roles conocidos", () => {
    expect(esRolValido("DUENO")).toBe(true);
    expect(esRolValido("SUPERVISOR")).toBe(true);
    expect(esRolValido("OPERARIO")).toBe(true);
    expect(esRolValido("ADMIN")).toBe(false);
    expect(esRolValido(null)).toBe(false);
  });

  it("autoriza según rol y lanza ErrorDominio NO_AUTORIZADO si no coincide", () => {
    expect(tieneRol(ctxDueno, ["DUENO", "SUPERVISOR"])).toBe(true);
    expect(tieneRol(ctxOperario, ["DUENO", "SUPERVISOR"])).toBe(false);

    expect(() => asegurarRol(ctxDueno, ["DUENO"])).not.toThrow();
    expect(() => asegurarRol(ctxOperario, ["DUENO", "SUPERVISOR"])).toThrowError(
      ErrorDominio,
    );

    try {
      asegurarRol(ctxOperario, ["DUENO"]);
    } catch (error) {
      expect(esErrorDominio(error)).toBe(true);
      if (esErrorDominio(error)) {
        expect(error.codigo).toBe("NO_AUTORIZADO");
      }
    }
  });

  it("maneja Result ok/err y mapResult sin mutar errores", () => {
    const exitoso = ok(10);
    expect(isOk(exitoso)).toBe(true);
    expect(isErr(exitoso)).toBe(false);
    expect(mapResult(exitoso, (n) => n * 2)).toEqual({ ok: true, valor: 20 });

    const error = ErrorDominio.reglaNegocio("Fuera de rango");
    const fallido = err(error);
    expect(isErr(fallido)).toBe(true);
    expect(mapResult(fallido, () => 999)).toEqual({ ok: false, error });
  });

  it("crearRelojFijo devuelve copias independientes del instante fijado", () => {
    const reloj = crearRelojFijo("2026-12-10T13:00:00.000Z");
    const t1 = reloj.ahora();
    t1.setUTCFullYear(2000);
    const t2 = reloj.ahora();
    expect(t2.toISOString()).toBe("2026-12-10T13:00:00.000Z");
  });
});

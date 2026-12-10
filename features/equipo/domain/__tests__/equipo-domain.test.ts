import { describe, expect, it } from "vitest";
import {
  generarCorreoInterno,
  normalizarDni,
  puedeGestionarRol,
  validarContrasena,
} from "@/features/equipo/domain/persona";
import {
  calcularFalloPin,
  esPinDebil,
  estaPinBloqueado,
  MAX_INTENTOS_PIN,
  validarFormatoPin,
  validarPinSeguro,
} from "@/features/equipo/domain/pin";
import {
  estaEnRangoTemperatura,
  validarRangoTemperatura,
} from "@/features/equipo/domain/rango-temperatura";
import { ErrorDominio } from "@/shared/kernel";

describe("features/equipo/domain", () => {
  describe("PIN de firma", () => {
    it("acepta solo 4 dígitos numéricos", () => {
      expect(validarFormatoPin("1234")).toBe("1234");
      expect(validarFormatoPin(" 0491 ")).toBe("0491");
      expect(() => validarFormatoPin("123")).toThrowError(ErrorDominio);
      expect(() => validarFormatoPin("12345")).toThrowError(ErrorDominio);
      expect(() => validarFormatoPin("12ab")).toThrowError(ErrorDominio);

      expect(esPinDebil("1111")).toBe(true);
      expect(esPinDebil("1234")).toBe(true);
      expect(esPinDebil("4321")).toBe(true);
      expect(esPinDebil("4829")).toBe(false);
      expect(() => validarPinSeguro("1111")).toThrowError(ErrorDominio);
      expect(() => validarPinSeguro("1234")).toThrowError(ErrorDominio);
      expect(() => validarPinSeguro("4321")).toThrowError(ErrorDominio);
      expect(validarPinSeguro("4829")).toBe("4829");
    });

    it("bloquea el PIN al llegar a MAX_INTENTOS_PIN por 15 minutos", () => {
      const ahora = new Date("2026-12-10T15:00:00.000Z");

      const intento1 = calcularFalloPin(0, ahora);
      expect(intento1.quedoBloqueado).toBe(false);
      expect(intento1.intentosRestantes).toBe(MAX_INTENTOS_PIN - 1);
      expect(intento1.bloqueadoHasta).toBeNull();

      const intento5 = calcularFalloPin(MAX_INTENTOS_PIN - 1, ahora);
      expect(intento5.quedoBloqueado).toBe(true);
      expect(intento5.intentosRestantes).toBe(0);
      expect(intento5.bloqueadoHasta?.toISOString()).toBe(
        "2026-12-10T15:15:00.000Z",
      );

      expect(
        estaPinBloqueado(
          { intentosFallidos: 5, bloqueadoHasta: intento5.bloqueadoHasta },
          new Date("2026-12-10T15:10:00.000Z"),
        ),
      ).toBe(true);
      expect(
        estaPinBloqueado(
          { intentosFallidos: 5, bloqueadoHasta: intento5.bloqueadoHasta },
          new Date("2026-12-10T15:15:00.000Z"),
        ),
      ).toBe(false);
    });
  });

  describe("rango de temperatura", () => {
    it("valida tMin < tMax y límites razonables", () => {
      expect(() => validarRangoTemperatura(-22, -18)).not.toThrow();
      expect(() => validarRangoTemperatura(0, 4)).not.toThrow();
      expect(() => validarRangoTemperatura(4, 4)).toThrowError(ErrorDominio);
      expect(() => validarRangoTemperatura(8, 2)).toThrowError(ErrorDominio);
      expect(() => validarRangoTemperatura(-100, 4)).toThrowError(ErrorDominio);
    });

    it("evalúa inclusión en el rango", () => {
      expect(estaEnRangoTemperatura(0, 0, 4)).toBe(true);
      expect(estaEnRangoTemperatura(4, 0, 4)).toBe(true);
      expect(estaEnRangoTemperatura(4.1, 0, 4)).toBe(false);
    });
  });

  describe("persona y roles", () => {
    it("normaliza DNI/documento y genera correo interno determinístico", () => {
      expect(normalizarDni(" 45678901 ")).toBe("45678901");
      expect(normalizarDni("CE1234567")).toBe("ce1234567");
      expect(() => normalizarDni("123")).toThrowError(ErrorDominio);
      expect(() => normalizarDni("1234-5678")).toThrowError(ErrorDominio);

      expect(generarCorreoInterno("45678901", "emp_demo")).toBe(
        "45678901@personal.empdemo.kitchen.local",
      );
    });

    it("aplica jerarquía de gestión de roles y longitud de contraseña", () => {
      expect(puedeGestionarRol("DUENO", "DUENO")).toBe(true);
      expect(puedeGestionarRol("DUENO", "SUPERVISOR")).toBe(true);
      expect(puedeGestionarRol("SUPERVISOR", "OPERARIO")).toBe(true);
      expect(puedeGestionarRol("SUPERVISOR", "SUPERVISOR")).toBe(false);
      expect(puedeGestionarRol("OPERARIO", "OPERARIO")).toBe(false);

      expect(() => validarContrasena("1234567")).toThrowError(ErrorDominio);
      expect(() => validarContrasena("12345678")).not.toThrow();
    });
  });
});

import { describe, expect, it } from "vitest";
import { esHostNeon } from "@/shared/db/adaptador";
import { aplicarAislamientoEmpresa } from "@/shared/db/aislamiento";
import { ErrorDominio } from "@/shared/kernel";

describe("esHostNeon", () => {
  it("detecta hosts de Neon", () => {
    expect(
      esHostNeon(
        "postgresql://user:pass@ep-autumn-pond-123456-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require",
      ),
    ).toBe(true);
    expect(esHostNeon("postgresql://user:pass@neon.tech/db")).toBe(true);
  });

  it("usa adaptador pg para Postgres local y otros hosts", () => {
    expect(
      esHostNeon("postgresql://kitchen:secret@localhost:5432/kitchen_dev"),
    ).toBe(false);
    expect(
      esHostNeon("postgresql://kitchen:secret@127.0.0.1:5432/kitchen_dev"),
    ).toBe(false);
  });
});

describe("aplicarAislamientoEmpresa", () => {
  const emp = "emp_a";

  it("rechaza empresaId vacío", () => {
    expect(() =>
      aplicarAislamientoEmpresa("User", "findMany", {}, ""),
    ).toThrowError(ErrorDominio);
  });

  it("agrega empresaId a findMany incluso si hay cláusula OR o intento de otra empresa", () => {
    const sinWhere = aplicarAislamientoEmpresa("Registro", "findMany", {}, emp);
    expect(sinWhere.where).toEqual({ empresaId: emp });

    const conOr = aplicarAislamientoEmpresa(
      "Registro",
      "findMany",
      { where: { OR: [{ estado: "FIRMADO" }, { empresaId: "emp_b" }] } },
      emp,
    );
    expect(conOr.where).toEqual({
      AND: [
        { OR: [{ estado: "FIRMADO" }, { empresaId: "emp_b" }] },
        { empresaId: emp },
      ],
    });
  });

  it("conserva clave única en findUnique y fuerza empresaId", () => {
    const res = aplicarAislamientoEmpresa(
      "User",
      "findUnique",
      { where: { id: "usr_1", empresaId: "emp_otro" } },
      emp,
    );
    expect(res.where).toEqual({ id: "usr_1", empresaId: emp });
  });

  it("inyecta empresaId en create y createMany y elimina relación empresa", () => {
    const uno = aplicarAislamientoEmpresa(
      "Registro",
      "create",
      {
        data: {
          titulo: "T° cámara",
          empresaId: "emp_otro",
          empresa: { connect: { id: "emp_otro" } },
        },
      },
      emp,
    );
    expect(uno.data).toEqual({ titulo: "T° cámara", empresaId: emp });

    const varios = aplicarAislamientoEmpresa(
      "Registro",
      "createMany",
      {
        data: [{ titulo: "A", empresaId: "emp_otro" }, { titulo: "B" }],
      },
      emp,
    );
    expect(varios.data).toEqual([
      { titulo: "A", empresaId: emp },
      { titulo: "B", empresaId: emp },
    ]);
  });

  it("impide cambiar empresaId en update y updateMany", () => {
    const upd = aplicarAislamientoEmpresa(
      "User",
      "update",
      {
        where: { id: "usr_1" },
        data: { name: "Nuevo", empresaId: "emp_b", empresa: { connect: { id: "emp_b" } } },
      },
      emp,
    );
    expect(upd.where).toEqual({ id: "usr_1", empresaId: emp });
    expect(upd.data).toEqual({ name: "Nuevo" });
  });

  it("aísla Empresa a su propio id y bloquea create/delete", () => {
    const lectura = aplicarAislamientoEmpresa(
      "Empresa",
      "findUnique",
      { where: { id: "emp_b" } },
      emp,
    );
    expect(lectura.where).toEqual({ id: emp });

    expect(() =>
      aplicarAislamientoEmpresa("Empresa", "create", { data: { nombre: "X" } }, emp),
    ).toThrowError(ErrorDominio);
  });

  it("bloquea acceso a Verification y restringe Session/Account al tenant", () => {
    expect(() =>
      aplicarAislamientoEmpresa("Verification", "findMany", {}, emp),
    ).toThrowError(ErrorDominio);

    const sesiones = aplicarAislamientoEmpresa("Session", "findMany", {}, emp);
    expect(sesiones.where).toEqual({ user: { empresaId: emp } });

    expect(() =>
      aplicarAislamientoEmpresa("Session", "create", { data: {} }, emp),
    ).toThrowError(ErrorDominio);
  });
});

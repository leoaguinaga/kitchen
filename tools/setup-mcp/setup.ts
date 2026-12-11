/**
 * Alta de empresas para el piloto. Un solo recorrido sirve para simular (escribir: false) y para aplicar
 * (escribir: true), así la vista previa y lo aplicado no pueden diferir.
 *
 * Reutiliza los casos de uso de cada feature (hash de contraseñas, rangos, kardex, auditoría). Lo único escrito
 * aquí es la empresa, el usuario técnico «Implementación Kitchen» y la siembra de plantillas base.
 * Nunca borra nada. Lo que ya existe se reconoce por RUC (o, sin RUC, por el documento del dueño), DNI o nombre (sin tildes ni mayúsculas).
 */
import { randomBytes } from "node:crypto";
import { obtenerInsumosConCostos, consumirInsumosParaProduccion } from "@/features/almacen/api/servicios";
import { actualizarInsumo, crearInsumo, registrarIngreso } from "@/features/almacen/application/casos-de-uso";
import { crearAlmacenRepoPrisma } from "@/features/almacen/infrastructure/almacen-repo-prisma";
import { actualizarEquipo, crearArea, crearEquipo, crearPersona } from "@/features/equipo/application/casos-de-uso";
import { crearEquipoRepoPrisma } from "@/features/equipo/infrastructure/equipo-repo-prisma";
import { passwordHasherBetterAuth } from "@/features/equipo/infrastructure/password-hasher";
import { guardarReceta } from "@/features/recetas/application/casos-de-uso";
import { crearRecetasRepoPrisma } from "@/features/recetas/infrastructure/recetas-repo-prisma";
import { sembrarPlantillasBase } from "@/features/registros/infrastructure/plantillas-base";
import { getPrisma } from "@/shared/db";
import type { Ctx } from "@/shared/kernel";
import { etiquetaIdentidad, identificarEmpresa, normalizar, type FichaEmpresa } from "./ficha";

export type TipoAccion = "crear" | "actualizar" | "igual" | "error";
export type Accion = { tipo: TipoAccion; entidad: string; nombre: string; detalle?: string };
export type Credencial = { nombre: string; dni: string; rol: string; contrasenaTemporal: string };
export type Resultado = { empresaId: string | null; acciones: Accion[]; credenciales: Credencial[] };

class Detener extends Error {}

const idSetup = (empresaId: string) => `usr_setup_${empresaId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 40)}`;

/** Contraseña temporal legible (sin 0/O, 1/l/I): «Kx7m-9pQa-2Lrd». La persona la cambia en su primer ingreso. */
function contrasenaTemporal(): string {
  const abc = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = randomBytes(12);
  const s = Array.from(b, (x) => abc[x % abc.length]).join("");
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}

const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e));

export async function ejecutarFicha(ficha: FichaEmpresa, opciones: { escribir: boolean }): Promise<Resultado> {
  const { escribir } = opciones;
  const prisma = getPrisma();
  const acciones: Accion[] = [];
  const credenciales: Credencial[] = [];
  const anotar = (tipo: TipoAccion, entidad: string, nombre: string, detalle?: string) => acciones.push({ tipo, entidad, nombre, detalle });

  /** Ejecuta una escritura solo al aplicar; si falla, anota el error y detiene (volver a correr retoma donde quedó). */
  async function escribirSi<T>(entidad: string, nombre: string, fn: () => Promise<T>): Promise<T | null> {
    if (!escribir) return null;
    try {
      return await fn();
    } catch (e) {
      anotar("error", entidad, nombre, mensaje(e));
      throw new Detener();
    }
  }

  // ── Revisiones dentro de la ficha ──────────────────────────────────────────
  const repetidos = (lista: string[], entidad: string) => {
    const vistos = new Set<string>();
    for (const n of lista) {
      const k = normalizar(n);
      if (vistos.has(k)) anotar("error", entidad, n, "Está repetido en la ficha.");
      vistos.add(k);
    }
  };
  repetidos(ficha.personal.map((p) => p.dni), "Persona (DNI)");
  repetidos(ficha.areas.map((a) => a.nombre), "Área");
  repetidos(ficha.areas.flatMap((a) => a.equipos.map((e) => e.nombre)), "Equipo");
  repetidos(ficha.insumos.map((i) => i.nombre), "Insumo");
  repetidos(ficha.recetas.map((r) => r.nombre), "Receta");

  try {
    // ── Empresa ───────────────────────────────────────────────────────────────
    const identidad = identificarEmpresa(ficha);
    const etiquetaNueva = etiquetaIdentidad("ruc" in identidad ? { ruc: identidad.ruc } : identidad);
    let empresa = await prisma.empresa.findUnique({ where: identidad });
    if (!empresa) {
      anotar("crear", "Empresa", ficha.empresa.nombre, etiquetaNueva);
      empresa = await escribirSi("Empresa", ficha.empresa.nombre, () => prisma.empresa.create({ data: { nombre: ficha.empresa.nombre, ...identidad, activa: true } }));
    } else if (empresa.nombre !== ficha.empresa.nombre) {
      anotar("actualizar", "Empresa", ficha.empresa.nombre, `Nombre: «${empresa.nombre}» → «${ficha.empresa.nombre}»`);
      empresa = await escribirSi("Empresa", ficha.empresa.nombre, () => prisma.empresa.update({ where: { id: empresa!.id }, data: { nombre: ficha.empresa.nombre } }));
    } else {
      anotar("igual", "Empresa", empresa.nombre, etiquetaIdentidad(empresa));
    }
    const empresaId = empresa?.id ?? null;

    // Usuario técnico: autor de lo que crea el setup en la auditoría. Sin cuenta ni contraseña: no puede ingresar.
    if (escribir && empresaId) {
      await escribirSi("Usuario técnico", "Implementación Kitchen", () =>
        prisma.user.upsert({
          where: { id: idSetup(empresaId) },
          update: {},
          create: {
            id: idSetup(empresaId),
            name: "Implementación Kitchen",
            email: `setup@${empresaId.toLowerCase()}.kitchen.local`,
            emailVerified: true,
            empresaId,
            rol: "DUENO",
            role: "user",
            primerIngresoPendiente: false,
            cambioContrasenaPendiente: false,
            activo: false,
            banned: true,
            banReason: "Usuario técnico del alta inicial; no ingresa a la app.",
          },
        }),
      );
    }
    const ctx: Ctx | null = empresaId ? { empresaId, usuarioId: idSetup(empresaId), rol: "DUENO" } : null;

    // ── Plantillas base (solo si la empresa no tiene ninguna) ──────────────────
    const nPlantillas = empresaId ? await prisma.plantilla.count({ where: { empresaId } }) : 0;
    if (nPlantillas === 0) {
      anotar("crear", "Plantillas", "Base RM 1020-2010", "Temperaturas, recepción, limpieza, higiene y PCC.");
      await escribirSi("Plantillas", "Base RM 1020-2010", () => sembrarPlantillasBase(empresaId!, prisma));
    } else {
      anotar("igual", "Plantillas", `${nPlantillas} ya cargadas`, "No se tocan.");
    }

    // ── Personal ──────────────────────────────────────────────────────────────
    const equipoRepo = empresaId ? crearEquipoRepoPrisma(empresaId) : null;
    const personasEmpresa = empresaId ? await prisma.user.findMany({ where: { empresaId }, select: { id: true, rol: true, activo: true, banned: true } }) : [];
    const hayDueno = personasEmpresa.some((p) => p.rol === "DUENO" && p.id !== (empresaId ? idSetup(empresaId) : "")) || ficha.personal.some((p) => p.rol === "DUENO");
    if (!hayDueno) anotar("error", "Persona", "Dueño", "La empresa necesita al menos una persona con rol DUENO.");

    // Primero los dueños, para que el resto quede creado igual que desde la app.
    const personal = [...ficha.personal].sort((a, b) => Number(b.rol === "DUENO") - Number(a.rol === "DUENO"));
    for (const p of personal) {
      const dni = p.dni.trim().toLowerCase();
      const existente = await prisma.user.findUnique({ where: { username: dni }, select: { empresaId: true, name: true, rol: true } });
      if (existente && existente.empresaId !== empresaId) {
        anotar("error", "Persona", p.nombre, `El DNI ${dni} ya pertenece a otra empresa.`);
        continue;
      }
      if (existente) {
        anotar("igual", "Persona", existente.name, existente.rol !== p.rol ? `Ya existe como ${existente.rol}; el rol se cambia desde /equipo.` : `DNI ${dni} · ${existente.rol}`);
        continue;
      }
      if (p.email && (await prisma.user.findUnique({ where: { email: p.email.toLowerCase() }, select: { id: true } }))) {
        anotar("error", "Persona", p.nombre, `El correo ${p.email} ya está en uso.`);
        continue;
      }
      anotar("crear", "Persona", p.nombre, `DNI ${dni} · ${p.rol}`);
      const clave = contrasenaTemporal();
      const creada = await escribirSi("Persona", p.nombre, () =>
        crearPersona(ctx!, { nombre: p.nombre, dni, email: p.email, rol: p.rol, contrasenaTemporal: clave }, { repo: equipoRepo!, passwordHasher: passwordHasherBetterAuth }),
      );
      if (creada) credenciales.push({ nombre: p.nombre, dni, rol: p.rol, contrasenaTemporal: clave });
    }

    // ── Áreas y equipos ───────────────────────────────────────────────────────
    const areas = equipoRepo ? await equipoRepo.listarAreas() : [];
    const equipos = equipoRepo ? await equipoRepo.listarEquipos({}) : [];
    const areaPorNombre = new Map(areas.map((a) => [normalizar(a.nombre), a]));
    const equipoPorNombre = new Map(equipos.map((e) => [normalizar(e.nombre), e]));

    for (const a of ficha.areas) {
      let areaId = areaPorNombre.get(normalizar(a.nombre))?.id ?? null;
      if (areaId) anotar("igual", "Área", a.nombre);
      else {
        anotar("crear", "Área", a.nombre, a.equipos.length ? `${a.equipos.length} ${a.equipos.length === 1 ? "equipo" : "equipos"}` : undefined);
        const creada = await escribirSi("Área", a.nombre, () => crearArea(ctx!, { nombre: a.nombre, descripcion: a.descripcion }, { repo: equipoRepo! }));
        areaId = creada?.id ?? null;
      }

      for (const e of a.equipos) {
        const actual = equipoPorNombre.get(normalizar(e.nombre));
        const rango = `${e.tMin} a ${e.tMax} °C`;
        if (!actual) {
          anotar("crear", "Equipo", e.nombre, `${a.nombre} · ${e.tipo} · ${rango}`);
          await escribirSi("Equipo", e.nombre, () => crearEquipo(ctx!, { nombre: e.nombre, codigo: e.codigo, tipo: e.tipo, areaId: areaId!, tMin: e.tMin, tMax: e.tMax }, { repo: equipoRepo! }));
          continue;
        }
        const cambios = [
          actual.areaId !== areaId ? `área → ${a.nombre}` : null,
          actual.tipo !== e.tipo ? `tipo ${actual.tipo} → ${e.tipo}` : null,
          actual.tMin !== e.tMin || actual.tMax !== e.tMax ? `rango ${actual.tMin} a ${actual.tMax} → ${rango}` : null,
          e.codigo && (actual.codigo ?? "") !== e.codigo ? `código → ${e.codigo}` : null,
        ].filter(Boolean);
        if (cambios.length === 0) anotar("igual", "Equipo", e.nombre, rango);
        else {
          anotar("actualizar", "Equipo", e.nombre, cambios.join(" · "));
          await escribirSi("Equipo", e.nombre, () =>
            actualizarEquipo(ctx!, { equipoId: actual.id, nombre: actual.nombre, codigo: e.codigo ?? actual.codigo ?? undefined, tipo: e.tipo, areaId: areaId!, tMin: e.tMin, tMax: e.tMax }, { repo: equipoRepo! }),
          );
        }
      }
    }

    // ── Insumos y stock inicial ───────────────────────────────────────────────
    const almacenRepo = empresaId ? crearAlmacenRepoPrisma(empresaId) : null;
    const insumos = almacenRepo ? await almacenRepo.listarInsumos({ soloActivos: false }) : [];
    const insumoPorNombre = new Map<string, { id: string | null; unidad: string }>(insumos.map((i) => [normalizar(i.nombre), { id: i.id, unidad: i.unidad }]));

    for (const i of ficha.insumos) {
      const k = normalizar(i.nombre);
      const actual = insumos.find((x) => normalizar(x.nombre) === k);
      let insumoId: string | null = actual?.id ?? null;
      if (!actual) {
        anotar("crear", "Insumo", i.nombre, [i.unidad, i.categoria, i.stockMinimo !== undefined ? `mín. ${i.stockMinimo} ${i.unidad}` : null].filter(Boolean).join(" · "));
        const creado = await escribirSi("Insumo", i.nombre, () => crearInsumo(ctx!, { nombre: i.nombre, categoria: i.categoria, unidad: i.unidad, stockMinimo: i.stockMinimo }, { repo: almacenRepo! }));
        insumoId = creado?.id ?? null;
        insumoPorNombre.set(k, { id: insumoId, unidad: i.unidad });
      } else if (actual.unidad !== i.unidad) {
        anotar("error", "Insumo", i.nombre, `Ya existe en ${actual.unidad}; la unidad no se puede cambiar.`);
        continue;
      } else {
        const cambios = [
          i.categoria !== undefined && (actual.categoria ?? "") !== i.categoria ? `categoría → ${i.categoria}` : null,
          i.stockMinimo !== undefined && actual.stockMinimo !== i.stockMinimo ? `mínimo ${actual.stockMinimo} → ${i.stockMinimo} ${i.unidad}` : null,
        ].filter(Boolean);
        if (cambios.length === 0) anotar("igual", "Insumo", i.nombre);
        else {
          anotar("actualizar", "Insumo", i.nombre, cambios.join(" · "));
          await escribirSi("Insumo", i.nombre, () =>
            actualizarInsumo(ctx!, { insumoId: actual.id, nombre: actual.nombre, categoria: i.categoria ?? actual.categoria ?? undefined, stockMinimo: i.stockMinimo ?? actual.stockMinimo }, { repo: almacenRepo! }),
          );
        }
      }

      const s = i.stockInicial;
      if (!s) continue;
      const lote = insumoId && empresaId ? await prisma.lote.findFirst({ where: { empresaId, insumoId, codigoLote: s.codigoLote }, select: { id: true } }) : null;
      const nombreLote = `${i.nombre} · lote ${s.codigoLote}`;
      if (lote) {
        anotar("igual", "Stock inicial", nombreLote, "El lote ya existe.");
        continue;
      }
      anotar("crear", "Stock inicial", nombreLote, [`${s.cantidad} ${i.unidad}`, s.precioTotal !== undefined ? `S/ ${s.precioTotal.toFixed(2)}` : "precio pendiente", s.fechaVencimiento ? `vence ${s.fechaVencimiento}` : null, s.proveedor].filter(Boolean).join(" · "));
      await escribirSi("Stock inicial", nombreLote, () =>
        registrarIngreso(
          ctx!,
          { insumoId: insumoId!, codigoLote: s.codigoLote, cantidad: s.cantidad, fechaVencimiento: s.fechaVencimiento, proveedorNombre: s.proveedor, precioTotal: s.precioTotal, precioPendiente: s.precioTotal === undefined },
          { repo: almacenRepo! },
        ),
      );
    }

    // ── Recetas ───────────────────────────────────────────────────────────────
    const recetasRepo = empresaId ? crearRecetasRepoPrisma(empresaId) : null;
    const recetas = recetasRepo ? await recetasRepo.listarRecetasBase(false) : [];
    const puertoAlmacen = { obtenerInsumosConCostos, consumirInsumosParaProduccion };

    for (const r of ficha.recetas) {
      const faltan = r.ingredientes.filter((g) => !insumoPorNombre.has(normalizar(g.insumo))).map((g) => g.insumo);
      if (faltan.length) {
        anotar("error", "Receta", r.nombre, `Insumos que no están en la ficha ni en almacén: ${faltan.join(", ")}.`);
        continue;
      }
      const ingredientes = r.ingredientes.map((g) => ({ insumoId: insumoPorNombre.get(normalizar(g.insumo))!.id, cantidad: g.cantidad }));
      const actual = recetas.find((x) => normalizar(x.nombre) === normalizar(r.nombre));
      const datos = {
        nombre: r.nombre,
        codigo: r.codigo,
        descripcion: r.descripcion,
        rendimientoUnidades: r.rendimientoUnidades,
        unidadRendimiento: r.unidadRendimiento,
        mermaPct: r.mermaPct ?? 0,
        precioVenta: r.precioVenta ?? null,
      };
      const resumen = `${r.ingredientes.length} insumos · rinde ${r.rendimientoUnidades} ${r.unidadRendimiento}${r.precioVenta !== undefined ? ` · S/ ${r.precioVenta.toFixed(2)}` : ""}`;
      if (!actual) {
        anotar("crear", "Receta", r.nombre, resumen);
        await escribirSi("Receta", r.nombre, () => guardarReceta(ctx!, { ...datos, ingredientes: ingredientes.map((g) => ({ insumoId: g.insumoId!, cantidad: g.cantidad })) }, { repo: recetasRepo!, almacen: puertoAlmacen }));
        continue;
      }
      const firma = (xs: readonly { insumoId: string | null; cantidad: number }[]) => xs.map((g) => `${g.insumoId}:${g.cantidad}`).sort().join("|");
      const distinto =
        actual.rendimientoUnidades !== datos.rendimientoUnidades ||
        actual.unidadRendimiento !== datos.unidadRendimiento ||
        Number(actual.mermaPct) !== datos.mermaPct ||
        (actual.precioVenta === null ? null : Number(actual.precioVenta)) !== datos.precioVenta ||
        firma(actual.ingredientes) !== firma(ingredientes);
      if (!distinto) anotar("igual", "Receta", r.nombre, resumen);
      else {
        anotar("actualizar", "Receta", r.nombre, resumen);
        await escribirSi("Receta", r.nombre, () =>
          guardarReceta(ctx!, { recetaId: actual.id, ...datos, activa: actual.activa, ingredientes: ingredientes.map((g) => ({ insumoId: g.insumoId!, cantidad: g.cantidad })) }, { repo: recetasRepo!, almacen: puertoAlmacen }),
        );
      }
    }

    return { empresaId, acciones, credenciales };
  } catch (e) {
    if (e instanceof Detener) return { empresaId: null, acciones, credenciales };
    throw e;
  }
}

/** Estado actual de una empresa, para revisar antes y después del alta. */
export async function resumenEmpresa(identificador: string) {
  const prisma = getPrisma();
  const id = identificador.trim().toLowerCase();
  const empresa = await prisma.empresa.findFirst({ where: { OR: [{ ruc: id }, { documentoTitular: id }] } });
  if (!empresa) return null;
  const [personas, areas, insumos, recetas, plantillas] = await Promise.all([
    prisma.user.findMany({ where: { empresaId: empresa.id, NOT: { id: idSetup(empresa.id) } }, select: { name: true, username: true, rol: true, activo: true, primerIngresoPendiente: true }, orderBy: [{ rol: "asc" }, { name: "asc" }] }),
    prisma.area.findMany({ where: { empresaId: empresa.id }, include: { equipos: { select: { nombre: true, tipo: true, tMin: true, tMax: true, activo: true }, orderBy: { nombre: "asc" } } }, orderBy: { nombre: "asc" } }),
    crearAlmacenRepoPrisma(empresa.id).listarInsumos({ soloActivos: false }),
    prisma.receta.findMany({ where: { empresaId: empresa.id }, select: { nombre: true, rendimientoUnidades: true, unidadRendimiento: true, activa: true, _count: { select: { ingredientes: true } } }, orderBy: { nombre: "asc" } }),
    prisma.plantilla.count({ where: { empresaId: empresa.id } }),
  ]);
  return { empresa, personas, areas, insumos, recetas, plantillas };
}

export async function listarEmpresas() {
  const prisma = getPrisma();
  const empresas = await prisma.empresa.findMany({ orderBy: { creadoEn: "asc" }, select: { id: true, nombre: true, ruc: true, documentoTitular: true, activa: true, _count: { select: { usuarios: true, areas: true, insumos: true } } } });
  return empresas;
}

import { existsSync } from "node:fs";
import { hashPassword } from "better-auth/crypto";
import { pinHasherScrypt } from "@/features/equipo/infrastructure/pin-hasher";
import { sembrarPlantillasBase } from "@/features/registros/infrastructure/plantillas-base";
import {
  crearPrismaClient,
  Prisma,
  Rol,
  TipoEquipo,
  UnidadInsumo,
} from "@/shared/db";

if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

const PASSWORD_DEMO = "KitchenDemo2026!";
const PIN_DEMO = "1234";

const EMPRESA_DEMO = {
  id: "emp_demo",
  nombre: "Pastelería Demo S.A.C.",
  ruc: "20601234567",
} as const;

const USUARIOS_DEMO = [
  {
    id: "usr_demo_dueno",
    name: "Carlos Mendoza",
    email: "dueno@demo.kitchen.pe",
    username: "10000001",
    rol: Rol.DUENO,
    role: "admin",
  },
  {
    id: "usr_demo_supervisor",
    name: "Lucía Paredes",
    email: "supervisor@demo.kitchen.pe",
    username: "20000002",
    rol: Rol.SUPERVISOR,
    role: "user",
  },
  {
    id: "usr_demo_operario",
    name: "Mateo Quispe",
    email: "operario@demo.kitchen.pe",
    username: "30000003",
    rol: Rol.OPERARIO,
    role: "user",
  },
] as const;

const AREAS_DEMO = [
  {
    id: "area_demo_produccion",
    nombre: "Producción y horneado",
    descripcion: "Mesas de amasado, laminado y hornos rotativos",
  },
  {
    id: "area_demo_frio",
    nombre: "Cámaras y frío",
    descripcion: "Conservación de lácteos, cremas y masas",
  },
  {
    id: "area_demo_empaque",
    nombre: "Empaque y despacho",
    descripcion: "Enfriado, decorado y despacho diario",
  },
] as const;

const EQUIPOS_DEMO = [
  {
    id: "eq_demo_camara_1",
    areaId: "area_demo_frio",
    nombre: "Cámara de frío N.° 1",
    codigo: "CF-01",
    tipo: TipoEquipo.CAMARA_FRIO,
    tMin: 0,
    tMax: 4,
  },
  {
    id: "eq_demo_congeladora_1",
    areaId: "area_demo_frio",
    nombre: "Congeladora de masas",
    codigo: "CG-01",
    tipo: TipoEquipo.CONGELADORA,
    tMin: -22,
    tMax: -18,
  },
  {
    id: "eq_demo_refri_cremas",
    areaId: "area_demo_frio",
    nombre: "Refrigeradora de cremas",
    codigo: "RF-01",
    tipo: TipoEquipo.REFRIGERADORA,
    tMin: 1,
    tMax: 5,
  },
  {
    id: "eq_demo_vitrina_1",
    areaId: "area_demo_empaque",
    nombre: "Vitrina refrigerada",
    codigo: "VT-01",
    tipo: TipoEquipo.VITRINA_FRIA,
    tMin: 2,
    tMax: 6,
  },
] as const;

async function main() {
  const prisma = crearPrismaClient();

  try {
    const empresa = await prisma.empresa.upsert({
      where: { id: EMPRESA_DEMO.id },
      update: {
        nombre: EMPRESA_DEMO.nombre,
        ruc: EMPRESA_DEMO.ruc,
        activa: true,
      },
      create: {
        id: EMPRESA_DEMO.id,
        nombre: EMPRESA_DEMO.nombre,
        ruc: EMPRESA_DEMO.ruc,
        activa: true,
      },
    });

    const [passwordHash, pinHash] = await Promise.all([
      hashPassword(PASSWORD_DEMO),
      pinHasherScrypt.hash(PIN_DEMO),
    ]);
    const consentimiento = new Date("2026-12-01T08:00:00.000Z");

    for (const u of USUARIOS_DEMO) {
      await prisma.user.upsert({
        where: { id: u.id },
        update: {
          name: u.name,
          email: u.email,
          username: u.username,
          displayUsername: u.username,
          empresaId: empresa.id,
          rol: u.rol,
          role: u.role,
          primerIngresoPendiente: false,
          cambioContrasenaPendiente: false,
          pinFirmaHash: pinHash,
          pinIntentosFallidos: 0,
          pinBloqueadoHasta: null,
          consentimientoDatosEn: consentimiento,
          activo: true,
          banned: false,
          emailVerified: true,
        },
        create: {
          id: u.id,
          name: u.name,
          email: u.email,
          username: u.username,
          displayUsername: u.username,
          empresaId: empresa.id,
          rol: u.rol,
          role: u.role,
          primerIngresoPendiente: false,
          cambioContrasenaPendiente: false,
          pinFirmaHash: pinHash,
          pinIntentosFallidos: 0,
          pinBloqueadoHasta: null,
          consentimientoDatosEn: consentimiento,
          activo: true,
          banned: false,
          emailVerified: true,
        },
      });

      const cuentaId = `acc_${u.id}`;
      await prisma.account.upsert({
        where: { id: cuentaId },
        update: {
          password: passwordHash,
          accountId: u.id,
          providerId: "credential",
        },
        create: {
          id: cuentaId,
          accountId: u.id,
          providerId: "credential",
          userId: u.id,
          password: passwordHash,
        },
      });
    }

    for (const area of AREAS_DEMO) {
      await prisma.area.upsert({
        where: { id: area.id },
        update: {
          nombre: area.nombre,
          descripcion: area.descripcion,
          activo: true,
        },
        create: {
          id: area.id,
          empresaId: empresa.id,
          nombre: area.nombre,
          descripcion: area.descripcion,
          activo: true,
        },
      });
    }

    for (const eq of EQUIPOS_DEMO) {
      await prisma.equipo.upsert({
        where: { id: eq.id },
        update: {
          areaId: eq.areaId,
          nombre: eq.nombre,
          codigo: eq.codigo,
          tipo: eq.tipo,
          tMin: new Prisma.Decimal(eq.tMin),
          tMax: new Prisma.Decimal(eq.tMax),
          activo: true,
        },
        create: {
          id: eq.id,
          empresaId: empresa.id,
          areaId: eq.areaId,
          nombre: eq.nombre,
          codigo: eq.codigo,
          tipo: eq.tipo,
          tMin: new Prisma.Decimal(eq.tMin),
          tMax: new Prisma.Decimal(eq.tMax),
          activo: true,
        },
      });
    }

    const totalPlantillas = await sembrarPlantillasBase(empresa.id, prisma);

    // Seed demo Almacén (E2) y Recetario (E3)
    const provMolino = await prisma.proveedor.upsert({
      where: {
        empresaId_nombre: { empresaId: empresa.id, nombre: "Molino Santa Rosa" },
      },
      update: { ruc: "20100012345", activo: true },
      create: {
        id: "prov_demo_molino",
        empresaId: empresa.id,
        nombre: "Molino Santa Rosa",
        ruc: "20100012345",
      },
    });

    const provLacteos = await prisma.proveedor.upsert({
      where: {
        empresaId_nombre: { empresaId: empresa.id, nombre: "Lácteos del Valle" },
      },
      update: { ruc: "20509876543", activo: true },
      create: {
        id: "prov_demo_lacteos",
        empresaId: empresa.id,
        nombre: "Lácteos del Valle",
        ruc: "20509876543",
      },
    });

    const insumosDemo = [
      { id: "ins_demo_harina", nombre: "Harina pastelera", categoria: "Secos", unidad: UnidadInsumo.g, stockMinimo: 5000 },
      { id: "ins_demo_mantequilla", nombre: "Mantequilla sin sal", categoria: "Lácteos", unidad: UnidadInsumo.g, stockMinimo: 2000 },
      { id: "ins_demo_azucar", nombre: "Azúcar blanca", categoria: "Secos", unidad: UnidadInsumo.g, stockMinimo: 3000 },
      { id: "ins_demo_huevos", nombre: "Huevos frescos", categoria: "Frescos", unidad: UnidadInsumo.u, stockMinimo: 30 },
    ] as const;

    for (const ins of insumosDemo) {
      await prisma.insumo.upsert({
        where: { id: ins.id },
        update: {
          nombre: ins.nombre,
          categoria: ins.categoria,
          unidad: ins.unidad,
          stockMinimo: ins.stockMinimo,
          activo: true,
        },
        create: {
          id: ins.id,
          empresaId: empresa.id,
          nombre: ins.nombre,
          categoria: ins.categoria,
          unidad: ins.unidad,
          stockMinimo: ins.stockMinimo,
        },
      });
    }

    const lotesDemo = [
      {
        id: "lote_demo_harina_a",
        insumoId: "ins_demo_harina",
        proveedorId: provMolino.id,
        codigoLote: "HAR-2612-A",
        comprobante: "F001-00142",
        cantidad: 10000,
        vencimiento: new Date("2027-02-15T23:59:59-05:00"),
        precioTotal: 100,
        precioUnitario: 0.01,
        precioPendiente: false,
      },
      {
        id: "lote_demo_harina_b",
        insumoId: "ins_demo_harina",
        proveedorId: provMolino.id,
        codigoLote: "HAR-2612-B",
        comprobante: "F001-00198",
        cantidad: 10000,
        vencimiento: new Date("2027-03-20T23:59:59-05:00"),
        precioTotal: 95,
        precioUnitario: 0.0095,
        precioPendiente: false,
      },
      {
        id: "lote_demo_mant_a",
        insumoId: "ins_demo_mantequilla",
        proveedorId: provLacteos.id,
        codigoLote: "MNT-2612-A",
        comprobante: "F002-00411",
        cantidad: 5000,
        vencimiento: new Date("2027-01-10T23:59:59-05:00"),
        precioTotal: 160,
        precioUnitario: 0.032,
        precioPendiente: false,
      },
      {
        id: "lote_demo_azucar_a",
        insumoId: "ins_demo_azucar",
        proveedorId: provMolino.id,
        codigoLote: "AZU-2612-A",
        comprobante: null,
        cantidad: 8000,
        vencimiento: new Date("2027-06-30T23:59:59-05:00"),
        precioTotal: null,
        precioUnitario: null,
        precioPendiente: true,
      },
      {
        id: "lote_demo_huevos_a",
        insumoId: "ins_demo_huevos",
        proveedorId: provLacteos.id,
        codigoLote: "HVO-2612-A",
        comprobante: "B001-00912",
        cantidad: 120,
        vencimiento: new Date("2026-12-24T23:59:59-05:00"),
        precioTotal: 72,
        precioUnitario: 0.6,
        precioPendiente: false,
      },
    ] as const;

    for (const l of lotesDemo) {
      await prisma.lote.upsert({
        where: { id: l.id },
        update: {},
        create: {
          id: l.id,
          empresaId: empresa.id,
          insumoId: l.insumoId,
          proveedorId: l.proveedorId,
          codigoLote: l.codigoLote,
          comprobante: l.comprobante,
          cantidadInicial: l.cantidad,
          cantidadDisponible: l.cantidad,
          fechaVencimiento: l.vencimiento,
          precioTotal: l.precioTotal !== null ? new Prisma.Decimal(l.precioTotal) : null,
          precioUnitario: l.precioUnitario !== null ? new Prisma.Decimal(l.precioUnitario) : null,
          precioPendiente: l.precioPendiente,
        },
      });
    }

    await prisma.receta.upsert({
      where: { id: "rec_demo_torta_choc" },
      update: {},
      create: {
        id: "rec_demo_torta_choc",
        empresaId: empresa.id,
        nombre: "Torta de chocolate 20 cm",
        codigo: "REC-001",
        descripcion: "Bizcochuelo húmedo clásico de 20 cm",
        rendimientoUnidades: 1,
        unidadRendimiento: "torta",
        mermaPct: new Prisma.Decimal(3),
        precioVenta: new Prisma.Decimal(48),
        ingredientes: {
          create: [
            { empresaId: empresa.id, insumoId: "ins_demo_harina", cantidad: 400 },
            { empresaId: empresa.id, insumoId: "ins_demo_mantequilla", cantidad: 200 },
            { empresaId: empresa.id, insumoId: "ins_demo_azucar", cantidad: 250 },
            { empresaId: empresa.id, insumoId: "ins_demo_huevos", cantidad: 4 },
          ],
        },
      },
    });

    console.log(`Seed aplicado correctamente para ${empresa.nombre} (${empresa.id}).`);
    console.log(`Usuarios demo (clave: ${PASSWORD_DEMO} | PIN: ${PIN_DEMO}):`);
    for (const u of USUARIOS_DEMO) {
      console.log(`  - ${u.rol.padEnd(10)} | DNI: ${u.username} | Correo: ${u.email}`);
    }
    console.log(
      `Áreas: ${AREAS_DEMO.length} · Equipos: ${EQUIPOS_DEMO.length} · Plantillas RM 1020-2010: ${totalPlantillas} · Insumos: ${insumosDemo.length} · Recetas: 1`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Error ejecutando el seed:", error);
  process.exit(1);
});

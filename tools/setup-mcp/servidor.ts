/**
 * MCP local para el alta de empresas del piloto (stdio). No se despliega: corre en la máquina de Leo.
 *
 *   pnpm exec tsx --conditions=react-server tools/setup-mcp/servidor.ts --entorno local
 *   pnpm exec tsx --conditions=react-server tools/setup-mcp/servidor.ts --entorno produccion
 *
 * local      → lee .env (Postgres local). Se niega a correr contra Neon.
 * produccion → lee .env.setup-produccion (solo DATABASE_URL de Neon). Se niega a correr contra localhost.
 *
 * Flujo: previsualizar_ficha (no escribe, devuelve un código) → aplicar_ficha con ese código.
 * Las contraseñas temporales van a .setup/credenciales/*.csv; nunca salen en la respuesta.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const RAIZ = process.cwd();
const entorno = process.argv.includes("--entorno") ? process.argv[process.argv.indexOf("--entorno") + 1] : "local";
if (entorno !== "local" && entorno !== "produccion") {
  console.error(`--entorno debe ser «local» o «produccion» (llegó «${entorno}»).`);
  process.exit(1);
}

const archivoEnv = entorno === "produccion" ? (process.env.KITCHEN_SETUP_ENV_FILE ?? ".env.setup-produccion") : ".env";
if (!existsSync(resolve(RAIZ, archivoEnv))) {
  console.error(`No existe ${archivoEnv}. ${entorno === "produccion" ? "Créalo con DATABASE_URL de Neon (producción)." : ""}`);
  process.exit(1);
}
// El entorno del proceso no debe ganarle al archivo: así no se cuela una DATABASE_URL de otra terminal.
delete process.env.DATABASE_URL;
delete process.env.DIRECT_URL;
process.loadEnvFile(resolve(RAIZ, archivoEnv));
// shared/env exige un secreto de Better Auth; el alta no lo usa (las contraseñas se hashean con scrypt sin secreto).
process.env.BETTER_AUTH_SECRET ??= "setup-mcp-no-usa-este-secreto-0000000000";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error(`${archivoEnv} no tiene DATABASE_URL.`);
  process.exit(1);
}
const host = new URL(url).hostname;
const esNeon = host.endsWith(".neon.tech");
if (entorno === "local" && esNeon) {
  console.error("Entorno local pero DATABASE_URL apunta a Neon. Usa --entorno produccion.");
  process.exit(1);
}
if (entorno === "produccion" && !esNeon) {
  console.error(`Entorno produccion pero DATABASE_URL apunta a ${host}, no a Neon.`);
  process.exit(1);
}
const BASE = `${entorno === "produccion" ? "PRODUCCIÓN" : "local"} (${host.replace(/^([^.]{6})[^.]*/, "$1…")})`;

// Recién ahora se importa la app: el cliente de Prisma toma la DATABASE_URL de arriba.
async function main() {
  const { McpServer } = await import("@modelcontextprotocol/sdk/server/mcp.js");
  const { StdioServerTransport } = await import("@modelcontextprotocol/sdk/server/stdio.js");
  const { z } = await import("zod");
  const { etiquetaIdentidad, fichaEmpresa, identificarEmpresa } = await import("./ficha");
  const { ejecutarFicha, listarEmpresas, resumenEmpresa } = await import("./setup");
  type Resultado = Awaited<ReturnType<typeof ejecutarFicha>>;

  const codigoDe = (ficha: unknown) => createHash("sha256").update(`${entorno}|${JSON.stringify(ficha)}`).digest("hex").slice(0, 10);
  const texto = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
  const ICONO = { crear: "＋", actualizar: "✎", igual: "＝", error: "✕" } as const;

  function informe(r: Resultado): string {
    const cuenta = (t: keyof typeof ICONO) => r.acciones.filter((a) => a.tipo === t).length;
    const lineas = r.acciones.map((a) => `${ICONO[a.tipo]} ${a.entidad}: ${a.nombre}${a.detalle ? ` — ${a.detalle}` : ""}`);
    return [`Crear ${cuenta("crear")} · Actualizar ${cuenta("actualizar")} · Sin cambios ${cuenta("igual")} · Errores ${cuenta("error")}`, "", ...lineas].join("\n");
  }

  const server = new McpServer({ name: `kitchen-setup-${entorno}`, version: "1.0.0" });

  server.registerTool(
    "estado",
    {
      title: "Base y empresas",
      description: "Dice contra qué base trabaja este servidor (local o PRODUCCIÓN) y lista las empresas con cuántas personas, áreas e insumos tienen.",
      inputSchema: {},
    },
    async () => {
      const empresas = await listarEmpresas();
      const filas = empresas.map((e) => `- ${e.nombre} · ${etiquetaIdentidad(e)}${e.activa ? "" : " · inactiva"} · ${e._count.usuarios} usuarios, ${e._count.areas} áreas, ${e._count.insumos} insumos`);
      return texto([`Base: ${BASE}`, "", empresas.length ? filas.join("\n") : "Sin empresas."].join("\n"));
    },
  );

  server.registerTool(
    "ver_empresa",
    {
      title: "Ver empresa",
      description: "Muestra cómo está cargada una empresa: personal, áreas y equipos con rango, insumos con stock y recetas.",
      inputSchema: { identificador: z.string().trim().regex(/^[a-zA-Z0-9]{6,15}$/, "RUC (11 dígitos) o DNI/carné del dueño.").describe("RUC de la empresa o, si no tiene RUC, DNI o carné del dueño.") },
    },
    async ({ identificador }) => {
      const r = await resumenEmpresa(identificador);
      if (!r) return texto(`Base: ${BASE}\nNo hay empresa con RUC ni documento de dueño ${identificador}.`);
      const nombresRol = { DUENO: "Dueño", SUPERVISOR: "Supervisor", OPERARIO: "Operario" } as const;
      const salida = [
        `Base: ${BASE}`,
        `# ${r.empresa.nombre} · ${etiquetaIdentidad(r.empresa)} · ${r.plantillas} plantillas`,
        "",
        `## Personal (${r.personas.length})`,
        ...r.personas.map((p) => `- ${p.name} · DNI ${p.username} · ${nombresRol[p.rol]}${p.activo ? "" : " · inactivo"}${p.primerIngresoPendiente ? " · aún no ingresa" : ""}`),
        "",
        `## Áreas y equipos (${r.areas.length})`,
        ...r.areas.flatMap((a) => [`- ${a.nombre}`, ...a.equipos.map((e) => `  - ${e.nombre} · ${e.tipo} · ${e.tMin} a ${e.tMax} °C${e.activo ? "" : " · inactivo"}`)]),
        "",
        `## Insumos (${r.insumos.length})`,
        ...r.insumos.map((i) => `- ${i.nombre}${i.categoria ? ` · ${i.categoria}` : ""} · stock ${i.stockActual} ${i.unidad} (mín. ${i.stockMinimo}) · ${i.lotesActivos} lotes${i.lotesPrecioPendiente ? ` · ${i.lotesPrecioPendiente} sin precio` : ""}`),
        "",
        `## Recetas (${r.recetas.length})`,
        ...r.recetas.map((x) => `- ${x.nombre} · ${x._count.ingredientes} insumos · rinde ${x.rendimientoUnidades} ${x.unidadRendimiento}${x.activa ? "" : " · inactiva"}`),
      ];
      return texto(salida.join("\n"));
    },
  );

  server.registerTool(
    "previsualizar_ficha",
    {
      title: "Previsualizar alta",
      description:
        "Valida la ficha de una empresa y muestra qué se crearía, actualizaría o ya existe, SIN escribir nada. Devuelve un código para aplicar_ficha. " +
        "Cantidades de insumos en su unidad base (g, ml o u: 2,5 kg = 2500). Lo existente se reconoce por RUC (o, sin RUC, por el DNI/carné del dueño), DNI o nombre. Nunca borra.",
      inputSchema: { ficha: fichaEmpresa },
    },
    async ({ ficha }) => {
      const r = await ejecutarFicha(ficha, { escribir: false });
      const errores = r.acciones.some((a) => a.tipo === "error");
      const pie = errores
        ? "Hay errores: corrige la ficha y vuelve a previsualizar."
        : `Código para aplicar: ${codigoDe(ficha)}  (vale solo para esta misma ficha en esta base)`;
      return texto([`Base: ${BASE}`, `Empresa: ${ficha.empresa.nombre} · ${etiquetaIdentidad(identificarEmpresa(ficha))}`, "", informe(r), "", pie].join("\n"));
    },
  );

  server.registerTool(
    "aplicar_ficha",
    {
      title: "Aplicar alta",
      description:
        "Graba la ficha. Exige el código de previsualizar_ficha de exactamente la misma ficha. Escribe paso a paso con los casos de uso de la app; " +
        "si algo falla se detiene y se puede volver a correr (no duplica). Guarda la ficha aplicada y las contraseñas temporales en .setup/ (local, fuera de git).",
      inputSchema: { ficha: fichaEmpresa, codigo: z.string().describe("El código que devolvió previsualizar_ficha.") },
    },
    async ({ ficha, codigo }) => {
      if (codigo !== codigoDe(ficha)) return texto(`Base: ${BASE}\nEl código no corresponde a esta ficha en esta base. Vuelve a previsualizar.`);
      const plan = await ejecutarFicha(ficha, { escribir: false });
      if (plan.acciones.some((a) => a.tipo === "error")) return texto(`Base: ${BASE}\nLa ficha tiene errores; no se aplicó nada.\n\n${informe(plan)}`);

      const r = await ejecutarFicha(ficha, { escribir: true });
      const sello = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima", dateStyle: "short", timeStyle: "short" }).format(new Date()).replace(/[: ]/g, "-");
      const dir = join(RAIZ, ".setup");
      mkdirSync(join(dir, "fichas"), { recursive: true });
      mkdirSync(join(dir, "credenciales"), { recursive: true });
      const identidad = identificarEmpresa(ficha);
      const base = `${"ruc" in identidad ? identidad.ruc : `doc-${identidad.documentoTitular}`}-${entorno}-${sello}`;
      writeFileSync(join(dir, "fichas", `${base}.json`), JSON.stringify(ficha, null, 2));

      let nota = "No se crearon cuentas nuevas.";
      if (r.credenciales.length) {
        const csv = ["nombre,dni,rol,contrasena_temporal", ...r.credenciales.map((c) => [c.nombre, c.dni, c.rol, c.contrasenaTemporal].map((v) => `"${v.replace(/"/g, '""')}"`).join(","))].join("\n");
        const ruta = join(dir, "credenciales", `${base}.csv`);
        writeFileSync(ruta, csv, { mode: 0o600 });
        nota = `${r.credenciales.length} cuentas nuevas. Contraseñas temporales en ${ruta} (entrégalas en persona; cada uno la cambia y crea su PIN al primer ingreso).`;
      }
      const fallo = r.acciones.some((a) => a.tipo === "error");
      return texto([`Base: ${BASE}`, fallo ? "SE DETUVO POR UN ERROR. Corrige y vuelve a previsualizar: lo ya creado no se duplica." : "Aplicado.", "", informe(r), "", nota].join("\n"));
    },
  );

  await server.connect(new StdioServerTransport());
  console.error(`kitchen-setup listo · base ${BASE}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

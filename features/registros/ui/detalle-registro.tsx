/* eslint-disable @next/next/no-img-element -- fotos firmadas desde R2 con URL temporal; no pasan por el optimizador. */
import Link from "next/link";
import { EtiquetaEstado, Icono, Lista, SeccionLista, cn, type NombreIcono } from "@/shared/ui";
import type { CampoPlantillaDTO, EvidenciaDTO, FirmaDTO, RegistroDetalleDTO } from "../api/tipos";
import { diaConAnio, hora, nombreCorto } from "./formato";

export type EquipoInfo = { id: string; nombre: string; tMin: number; tMax: number };
type Fila = { id: string; titulo: string; detalle?: string; valor: string; antes?: string; fuera?: boolean };

const ROL: Record<string, string> = { DUENO: "Dueño", SUPERVISOR: "Supervisor", OPERARIO: "Operario" };

/** 3.2 → "3,2"; -18 → "−18". */
export function numero(n: number): string {
  return String(n).replace(".", ",").replace("-", "−");
}

function textoValor(c: CampoPlantillaDTO, v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (c.tipo === "numero") return typeof v === "number" ? `${numero(v)}${c.unidad ? ` ${c.unidad}` : ""}` : String(v);
  if (c.tipo === "verificacion") return v === "si" ? "Sí" : v === "no" ? "No" : String(v);
  if (c.tipo === "fecha" && typeof v === "string") return diaConAnio(`${v}T12:00:00Z`);
  return typeof v === "string" ? v : JSON.stringify(v);
}

const rangoTexto = (min: number, max: number, unidad = "°C") => `${numero(min)} a ${numero(max)} ${unidad}`;

/** Convierte los valores firmados en filas legibles. */
function filasDe(
  campos: readonly CampoPlantillaDTO[],
  valores: Record<string, unknown>,
  anteriores: Record<string, unknown> | null,
  equipos: readonly EquipoInfo[],
  equipoNombre: string | null,
  personas: ReadonlyMap<string, string>,
): { mediciones: Fila[]; generales: Fila[] } {
  const mediciones: Fila[] = [];
  const generales: Fila[] = [];
  const porEquipo = valores.porEquipo as Record<string, Record<string, unknown>> | undefined;
  const antesPorEquipo = anteriores?.porEquipo as Record<string, Record<string, unknown>> | undefined;
  const propios = campos.filter((c) => c.tipo === "numero" || c.tipo === "verificacion");
  const equipoUnico = equipoNombre ? equipos.find((e) => e.nombre === equipoNombre) : undefined;

  const medir = (c: CampoPlantillaDTO, v: unknown, antes: unknown, eq: EquipoInfo | undefined, titulo: string, id: string) => {
    const usaEquipo = c.clave === "temperatura_c" && eq;
    const min = usaEquipo ? eq.tMin : c.min;
    const max = usaEquipo ? eq.tMax : c.max;
    const n = typeof v === "number" ? v : null;
    const fuera = c.tipo === "numero" ? n !== null && ((min !== undefined && n < min) || (max !== undefined && n > max)) : v === "no" && c.critico !== false;
    const cambio = anteriores && JSON.stringify(antes) !== JSON.stringify(v) && antes !== undefined;
    return {
      id,
      titulo,
      detalle: c.tipo === "numero" && min !== undefined && max !== undefined ? `Rango ${rangoTexto(min, max, c.unidad)}${fuera ? " · fuera de rango" : ""}` : undefined,
      valor: textoValor(c, v),
      antes: cambio ? textoValor(c, antes) : undefined,
      fuera,
    };
  };

  if (porEquipo) {
    for (const [id, vals] of Object.entries(porEquipo)) {
      const eq = equipos.find((e) => e.id === id);
      const nombre = eq?.nombre ?? "Equipo";
      for (const c of propios) {
        if (c.tipo === "verificacion") {
          const f = medir(c, vals[c.clave], antesPorEquipo?.[id]?.[c.clave], eq, `${nombre} · ${c.etiqueta}`, `${id}.${c.clave}`);
          if (f.fuera || f.antes) mediciones.push(f); // Solo se listan las verificaciones que fallaron o cambiaron.
        } else mediciones.push(medir(c, vals[c.clave], antesPorEquipo?.[id]?.[c.clave], eq, propios.filter((x) => x.tipo === "numero").length > 1 ? `${nombre} · ${c.etiqueta}` : nombre, `${id}.${c.clave}`));
      }
    }
  }

  for (const c of campos) {
    if (porEquipo && propios.includes(c)) continue;
    const v = valores[c.clave];
    const antes = anteriores?.[c.clave];
    if (c.tipo === "persona_checklist" && v && typeof v === "object") {
      const items = c.items ?? [];
      for (const [personaId, resp] of Object.entries(v as Record<string, Record<string, string>>)) {
        const fallas = items.filter((i) => resp?.[i.clave] === "no").map((i) => i.etiqueta);
        generales.push({
          id: `${c.clave}.${personaId}`,
          titulo: personas.get(personaId) ?? "Persona revisada",
          detalle: fallas.length ? fallas.join(" · ") : undefined,
          valor: fallas.length ? "No cumple" : "Cumple",
          fuera: fallas.length > 0,
        });
      }
      continue;
    }
    if (c.tipo === "numero" || (c.tipo === "verificacion" && equipoUnico)) {
      mediciones.push(medir(c, v, antes, equipoUnico, c.clave === "temperatura_c" && equipoNombre ? equipoNombre : c.etiqueta, c.clave));
      continue;
    }
    if (v === undefined || v === null || v === "") continue;
    const f = medir(c, v, antes, undefined, c.etiqueta, c.clave);
    if (c.tipo === "texto" && c.multilinea) generales.push({ ...f, valor: "", detalle: f.valor });
    else generales.push(f);
  }
  return { mediciones, generales };
}

function dispositivo(ua: string | null): string | null {
  if (!ua) return null;
  const android = ua.match(/Android ([\d.]+)/);
  if (android) return `Android ${android[1].split(".")[0]}`;
  const ios = ua.match(/(iPhone|iPad).*OS (\d+)/);
  if (ios) return `${ios[1]} · iOS ${ios[2]}`;
  if (/Macintosh/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows";
  return "Navegador";
}

const huellaCorta = (h: string) => `${h.slice(0, 6)}…${h.slice(-5)}`;

/** M15 / W8 · Detalle de un registro firmado: valores, acción correctiva, firma, versiones y bitácora. */
export function DetalleRegistro({
  registro: r,
  anterior,
  equipos,
  personas,
  acciones,
}: {
  registro: RegistroDetalleDTO;
  anterior: RegistroDetalleDTO | null;
  equipos: readonly EquipoInfo[];
  personas: ReadonlyMap<string, string>;
  /** Botones (corregir, visto bueno) que arma la página según el rol. */
  acciones?: React.ReactNode;
}) {
  const { mediciones, generales } = filasDe(r.campos, r.valores, anterior?.valores ?? null, equipos, r.equipoNombre, personas);
  const firma = r.firmas.find((f) => f.tipo === (r.version > 1 ? "CORRECCION" : "OPERARIO")) ?? r.firmas[0];
  const fotosRegistro = r.evidencias.filter((e) => e.tipo === "REGISTRO");
  const ac = r.accionCorrectiva;
  const vigente = r.versiones.find((v) => v.estado === "FIRMADO");

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2 px-4 lg:px-0">
        <p className="hidden text-footnote text-fg-secondary lg:block">
          <Link href="/registros" className="hover:text-fg">
            Registros
          </Link>{" "}
          › {diaConAnio(r.firmadoEn)} · {hora(r.firmadoEn)}
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-large-title text-balance">{r.titulo}</h1>
          {acciones ? <div className="hidden gap-2 lg:flex">{acciones}</div> : null}
        </div>
        <p className="text-subheadline text-fg-secondary lg:hidden">
          {diaConAnio(r.firmadoEn)} · {hora(r.firmadoEn)}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {r.estado === "FIRMADO" ? <EtiquetaEstado tono="ok">Firmado</EtiquetaEstado> : <EtiquetaEstado tono="neutral">Reemplazado</EtiquetaEstado>}
          <EtiquetaEstado tono="marca">
            {r.plantillaCodigo} · versión {r.plantillaVersion}
          </EtiquetaEstado>
          <EtiquetaEstado tono={r.version > 1 ? "info" : "neutral"}>{r.version > 1 ? `Versión ${r.version} · corregido` : "v1"}</EtiquetaEstado>
        </div>
      </header>

      {r.estado === "REEMPLAZADO" && vigente ? (
        <div className="mx-4 flex items-center justify-between gap-3 rounded-lg bg-warn-soft p-4 lg:mx-0">
          <p className="text-subheadline">
            <span className="font-semibold">Esta versión fue corregida.</span> Se guarda para el historial.
          </p>
          <Link href={`/registros/${vigente.id}`} className="shrink-0 text-subheadline-strong text-brand">
            Ver versión {vigente.version}
          </Link>
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-6 px-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-4 lg:px-0">
        <div className="flex flex-col gap-6 lg:gap-4">
          {mediciones.length > 0 ? (
            <Bloque titulo="Mediciones">
              <Filas filas={mediciones} />
            </Bloque>
          ) : null}
          {generales.length > 0 ? (
            <Bloque titulo={mediciones.length ? "Datos del registro" : "Registro"}>
              <Filas filas={generales} />
            </Bloque>
          ) : null}
          {r.motivoCorreccion ? (
            <Bloque titulo="Motivo de la corrección">
              <p className="rounded-lg bg-surface p-4 text-body">{r.motivoCorreccion}</p>
            </Bloque>
          ) : null}
          {fotosRegistro.length > 0 ? (
            <Bloque titulo="Fotos" accesorio={fotosRegistro.length}>
              <div className="rounded-lg bg-surface p-4">
                <Fotos fotos={fotosRegistro} />
              </div>
            </Bloque>
          ) : null}
          {ac ? (
            <Bloque titulo="Acción correctiva" icono="alert">
              <div className="flex flex-col gap-3 rounded-lg bg-surface p-4">
                <p className="text-body whitespace-pre-line">{ac.descripcion}</p>
                {ac.medidaInmediata ? <p className="text-subheadline text-fg-secondary">{ac.medidaInmediata}</p> : null}
                {ac.evidencias.length > 0 ? <Fotos fotos={ac.evidencias} /> : null}
                <div className="flex items-baseline justify-between gap-3 border-t border-line pt-3 text-subheadline">
                  <span className="text-fg-secondary">Visto bueno</span>
                  {ac.estadoVistoBueno === "PENDIENTE" ? (
                    <span className="font-semibold text-warn">Pendiente</span>
                  ) : ac.estadoVistoBueno === "APROBADO" ? (
                    <span className="font-semibold text-ok">
                      {ac.vistoBuenoPorNombre} · {ac.vistoBuenoEn ? hora(ac.vistoBuenoEn) : ""}
                    </span>
                  ) : (
                    <span className="font-semibold text-danger">Observado · {ac.vistoBuenoPorNombre}</span>
                  )}
                </div>
                {ac.vistoBuenoComentario ? <p className="rounded-md bg-sunken p-3 text-subheadline">«{ac.vistoBuenoComentario}»</p> : null}
              </div>
            </Bloque>
          ) : null}
        </div>

        <div className="flex flex-col gap-6 lg:gap-4">
          <Bloque titulo="Firma" icono="pen">
            <dl className="flex flex-col gap-2.5 rounded-lg bg-surface p-4 text-subheadline">
              {firma ? <Dato nombre="Firmó" valor={`${firma.usuarioNombre} · ${ROL[firma.usuarioRol] ?? firma.usuarioRol}`} /> : null}
              <Dato nombre="Hora del servidor" valor={`${diaConAnio(r.firmadoEn)} · ${new Intl.DateTimeFormat("es-PE", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone: "America/Lima" }).format(new Date(r.firmadoEn))}`} />
              <Dato nombre="Código" valor={r.codigoVerificacion} />
              {firma ? <Dato nombre="Huella SHA-256" valor={huellaCorta(firma.hash)} titulo={firma.hash} /> : null}
              {dispositivo(firma?.dispositivo ?? null) ? <Dato nombre="Dispositivo" valor={dispositivo(firma!.dispositivo)!} /> : null}
            </dl>
            <Link href={`/verificar/${r.codigoVerificacion}`} className="flex items-center gap-1.5 px-1 text-footnote text-brand">
              <Icono nombre="shield-check" tamano={14} />
              Verificar en la página pública
            </Link>
          </Bloque>

          {r.versiones.length > 1 ? (
            <Bloque titulo="Versiones" icono="copy">
              <Lista>
                {[...r.versiones].sort((a, b) => b.version - a.version).map((v) => (
                  <div key={v.id} className="flex items-center gap-3 px-4 py-3 not-first:border-t not-first:border-line">
                    <div className="min-w-0 flex-1">
                      <p className="text-subheadline-strong">
                        Versión {v.version}
                        {v.estado === "FIRMADO" ? " · actual" : ""}
                      </p>
                      <p className="text-footnote text-fg-secondary">
                        {hora(v.firmadoEn)} · {nombreCorto(v.firmanteNombre)}
                        {v.motivoCorreccion ? ` · «${v.motivoCorreccion}»` : ""}
                      </p>
                    </div>
                    {v.id === r.id ? (
                      <EtiquetaEstado tono="info">Viendo</EtiquetaEstado>
                    ) : (
                      <Link href={`/registros/${v.id}`} className="text-subheadline-strong text-brand">
                        Ver
                      </Link>
                    )}
                  </div>
                ))}
              </Lista>
            </Bloque>
          ) : null}

          <Bloque titulo="Historial" icono="clock" accesorio="no se puede borrar">
            <ol className="flex flex-col gap-3 rounded-lg bg-surface p-4">
              {[...r.firmas].sort((a, b) => a.firmadoEn.localeCompare(b.firmadoEn)).map((f) => (
                <li key={f.id} className="flex items-start gap-3 text-subheadline">
                  <span className="w-11 shrink-0 text-fg-secondary tabular-nums">{hora(f.firmadoEn)}</span>
                  <span>{textoFirma(f, r)}</span>
                </li>
              ))}
            </ol>
          </Bloque>
        </div>
      </div>
    </div>
  );
}

function textoFirma(f: FirmaDTO, r: RegistroDetalleDTO): string {
  const quien = nombreCorto(f.usuarioNombre);
  if (f.tipo === "VISTO_BUENO") {
    const est = r.accionCorrectiva?.estadoVistoBueno;
    return est === "OBSERVADO" ? `${quien} pidió otra acción correctiva` : `${quien} dio visto bueno a la acción correctiva`;
  }
  if (f.tipo === "CORRECCION") return `${quien} firmó la corrección (versión ${r.version})`;
  return `${quien} firmó (versión 1)`;
}

function Bloque({ titulo, icono, accesorio, children }: { titulo: string; icono?: NombreIcono; accesorio?: React.ReactNode; children: React.ReactNode }) {
  return (
    <SeccionLista
      titulo={titulo}
      accesorio={
        icono ? (
          <span className="flex items-center gap-2 text-footnote text-fg-secondary">{accesorio}</span>
        ) : (
          accesorio
        )
      }
    >
      <div className="flex flex-col gap-2">{children}</div>
    </SeccionLista>
  );
}

function Filas({ filas }: { filas: Fila[] }) {
  return (
    <Lista>
      {filas.map((f) => (
        <div key={f.id} className="flex items-center gap-3 px-4 py-3 not-first:border-t not-first:border-line">
          <div className="min-w-0 flex-1">
            <p className="text-body">{f.titulo}</p>
            {f.detalle ? <p className={cn("text-subheadline text-pretty", f.valor ? "text-fg-secondary" : "text-fg")}>{f.detalle}</p> : null}
          </div>
          {f.valor ? (
            <div className="shrink-0 text-right">
              <p className={cn("text-body tabular-nums", f.fuera ? "text-danger" : "text-fg")}>{f.valor}</p>
              {f.antes ? <p className="text-footnote text-fg-tertiary tabular-nums">antes {f.antes}</p> : null}
            </div>
          ) : null}
        </div>
      ))}
    </Lista>
  );
}

function Fotos({ fotos }: { fotos: readonly EvidenciaDTO[] }) {
  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {fotos.map((f) => (
        <li key={f.id}>
          <a href={f.urlLectura} target="_blank" rel="noreferrer" className="group relative block aspect-square overflow-hidden rounded-md bg-sunken">
            <img src={f.urlLectura} alt={`Foto de las ${hora(f.tomadaEn)}`} loading="lazy" className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]" />
            <span className="absolute inset-x-0 bottom-0 bg-black/45 py-0.5 text-center text-caption text-white tabular-nums">{hora(f.tomadaEn)}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function Dato({ nombre, valor, titulo }: { nombre: string; valor: string; titulo?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="min-w-0 text-fg-secondary">{nombre}</dt>
      <dd className="shrink-0 text-right font-semibold tabular-nums" title={titulo}>
        {valor}
      </dd>
    </div>
  );
}

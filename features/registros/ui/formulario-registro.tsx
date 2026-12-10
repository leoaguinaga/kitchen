"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Avatar, BarraInferior, Boton, CeldaVerificacion, EtiquetaEstado, Hoja, Icono, Lista, Medicion, SeccionLista, TecladoPin, cn, iconoSeguro } from "@/shared/ui";
import { firmarRegistroAction } from "../api/actions";
import type { CampoPlantillaDTO, ContextoFormularioTareaDTO } from "../api/tipos";
import { SelectorFotos, type Foto } from "./selector-fotos";
import { aNumero, numeroFuera, rangoDe, textoRango, vacio, verificacionFuera, type EquipoRango, type Motivo } from "./evaluar";

type Props = {
  contexto: ContextoFormularioTareaDTO;
  firmante: { nombre: string; rol: string };
};

type Respuestas = Record<string, unknown>;
/** Higiene: por persona, por ítem, "si" | "no". */
type Checklist = Record<string, Record<string, "si" | "no">>;

/**
 * M2 / M12 / M13 · Formulario de registro armado desde la plantilla.
 * Temperaturas: una medición por equipo. Si la tarea es de un solo equipo (como genera hoy el backend) se envían los
 * valores planos; si agrupa varios equipos, van en `porEquipo` (formato propuesto a Antigravity, ver avance.html).
 */
export function FormularioRegistro({ contexto, firmante }: Props) {
  const router = useRouter();
  const { tarea, plantilla } = contexto;

  // Equipos que se miden en este registro.
  const equipos: EquipoRango[] = contexto.equipo
    ? [contexto.equipo]
    : plantilla.categoria === "TEMPERATURAS"
      ? contexto.equiposActivos.filter((e) => !tarea?.areaId || e.areaId === tarea.areaId)
      : [];
  const agrupado = !contexto.equipo && equipos.length > 0;

  // Campos que se repiten por equipo (temperatura y verificaciones del equipo) y campos generales.
  const camposPorEquipo = equipos.length > 0 ? plantilla.campos.filter((c) => c.tipo === "numero" || c.tipo === "verificacion") : [];
  const camposGenerales = plantilla.campos.filter((c) => !camposPorEquipo.includes(c));

  const [porEquipo, setPorEquipo] = useState<Record<string, Respuestas>>({});
  const [generales, setGenerales] = useState<Respuestas>({});
  const [checklists, setChecklists] = useState<Record<string, Checklist>>({});
  const [accion, setAccion] = useState("");
  const [fotosRegistro, setFotosRegistro] = useState<Foto[]>([]);
  const [fotosAccion, setFotosAccion] = useState<Foto[]>([]);
  const [firmando, setFirmando] = useState(false);

  const ponerEquipo = (equipoId: string, clave: string, v: unknown) => setPorEquipo((p) => ({ ...p, [equipoId]: { ...p[equipoId], [clave]: v } }));
  const ponerGeneral = (clave: string, v: unknown) => setGenerales((p) => ({ ...p, [clave]: v }));

  // ── Evaluación en vivo ────────────────────────────────────────────────────────────
  const motivos: Motivo[] = [];
  const faltan: string[] = [];
  let dentro = 0;

  for (const e of equipos) {
    for (const c of camposPorEquipo) {
      const v = porEquipo[e.id]?.[c.clave];
      if (c.tipo === "numero") {
        const n = aNumero(v);
        if (c.requerido && n === null) faltan.push(agrupado ? `${c.etiqueta} de ${e.nombre}` : c.etiqueta);
        if (numeroFuera(n, rangoDe(c, e))) motivos.push({ id: `${e.id}.${c.clave}`, texto: e.nombre });
        else if (n !== null) dentro++;
      } else {
        if (c.requerido && vacio(v)) faltan.push(agrupado ? `${c.etiqueta} de ${e.nombre}` : c.etiqueta);
        if (verificacionFuera(c, v)) motivos.push({ id: `${e.id}.${c.clave}`, texto: `${e.nombre}: ${c.etiqueta}` });
      }
    }
  }

  const personas = contexto.personasActivas;
  let revisadas = 0;
  for (const c of camposGenerales) {
    const v = generales[c.clave];
    if (c.tipo === "persona_checklist") {
      const items = c.items ?? [];
      const lista = checklists[c.clave] ?? {};
      for (const p of personas) {
        const r = lista[p.id] ?? {};
        const respondidos = items.filter((i) => r[i.clave]).length;
        if (respondidos === items.length) revisadas++;
        else if (respondidos > 0) faltan.push(`Completa la revisión de ${p.nombre}`);
        for (const i of items) if (r[i.clave] === "no") motivos.push({ id: `${p.id}.${i.clave}`, texto: `${p.nombre}: ${i.etiqueta}` });
      }
      if (c.requerido && revisadas === 0) faltan.push("Revisa al menos a una persona");
    } else if (c.tipo === "numero") {
      const n = aNumero(v);
      if (c.requerido && n === null) faltan.push(c.etiqueta);
      if (numeroFuera(n, rangoDe(c, null))) motivos.push({ id: c.clave, texto: c.etiqueta });
      else if (n !== null) dentro++;
    } else if (c.tipo === "verificacion") {
      if (c.requerido && vacio(v)) faltan.push(c.etiqueta);
      if (verificacionFuera(c, v)) motivos.push({ id: c.clave, texto: c.etiqueta });
    } else if (c.tipo !== "foto") {
      if (c.requerido && vacio(v)) faltan.push(c.etiqueta);
    }
  }

  const fueraDeRango = motivos.length > 0;
  const faltaAccion = fueraDeRango && accion.trim().length < 5;
  // Las fotos llegan con E1-14 (cámara y subida a R2). Hasta entonces, una plantilla con foto obligatoria no se puede firmar.
  const listas = (fotos: Foto[]) => fotos.filter((f) => f.estado === "lista").map((f) => f.evidenciaId!);
  const idsRegistro = listas(fotosRegistro);
  const idsAccion = fueraDeRango ? listas(fotosAccion) : [];
  const fotosActivas = [...fotosRegistro, ...(fueraDeRango ? fotosAccion : [])];
  const estadoFotos: EstadoFotos = fotosActivas.some((f) => f.estado === "subiendo")
    ? "subiendo"
    : fotosActivas.some((f) => f.estado === "error")
      ? "error"
      : plantilla.fotoObligatoria && idsRegistro.length === 0
        ? "falta"
        : "ok";
  const puedeFirmar = faltan.length === 0 && !faltaAccion && estadoFotos === "ok";

  function armarValores(): Record<string, unknown> {
    const valores: Record<string, unknown> = {};
    const convertir = (c: CampoPlantillaDTO, v: unknown) => (c.tipo === "numero" ? aNumero(v) : typeof v === "string" ? v.trim() : v);
    if (agrupado) {
      valores.porEquipo = Object.fromEntries(
        equipos.map((e) => [e.id, Object.fromEntries(camposPorEquipo.map((c) => [c.clave, convertir(c, porEquipo[e.id]?.[c.clave])]))]),
      );
    } else if (equipos[0]) {
      for (const c of camposPorEquipo) valores[c.clave] = convertir(c, porEquipo[equipos[0].id]?.[c.clave]);
    }
    for (const c of camposGenerales) {
      if (c.tipo === "persona_checklist") {
        const items = c.items ?? [];
        const lista = checklists[c.clave] ?? {};
        // Solo las personas revisadas por completo; las "sin revisar" no entran al registro.
        valores[c.clave] = Object.fromEntries(Object.entries(lista).filter(([, r]) => items.every((i) => r[i.clave])));
      } else if (!vacio(generales[c.clave])) {
        valores[c.clave] = convertir(c, generales[c.clave]);
      }
    }
    return valores;
  }

  const textoBoton = camposGenerales.some((c) => c.tipo === "persona_checklist")
    ? `Firmar revisión (${revisadas} de ${personas.length})`
    : "Firmar y enviar";

  return (
    <>
      <div className="flex flex-col gap-6 px-4 pb-44 lg:px-0">
        <header className="flex flex-col gap-2 pt-1">
          <h1 className="text-large-title text-balance">{tarea?.titulo ?? plantilla.nombre}</h1>
          {tarea?.subtitulo ? <p className="text-subheadline text-fg-secondary">{tarea.subtitulo}</p> : null}
          <div className="flex flex-wrap gap-1.5">
            <EtiquetaEstado tono="marca">
              {plantilla.codigo} · versión {plantilla.version}
            </EtiquetaEstado>
            {tarea ? <EtiquetaEstado tono={tarea.estado === "VENCIDA" ? "alerta" : "pendiente"}>{tarea.estado === "VENCIDA" ? `Atrasado · ${tarea.horaProgramada}` : tarea.horaProgramada}</EtiquetaEstado> : null}
          </div>
        </header>

        {equipos.length > 0 ? (
          <div className="flex flex-col gap-3">
            {equipos.map((e) => (
              <BloqueEquipo key={e.id} equipo={e} campos={camposPorEquipo} respuestas={porEquipo[e.id] ?? {}} onCambio={(clave, v) => ponerEquipo(e.id, clave, v)} />
            ))}
          </div>
        ) : null}

        <CamposGenerales
          campos={camposGenerales}
          respuestas={generales}
          onCambio={ponerGeneral}
          personas={personas}
          checklists={checklists}
          onChecklist={(clave, personaId, item, v) =>
            setChecklists((p) => ({ ...p, [clave]: { ...p[clave], [personaId]: { ...p[clave]?.[personaId], [item]: v } } }))
          }
        />

        {plantilla.fotoObligatoria ? (
          <SeccionLista titulo="Foto de evidencia" accesorio={<EtiquetaEstado tono={idsRegistro.length > 0 ? "ok" : "neutral"}>Obligatoria</EtiquetaEstado>}>
            <div className="rounded-lg bg-surface p-4">
              <SelectorFotos
                tipo="REGISTRO"
                fotos={fotosRegistro}
                onCambio={setFotosRegistro}
                ayuda={plantilla.categoria === "TEMPERATURAS" ? "Que se lea el termómetro de cada equipo." : "Del área ya limpia, como la deja para el siguiente turno."}
              />
            </div>
          </SeccionLista>
        ) : null}

        {fueraDeRango ? (
          <SeccionLista titulo="Acción correctiva" accesorio={<EtiquetaEstado tono="alerta">Obligatoria</EtiquetaEstado>}>
            <AccionCorrectiva motivos={motivos} valor={accion} onCambio={setAccion} fotos={fotosAccion} onFotos={setFotosAccion} />
          </SeccionLista>
        ) : null}
      </div>

      <BarraInferior>
        <p className="flex items-center justify-center gap-1.5 text-footnote text-fg-secondary">
          {puedeFirmar ? (
            <>
              <Icono nombre="pen" tamano={14} />
              Firmarás como {firmante.nombre} · {firmante.rol}
            </>
          ) : (
            <span className={cn(faltan.length === 0 && (faltaAccion || estadoFotos === "error") && "text-danger")}>{razonBloqueo(faltan, faltaAccion, estadoFotos)}</span>
          )}
        </p>
        <Boton completo estilo={puedeFirmar ? "relleno" : "gris"} disabled={!puedeFirmar} onClick={() => setFirmando(true)}>
          {textoBoton}
        </Boton>
      </BarraInferior>

      <HojaFirma
        abierta={firmando}
        onCerrar={() => setFirmando(false)}
        titulo={tarea?.titulo ?? plantilla.nombre}
        icono={plantilla.icono}
        referencia={`${plantilla.codigo} v${plantilla.version}`}
        resumen={{ dentro, fuera: motivos.length, revisadas: camposGenerales.some((c) => c.tipo === "persona_checklist") ? revisadas : null, fotos: idsRegistro.length + idsAccion.length }}
        onFirmar={async (pin) => {
          const r = await firmarRegistroAction({
            tareaId: tarea?.id,
            plantillaId: plantilla.id,
            plantillaVersion: plantilla.version,
            areaId: tarea?.areaId ?? undefined,
            equipoId: contexto.equipo?.id,
            valores: armarValores(),
            evidenciasIds: idsRegistro,
            accionCorrectiva: fueraDeRango ? { descripcion: accion.trim(), evidenciasIds: idsAccion } : undefined,
            pin,
            dispositivo: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 200) : undefined,
          });
          if (!r.ok) return r.mensaje;
          router.replace("/hoy");
          router.refresh();
          return null;
        }}
      />
    </>
  );
}

type EstadoFotos = "ok" | "falta" | "subiendo" | "error";

function razonBloqueo(faltan: string[], faltaAccion: boolean, fotos: EstadoFotos): string {
  if (faltan.length === 1) return `Falta: ${faltan[0]}`;
  if (faltan.length > 1) return `Faltan ${faltan.length} respuestas`;
  if (faltaAccion) return "Escribe qué hiciste con lo que salió fuera de rango";
  if (fotos === "falta") return "Falta la foto de evidencia";
  if (fotos === "subiendo") return "Subiendo fotos…";
  if (fotos === "error") return "Una foto no se subió: reintenta o quítala";
  return "";
}

// ── Equipos (M2) ────────────────────────────────────────────────────────────────────

function BloqueEquipo({
  equipo,
  campos,
  respuestas,
  onCambio,
}: {
  equipo: EquipoRango;
  campos: CampoPlantillaDTO[];
  respuestas: Respuestas;
  onCambio: (clave: string, v: unknown) => void;
}) {
  const numericos = campos.filter((c) => c.tipo === "numero");
  const verificaciones = campos.filter((c) => c.tipo === "verificacion");
  return (
    <div className="flex flex-col gap-2">
      {numericos.map((c) => (
        <CampoMedicion key={c.clave} campo={c} etiqueta={numericos.length > 1 ? `${equipo.nombre} · ${c.etiqueta}` : equipo.nombre} equipo={equipo} valor={respuestas[c.clave]} onCambio={(v) => onCambio(c.clave, v)} />
      ))}
      {verificaciones.length > 0 ? (
        <Lista>
          {verificaciones.map((c) => (
            <CeldaVerificacion key={c.clave} name={`${equipo.id}-${c.clave}`} item={c.etiqueta} valor={(respuestas[c.clave] as "si" | "no" | undefined) ?? null} onCambio={(v) => onCambio(c.clave, v)} />
          ))}
        </Lista>
      ) : null}
    </div>
  );
}

function CampoMedicion({
  campo,
  etiqueta,
  equipo,
  valor,
  onCambio,
}: {
  campo: CampoPlantillaDTO;
  etiqueta: string;
  equipo: EquipoRango | null;
  valor: unknown;
  onCambio: (v: string) => void;
}) {
  const id = useId();
  const rango = rangoDe(campo, equipo);
  const n = aNumero(valor);
  const fuera = numeroFuera(n, rango);
  const tr = textoRango(rango, campo.unidad);
  const ayuda = n === null ? (tr ? `Rango ${tr}` : campo.ayuda) : tr ? `${fuera ? "Fuera" : "Dentro"} del rango ${tr}` : undefined;
  return (
    <Medicion
      idCampo={id}
      etiqueta={etiqueta}
      unidad={campo.unidad}
      fueraDeRango={fuera}
      ayuda={ayuda}
      valor={
        // Un texto invisible con lo escrito da el ancho exacto, así la unidad queda pegada al número como en Figma.
        <span className="relative inline-block min-w-[1ch]">
          <span aria-hidden className="invisible whitespace-pre">{(typeof valor === "string" && valor) || "—"}</span>
          <input
            id={id}
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="next"
            placeholder="—"
            value={typeof valor === "string" ? valor : ""}
            onChange={(e) => onCambio(e.target.value.replace(/[^0-9,.\-−]/g, ""))}
            aria-invalid={fuera || undefined}
            className="absolute inset-0 w-full bg-transparent tabular-nums outline-none placeholder:text-fg-tertiary"
          />
        </span>
      }
    />
  );
}

// ── Campos generales (M12, M13) ─────────────────────────────────────────────────────

function CamposGenerales({
  campos,
  respuestas,
  onCambio,
  personas,
  checklists,
  onChecklist,
}: {
  campos: CampoPlantillaDTO[];
  respuestas: Respuestas;
  onCambio: (clave: string, v: unknown) => void;
  personas: ContextoFormularioTareaDTO["personasActivas"];
  checklists: Record<string, Checklist>;
  onChecklist: (clave: string, personaId: string, item: string, v: "si" | "no") => void;
}) {
  // Las verificaciones seguidas se agrupan en una sola lista "Verificación" (M12).
  const bloques: Array<{ tipo: "verificaciones"; campos: CampoPlantillaDTO[] } | { tipo: "campo"; campo: CampoPlantillaDTO }> = [];
  for (const c of campos) {
    const ultimo = bloques[bloques.length - 1];
    if (c.tipo === "verificacion") {
      if (ultimo?.tipo === "verificaciones") ultimo.campos.push(c);
      else bloques.push({ tipo: "verificaciones", campos: [c] });
    } else if (c.tipo !== "foto") {
      bloques.push({ tipo: "campo", campo: c });
    }
  }

  return (
    <>
      {bloques.map((b, i) =>
        b.tipo === "verificaciones" ? (
          <SeccionLista key={`v${i}`} titulo="Verificación" accesorio={`${b.campos.length} ${b.campos.length === 1 ? "ítem" : "ítems"}`}>
            <Lista>
              {b.campos.map((c) => (
                <CeldaVerificacion key={c.clave} name={c.clave} item={c.etiqueta} valor={(respuestas[c.clave] as "si" | "no" | undefined) ?? null} onCambio={(v) => onCambio(c.clave, v)} />
              ))}
            </Lista>
          </SeccionLista>
        ) : (
          <CampoGeneral
            key={b.campo.clave}
            campo={b.campo}
            valor={respuestas[b.campo.clave]}
            onCambio={(v) => onCambio(b.campo.clave, v)}
            personas={personas}
            checklist={checklists[b.campo.clave] ?? {}}
            onChecklist={(p, item, v) => onChecklist(b.campo.clave, p, item, v)}
          />
        ),
      )}
    </>
  );
}

function CampoGeneral({
  campo,
  valor,
  onCambio,
  personas,
  checklist,
  onChecklist,
}: {
  campo: CampoPlantillaDTO;
  valor: unknown;
  onCambio: (v: unknown) => void;
  personas: ContextoFormularioTareaDTO["personasActivas"];
  checklist: Checklist;
  onChecklist: (personaId: string, item: string, v: "si" | "no") => void;
}) {
  const id = useId();
  const texto = typeof valor === "string" ? valor : "";
  const etiquetaOpcional = campo.requerido ? undefined : "Opcional";

  switch (campo.tipo) {
    case "numero":
      return <CampoMedicion campo={campo} etiqueta={campo.etiqueta} equipo={null} valor={valor} onCambio={onCambio} />;
    case "opcion":
      return (
        <Lista>
          <label htmlFor={id} className="relative flex min-h-[52px] items-center gap-3 py-2 pr-3 pl-4">
            <span className="max-w-[50%] shrink-0 text-body">{campo.etiqueta}</span>
            <span className="flex min-w-0 flex-1 items-center justify-end gap-1 text-body text-fg-secondary">
              <select id={id} value={texto} onChange={(e) => onCambio(e.target.value)} className="min-w-0 flex-1 appearance-none truncate bg-transparent text-right outline-none" style={{ textAlignLast: "right" }}>
                <option value="" disabled>
                  Elegir
                </option>
                {(campo.opciones ?? []).map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
              <Icono nombre="chevron-right" tamano={16} className="shrink-0 text-fg-tertiary" />
            </span>
          </label>
        </Lista>
      );
    case "fecha":
      return (
        <Lista>
          <label htmlFor={id} className="flex min-h-[52px] items-center justify-between gap-3 px-4">
            <span className="text-body">{campo.etiqueta}</span>
            <input id={id} type="date" value={texto} onChange={(e) => onCambio(e.target.value)} className="bg-transparent text-right text-body text-fg-secondary outline-none" />
          </label>
        </Lista>
      );
    case "texto":
      return campo.multilinea ? (
        <SeccionLista titulo={campo.etiqueta} accesorio={etiquetaOpcional}>
          <textarea
            aria-label={campo.etiqueta}
            value={texto}
            onChange={(e) => onCambio(e.target.value)}
            rows={3}
            placeholder={campo.ayuda ?? "Escribe aquí"}
            className="w-full resize-none rounded-lg bg-surface px-4 py-3 text-body outline-none placeholder:text-fg-tertiary focus:outline-2 focus:outline-brand"
          />
        </SeccionLista>
      ) : (
        <Lista>
          <label htmlFor={id} className="flex min-h-[52px] items-center justify-between gap-3 px-4">
            <span className="shrink-0 text-body">{campo.etiqueta}</span>
            <input id={id} value={texto} onChange={(e) => onCambio(e.target.value)} placeholder={campo.requerido ? "Obligatorio" : "Opcional"} className="min-w-0 flex-1 bg-transparent text-right text-body text-fg-secondary outline-none placeholder:text-fg-tertiary" />
          </label>
        </Lista>
      );
    case "persona_checklist":
      return (
        <SeccionLista titulo={campo.etiqueta} accesorio={`${personas.length} ${personas.length === 1 ? "persona" : "personas"}`}>
          <div className="flex flex-col gap-3">
            {personas.map((p) => (
              <TarjetaPersona key={p.id} nombre={p.nombre} items={campo.items ?? []} respuestas={checklist[p.id] ?? {}} onCambio={(item, v) => onChecklist(p.id, item, v)} />
            ))}
          </div>
        </SeccionLista>
      );
    default:
      return null;
  }
}

function TarjetaPersona({
  nombre,
  items,
  respuestas,
  onCambio,
}: {
  nombre: string;
  items: readonly { clave: string; etiqueta: string }[];
  respuestas: Record<string, "si" | "no">;
  onCambio: (item: string, v: "si" | "no") => void;
}) {
  const respondidos = items.filter((i) => respuestas[i.clave]).length;
  const algunNo = items.some((i) => respuestas[i.clave] === "no");
  const estado =
    respondidos === 0
      ? { tono: "neutral" as const, texto: "Sin revisar" }
      : algunNo
        ? { tono: "alerta" as const, texto: "No cumple" }
        : respondidos < items.length
          ? { tono: "pendiente" as const, texto: "Incompleto" }
          : { tono: "ok" as const, texto: "Cumple" };
  return (
    <section className="overflow-hidden rounded-lg bg-surface" aria-label={nombre}>
      <div className="flex items-center gap-3 px-4 py-3">
        <Avatar nombre={nombre} />
        <span className="min-w-0 flex-1 truncate text-headline">{nombre}</span>
        <EtiquetaEstado tono={estado.tono}>{estado.texto}</EtiquetaEstado>
      </div>
      <div className="border-t border-line">
        {items.map((i) => (
          <CeldaVerificacion key={i.clave} name={`${nombre}-${i.clave}`} item={i.etiqueta} valor={respuestas[i.clave] ?? null} onCambio={(v) => onCambio(i.clave, v)} />
        ))}
      </div>
    </section>
  );
}

// ── Acción correctiva ───────────────────────────────────────────────────────────────

function AccionCorrectiva({
  motivos,
  valor,
  onCambio,
  fotos,
  onFotos,
}: {
  motivos: Motivo[];
  valor: string;
  onCambio: (v: string) => void;
  fotos: Foto[];
  onFotos: (actualizar: (fotos: Foto[]) => Foto[]) => void;
}) {
  const id = useId();
  const pregunta = motivos.length === 1 ? `¿Qué hiciste con «${motivos[0]!.texto}»?` : "¿Qué hiciste con lo que salió fuera de rango?";
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-surface px-4 py-3.5">
      <label htmlFor={id} className="text-subheadline-strong text-fg-secondary">
        {pregunta}
      </label>
      {motivos.length > 1 ? (
        <ul className="flex flex-col gap-1">
          {motivos.map((m) => (
            <li key={m.id} className="flex items-center gap-1.5 text-footnote text-danger">
              <Icono nombre="alert" tamano={14} />
              {m.texto}
            </li>
          ))}
        </ul>
      ) : null}
      <textarea
        id={id}
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        rows={3}
        placeholder="Ej. Regulé el termostato a 3 °C y pasé los lácteos a la Cámara 1. Vuelvo a medir a las 14:00."
        className="w-full resize-none bg-transparent text-body outline-none placeholder:text-fg-tertiary"
      />
      <SelectorFotos tipo="ACCION_CORRECTIVA" fotos={fotos} onCambio={onFotos} ayuda="Opcional: una foto de cómo quedó." />
    </div>
  );
}

// ── Firma (versión básica; E1-16 agrega estados de sin señal y bloqueo) ──────────────

function HojaFirma({
  abierta,
  onCerrar,
  titulo,
  icono,
  referencia,
  resumen,
  onFirmar,
}: {
  abierta: boolean;
  onCerrar: () => void;
  titulo: string;
  icono: string;
  referencia: string;
  resumen: { dentro: number; fuera: number; revisadas: number | null; fotos: number };
  onFirmar: (pin: string) => Promise<string | null>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const hora = new Intl.DateTimeFormat("es-PE", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Lima" }).format(new Date());

  async function completar(pin: string) {
    setEnviando(true);
    const mensaje = await onFirmar(pin);
    setEnviando(false);
    if (mensaje) {
      setError(mensaje);
      setIntento((n) => n + 1);
    }
  }

  return (
    <Hoja
      abierta={abierta}
      onCerrar={() => {
        setError(null);
        onCerrar();
      }}
      titulo="Firma electrónica"
    >
      <div className="flex flex-col gap-3 rounded-lg bg-sunken p-4">
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-brand text-on-brand">
            <Icono nombre={iconoSeguro(icono)} tamano={20} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-body">{titulo}</p>
            <p className="text-footnote text-fg-secondary">
              Hoy, {hora} · {referencia}
            </p>
          </div>
        </div>
        <ul className="flex flex-col gap-1.5 border-t border-line pt-3 text-subheadline">
          {resumen.revisadas !== null ? (
            <li className="flex items-center gap-2">
              <Icono nombre="user-check" tamano={16} className="text-ok" />
              {resumen.revisadas} {resumen.revisadas === 1 ? "persona revisada" : "personas revisadas"}
            </li>
          ) : resumen.dentro > 0 ? (
            <li className="flex items-center gap-2">
              <Icono nombre="check" tamano={16} className="text-ok" />
              {resumen.dentro} {resumen.dentro === 1 ? "medición dentro del rango" : "mediciones dentro del rango"}
            </li>
          ) : null}
          {resumen.fuera > 0 ? (
            <li className="flex items-center gap-2">
              <Icono nombre="shield" tamano={16} className="text-warn" />
              {resumen.fuera} fuera de rango, con acción correctiva
            </li>
          ) : null}
          {resumen.fotos > 0 ? (
            <li className="flex items-center gap-2">
              <Icono nombre="camera" tamano={16} className="text-fg-secondary" />
              {resumen.fotos} {resumen.fotos === 1 ? "foto adjunta" : "fotos adjuntas"}
            </li>
          ) : null}
        </ul>
      </div>
      <TecladoPin key={intento} error={Boolean(error)} mensajeError={error ?? undefined} deshabilitado={enviando} onCompletar={completar} />
      <p className="flex gap-2 text-footnote text-fg-secondary">
        <Icono nombre="lock" tamano={14} className="mt-0.5 shrink-0" />
        Al firmar, el registro queda sellado con fecha, hora y huella SHA-256 y ya no se puede editar. Firma electrónica según Ley 27269.
      </p>
    </Hoja>
  );
}

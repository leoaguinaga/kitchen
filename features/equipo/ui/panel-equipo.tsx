"use client";

import { useMemo, useState, useTransition } from "react";
import type { Rol } from "@/shared/kernel";
import { Avatar, Boton, BotonIcono, CampoSuelto, ControlSegmentado, Dialogo, EtiquetaEstado, Icono, cn, type NombreIcono } from "@/shared/ui";
import { cambiarEstadoPersonaAction, crearPersonaAction, restablecerAccesoAction } from "../api/actions";
import type { PersonaDTO } from "../api/tipos";
import { NOMBRE_ROL, TONO_ROL, estadoPin, generarContrasenaTemporal, puedeGestionar, ultimoIngreso } from "./utiles";

type Props = {
  personas: PersonaDTO[];
  rolActual: Rol;
  usuarioId: string;
};

type Credenciales = { titulo: string; nombre: string; dni: string | null; contrasena: string };

/** W6 · Equipo: personas de la empresa a la izquierda y "Agregar persona" a la derecha. W10 se abre desde "…". */
export function PanelEquipo({ personas, rolActual, usuarioId }: Props) {
  const [busqueda, setBusqueda] = useState("");
  const [acceso, setAcceso] = useState<PersonaDTO | null>(null);
  const [credenciales, setCredenciales] = useState<Credenciales | null>(null);

  const visibles = useMemo(() => {
    const q = normalizar(busqueda);
    if (!q) return personas;
    return personas.filter((p) => normalizar(`${p.nombre} ${p.dni ?? ""} ${p.email}`).includes(q));
  }, [personas, busqueda]);

  const activas = personas.filter((p) => p.activo).length;

  return (
    <div className="flex flex-col gap-4 px-4 lg:px-0">
      <header className="flex flex-wrap items-start justify-between gap-3 pt-1">
        <div>
          <h1 className="text-large-title">Equipo</h1>
          <p className="text-subheadline text-fg-secondary">
            {activas} {activas === 1 ? "persona activa" : "personas activas"} · usuarios ilimitados en tu plan
          </p>
        </div>
        <label className="flex h-9 w-full items-center gap-2 rounded-sm bg-sunken px-3 text-fg-tertiary sm:w-60">
          <Icono nombre="search" tamano={16} />
          <span className="sr-only">Buscar persona</span>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar persona"
            className="min-w-0 flex-1 bg-transparent text-subheadline text-fg outline-none placeholder:text-fg-tertiary"
          />
        </label>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="overflow-x-auto rounded-lg bg-surface">
          <table className="w-full min-w-[680px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line text-footnote text-fg-secondary">
                <th scope="col" className="py-3 pr-3 pl-4 font-normal">Persona</th>
                <th scope="col" className="px-3 py-3 font-normal">Rol</th>
                <th scope="col" className="px-3 py-3 font-normal">DNI</th>
                <th scope="col" className="px-3 py-3 font-normal">PIN de firma</th>
                <th scope="col" className="px-3 py-3 font-normal">Último ingreso</th>
                <th scope="col" className="w-12 py-3 pr-3"><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((p) => {
                const pin = estadoPin(p);
                const esYo = p.id === usuarioId;
                const gestionable = !esYo && puedeGestionar(rolActual, p.rol);
                return (
                  <tr key={p.id} className={cn("border-b border-line last:border-b-0", !p.activo && "text-fg-tertiary")}>
                    <td className="py-2.5 pr-3 pl-4">
                      <div className="flex items-center gap-3">
                        <span className={cn(!p.activo && "opacity-50")}>
                          <Avatar nombre={p.nombre} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-body">
                            {p.nombre}
                            {esYo ? <span className="text-fg-tertiary"> (tú)</span> : null}
                          </p>
                          {p.activo && p.primerIngresoPendiente ? <p className="text-footnote text-fg-secondary">Aún no hace su primer ingreso</p> : null}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <EtiquetaEstado tono={p.activo ? TONO_ROL[p.rol] : "neutral"}>{NOMBRE_ROL[p.rol]}</EtiquetaEstado>
                    </td>
                    <td className="px-3 py-2.5 text-body tabular-nums">{p.dni ?? "—"}</td>
                    <td className="px-3 py-2.5">
                      <EtiquetaEstado tono={pin.tono}>{pin.texto}</EtiquetaEstado>
                    </td>
                    <td className="px-3 py-2.5 text-body text-fg-secondary">{ultimoIngreso(p.ultimoIngresoEn)}</td>
                    <td className="py-2.5 pr-3 text-right">
                      {gestionable ? (
                        <BotonIcono icono="more" etiqueta={`Acceso de ${p.nombre}`} tamano={30} onClick={() => setAcceso(p)} />
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {visibles.length === 0 ? (
            <p className="px-4 py-10 text-center text-subheadline text-fg-secondary">
              {personas.length === 0 ? "Aún no hay personas. Agrega la primera a la derecha." : `Nadie coincide con «${busqueda}».`}
            </p>
          ) : null}
        </div>

        <FormularioPersona rolActual={rolActual} onCreada={setCredenciales} />
      </div>

      <DialogoAcceso
        persona={acceso}
        rolActual={rolActual}
        onCerrar={() => setAcceso(null)}
        onContrasena={(c) => {
          setAcceso(null);
          setCredenciales(c);
        }}
      />
      <DialogoCredenciales credenciales={credenciales} onCerrar={() => setCredenciales(null)} />
    </div>
  );
}

function FormularioPersona({ rolActual, onCreada }: { rolActual: Rol; onCreada: (c: Credenciales) => void }) {
  const [nombre, setNombre] = useState("");
  const [dni, setDni] = useState("");
  const [email, setEmail] = useState("");
  const [rol, setRol] = useState<Rol>("OPERARIO");
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  const opcionesRol = (
    [
      { valor: "OPERARIO", etiqueta: "Operario" },
      { valor: "SUPERVISOR", etiqueta: "Supervisor" },
      { valor: "DUENO", etiqueta: "Dueño" },
    ] as const
  ).filter((o) => puedeGestionar(rolActual, o.valor));

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const contrasenaTemporal = generarContrasenaTemporal();
    iniciar(async () => {
      const r = await crearPersonaAction({ nombre, dni, email: email || undefined, rol, contrasenaTemporal });
      if (!r.ok) return setError(r.mensaje);
      onCreada({ titulo: "Usuario creado", nombre: r.data.nombre, dni: r.data.dni, contrasena: contrasenaTemporal });
      setNombre("");
      setDni("");
      setEmail("");
      setRol("OPERARIO");
    });
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4 rounded-lg bg-surface p-5">
      <h2 className="flex items-center gap-2 text-headline">
        <Icono nombre="plus" tamano={20} className="text-brand" />
        Agregar persona
      </h2>
      <CampoSuelto sobre="hundido" id="p-nombre" etiqueta="Nombre completo" placeholder="Ej. Pedro Salazar" autoComplete="off" required minLength={2} value={nombre} onChange={(e) => setNombre(e.target.value)} />
      <CampoSuelto
        sobre="hundido"
        id="p-dni"
        etiqueta="DNI"
        placeholder="8 dígitos"
        inputMode="numeric"
        autoComplete="off"
        required
        pattern="[0-9A-Za-z]{6,15}"
        title="Entre 6 y 15 caracteres, sin espacios."
        value={dni}
        onChange={(e) => setDni(e.target.value.trim())}
      />
      <CampoSuelto sobre="hundido" id="p-email" etiqueta="Correo (opcional)" type="email" placeholder="Para ingresar también con correo" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
      {opcionesRol.length > 1 ? <ControlSegmentado etiqueta="Rol" opciones={opcionesRol} valor={rol} onCambiar={setRol} /> : null}
      {error ? (
        <p role="alert" className="text-footnote text-danger">
          {error}
        </p>
      ) : null}
      <Boton type="submit" completo disabled={enviando}>
        {enviando ? "Creando…" : "Crear usuario"}
      </Boton>
      <p className="flex gap-2 text-footnote text-fg-secondary">
        <Icono nombre="lock" tamano={14} className="mt-0.5 shrink-0" />
        Se genera una contraseña temporal. En su primer ingreso, la persona crea su PIN de firma: nadie más lo conoce, ni el dueño.
      </p>
    </form>
  );
}

type Opcion = "contrasena" | "pin" | "desbloquear" | "desactivar" | "reactivar";

const OPCIONES: Record<Opcion, { icono: NombreIcono; titulo: string; texto: string; boton: string; peligro?: boolean }> = {
  contrasena: { icono: "lock", titulo: "Contraseña", texto: "Le damos una temporal nueva. Su PIN no cambia.", boton: "Restablecer contraseña" },
  pin: { icono: "pen", titulo: "PIN de firma", texto: "Su PIN actual deja de servir. Crea uno nuevo al ingresar.", boton: "Restablecer PIN" },
  desbloquear: { icono: "unlock", titulo: "Desbloquear PIN", texto: "Se bloqueó por intentos fallidos. Puede volver a firmar con su PIN de siempre.", boton: "Desbloquear PIN" },
  desactivar: { icono: "x", titulo: "Desactivar usuario", texto: "Ya no puede ingresar. Sus registros se conservan.", boton: "Desactivar usuario", peligro: true },
  reactivar: { icono: "user-check", titulo: "Reactivar usuario", texto: "Vuelve a ingresar con su contraseña y su PIN.", boton: "Reactivar usuario" },
};

function opcionesPara(p: PersonaDTO, rolActual: Rol): Opcion[] {
  if (!p.activo) return rolActual === "DUENO" ? ["reactivar"] : [];
  const lista: Opcion[] = ["contrasena"];
  if (p.tienePin) lista.push("pin");
  if (estadoPin(p).texto === "Bloqueado") lista.unshift("desbloquear");
  if (rolActual === "DUENO") lista.push("desactivar");
  return lista;
}

function DialogoAcceso({
  persona,
  rolActual,
  onCerrar,
  onContrasena,
}: {
  persona: PersonaDTO | null;
  rolActual: Rol;
  onCerrar: () => void;
  onContrasena: (c: Credenciales) => void;
}) {
  // Se recuerda la última persona para que el contenido no desaparezca mientras el diálogo se cierra.
  const [ultima, setUltima] = useState<PersonaDTO | null>(persona);
  const [elegida, setElegida] = useState<Opcion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  if (persona && persona !== ultima) {
    setUltima(persona);
    setElegida(opcionesPara(persona, rolActual)[0] ?? null);
    setError(null);
  }

  const p = persona ?? ultima;
  const opciones = p ? opcionesPara(p, rolActual) : [];
  const actual = elegida ? OPCIONES[elegida] : null;

  function confirmar() {
    if (!p || !elegida) return;
    setError(null);
    iniciar(async () => {
      if (elegida === "desactivar" || elegida === "reactivar") {
        const r = await cambiarEstadoPersonaAction({ personaId: p.id, activo: elegida === "reactivar" });
        if (!r.ok) return setError(r.mensaje);
        return onCerrar();
      }
      const contrasena = elegida === "contrasena" ? generarContrasenaTemporal() : undefined;
      const r = await restablecerAccesoAction({
        personaId: p.id,
        nuevaContrasenaTemporal: contrasena,
        reiniciarPin: elegida === "pin",
        desbloquearPin: elegida === "desbloquear",
      });
      if (!r.ok) return setError(r.mensaje);
      if (contrasena) onContrasena({ titulo: "Contraseña restablecida", nombre: p.nombre, dni: p.dni, contrasena });
      else onCerrar();
    });
  }

  return (
    <Dialogo
      abierto={persona !== null}
      onCerrar={onCerrar}
      titulo="Restablecer acceso"
      subtitulo={p ? [p.nombre, NOMBRE_ROL[p.rol], p.dni ? `DNI ${p.dni}` : null].filter(Boolean).join(" · ") : undefined}
      pie={
        <>
          <Boton estilo="gris" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton estilo={actual?.peligro ? "destructivo" : "relleno"} onClick={confirmar} disabled={!actual || enviando}>
            {enviando ? "Guardando…" : (actual?.boton ?? "Restablecer")}
          </Boton>
        </>
      }
    >
      <fieldset>
        <legend className="sr-only">Qué restablecer</legend>
        {opciones.map((o) => {
          const d = OPCIONES[o];
          return (
            <label key={o} className="relative flex cursor-pointer items-center gap-3 py-3 not-first:border-t not-first:border-line has-focus-visible:outline-2 has-focus-visible:outline-brand">
              <span className={cn("flex size-[30px] shrink-0 items-center justify-center rounded-sm", d.peligro ? "bg-danger-soft text-danger" : "bg-brand-soft text-brand")}>
                <Icono nombre={d.icono} tamano={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block text-callout font-medium", d.peligro && "text-danger")}>{d.titulo}</span>
                <span className="block text-footnote text-fg-secondary">{d.texto}</span>
              </span>
              <input type="radio" name="acceso" value={o} checked={elegida === o} onChange={() => setElegida(o)} className="peer sr-only" />
              <span aria-hidden className="size-[22px] shrink-0 rounded-full border-[1.5px] border-line-strong transition-[border-width,border-color] duration-150 peer-checked:border-[6px] peer-checked:border-brand" />
            </label>
          );
        })}
      </fieldset>
      <div className="flex gap-3 rounded-md bg-info-soft p-4">
        <Icono nombre="shield-check" tamano={20} className="shrink-0 text-info" />
        <div>
          <p className="text-subheadline-strong">Sus registros firmados no cambian</p>
          <p className="text-footnote text-fg-secondary">El cambio queda en la bitácora con tu nombre y la hora, y se cierran las sesiones que tenga abiertas.</p>
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-footnote text-danger">
          {error}
        </p>
      ) : null}
    </Dialogo>
  );
}

function DialogoCredenciales({ credenciales, onCerrar }: { credenciales: Credenciales | null; onCerrar: () => void }) {
  const [ultimas, setUltimas] = useState(credenciales);
  const [copiado, setCopiado] = useState(false);
  if (credenciales && credenciales !== ultimas) {
    setUltimas(credenciales);
    setCopiado(false);
  }
  const c = credenciales ?? ultimas;

  async function copiar() {
    if (!c) return;
    const texto = `Kitchen\nUsuario (DNI): ${c.dni ?? "—"}\nContraseña temporal: ${c.contrasena}`;
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <Dialogo
      abierto={credenciales !== null}
      onCerrar={onCerrar}
      titulo={c?.titulo ?? ""}
      subtitulo={c ? `Entrégale estos datos a ${c.nombre}. Solo se muestran esta vez.` : undefined}
      pie={
        <>
          <Boton estilo="gris" icono={copiado ? "check" : "copy"} onClick={copiar}>
            {copiado ? "Copiado" : "Copiar"}
          </Boton>
          <Boton onClick={onCerrar}>Listo</Boton>
        </>
      }
    >
      {c ? (
        <dl className="flex flex-col gap-3 rounded-md bg-sunken p-4">
          <div>
            <dt className="text-footnote text-fg-secondary">Usuario (DNI)</dt>
            <dd className="text-data-md tabular-nums">{c.dni ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-footnote text-fg-secondary">Contraseña temporal</dt>
            <dd className="font-mono text-data-md tracking-wider select-all">{c.contrasena}</dd>
          </div>
        </dl>
      ) : null}
      <p className="text-footnote text-fg-secondary">Al ingresar, Kitchen le pide crear una contraseña nueva y su PIN de firma.</p>
    </Dialogo>
  );
}

function normalizar(t: string) {
  return t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

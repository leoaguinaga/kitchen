"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { completarPrimerIngresoAction } from "@/features/equipo/api/actions";
import { RUTA_INICIO_APP } from "@/shared/auth/rutas";
import { BarraInferior, Boton, CampoSuelto, Casilla, Icono, Pasos, TecladoPin } from "@/shared/ui";
import { DatosPersonales } from "@/features/equipo/ui/datos-personales";
import { pinDebil } from "@/features/equipo/ui/utiles";

type Props = {
  nombre: string;
  empresa: string;
  dni: string | null;
  /** Si ya tiene PIN (p. ej. solo se le restableció la contraseña), el paso del PIN se omite y conserva el suyo. */
  tienePin: boolean;
};

type Paso = "contrasena" | "pin" | "datos";

export function Asistente({ nombre, empresa, dni, tienePin }: Props) {
  const router = useRouter();
  const pasos: Paso[] = tienePin ? ["contrasena", "datos"] : ["contrasena", "pin", "datos"];
  const [indice, setIndice] = useState(0);
  const [contrasena, setContrasena] = useState("");
  const [pin, setPin] = useState<string | undefined>();
  const paso = pasos[indice]!;
  const etiqueta = `Paso ${indice + 1} de ${pasos.length}`;
  const siguiente = () => setIndice((i) => Math.min(i + 1, pasos.length - 1));

  return (
    <>
      <div className="flex h-12 items-center px-2 pt-[env(safe-area-inset-top)]">
        {indice > 0 ? (
          <button
            type="button"
            onClick={() => setIndice((i) => Math.max(i - 1, 0))}
            className="flex items-center gap-0.5 py-2 pr-2 text-body text-brand transition-opacity duration-150 active:opacity-50"
          >
            <Icono nombre="chevron-left" /> Atrás
          </button>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-5 px-4 pt-1 pb-40">
        <Pasos actual={indice + 1} total={pasos.length} />
        {paso === "contrasena" ? (
          <PasoContrasena
            etiqueta={etiqueta}
            nombre={nombre}
            empresa={empresa}
            dni={dni}
            inicial={contrasena}
            onListo={(c) => {
              setContrasena(c);
              siguiente();
            }}
          />
        ) : paso === "pin" ? (
          <PasoPin
            etiqueta={etiqueta}
            onListo={(p) => {
              setPin(p);
              siguiente();
            }}
          />
        ) : (
          <PasoDatos
            etiqueta={etiqueta}
            empresa={empresa}
            onAceptar={async () => {
              const r = await completarPrimerIngresoAction({ nuevaContrasena: contrasena, pin: tienePin ? undefined : pin, aceptaDatosPersonales: true });
              if (!r.ok) return r.mensaje;
              router.replace(RUTA_INICIO_APP);
              router.refresh();
              return null;
            }}
          />
        )}
      </div>
    </>
  );
}

function Encabezado({ antetitulo, titulo, texto, grande }: { antetitulo: string; titulo: string; texto: string; grande?: boolean }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-subheadline-strong text-fg-secondary uppercase">{antetitulo}</p>
      <h1 className={grande ? "text-large-title" : "text-title-1"}>{titulo}</h1>
      <p className="text-subheadline text-fg-secondary">{texto}</p>
    </div>
  );
}

function PasoContrasena({ etiqueta, nombre, empresa, dni, inicial, onListo }: { etiqueta: string; nombre: string; empresa: string; dni: string | null; inicial: string; onListo: (c: string) => void }) {
  const [mostrar, setMostrar] = useState(false);
  const [errores, setErrores] = useState<{ nueva?: string; repetida?: string }>({});

  function continuar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    const nueva = String(datos.get("nueva") ?? "");
    const repetida = String(datos.get("repetida") ?? "");
    const err: typeof errores = {};
    if (nueva.length < 8) err.nueva = "Debe tener al menos 8 caracteres.";
    else if (dni && nueva.includes(dni)) err.nueva = "No uses tu DNI en la contraseña.";
    if (!err.nueva && nueva !== repetida) err.repetida = "Las contraseñas no coinciden.";
    setErrores(err);
    if (!err.nueva && !err.repetida) onListo(nueva);
  }

  return (
    <form id="form-contrasena" onSubmit={continuar} className="flex flex-col gap-5" noValidate>
      <span className="flex size-11 items-center justify-center rounded-md bg-brand-soft text-brand">
        <Icono nombre="lock" />
      </span>
      <Encabezado
        antetitulo={`${etiqueta} · ${empresa}`}
        titulo={`Hola, ${nombre}`}
        texto="Tu empresa creó tu usuario con una contraseña temporal. Crea una nueva que solo tú conozcas."
        grande
      />
      {/* Campo oculto para que el gestor de contraseñas asocie la nueva clave con el usuario. */}
      <input type="text" name="usuario" autoComplete="username" defaultValue={dni ?? ""} className="hidden" readOnly />
      <CampoSuelto
        id="nueva"
        name="nueva"
        etiqueta="Nueva contraseña"
        type={mostrar ? "text" : "password"}
        autoComplete="new-password"
        defaultValue={inicial}
        error={errores.nueva}
        autoFocus
        accesorio={
          <button type="button" onClick={() => setMostrar((m) => !m)} className="text-body text-fg-secondary" aria-pressed={mostrar}>
            {mostrar ? "Ocultar" : "Mostrar"}
          </button>
        }
      />
      <CampoSuelto
        id="repetida"
        name="repetida"
        etiqueta="Repite la contraseña"
        type={mostrar ? "text" : "password"}
        autoComplete="new-password"
        defaultValue={inicial}
        error={errores.repetida}
      />
      <p className="-mt-2 px-1 text-footnote text-fg-secondary">Mínimo 8 caracteres. No uses tu DNI ni tu fecha de nacimiento.</p>
      <BarraInferior>
        <Boton type="submit" form="form-contrasena" completo>
          Continuar
        </Boton>
      </BarraInferior>
    </form>
  );
}

function PasoPin({ etiqueta, onListo }: { etiqueta: string; onListo: (pin: string) => void }) {
  const [primero, setPrimero] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  function reiniciar(mensaje: string) {
    setAviso(mensaje);
    setPrimero(null);
    setTimeout(() => setIntento((n) => n + 1), 600);
  }

  return (
    <div className="flex flex-col gap-6">
      <Encabezado
        antetitulo={etiqueta}
        titulo="Crea tu PIN de firma"
        texto="Con estos 4 números firmas cada registro. Es solo tuyo: nadie más puede firmar por ti."
      />
      <TecladoPin
        key={intento}
        error={Boolean(aviso) && primero === null}
        mensajeError={aviso ?? undefined}
        instruccion={primero ? "Ahora repítelo para confirmar" : "Elige 4 números"}
        onCompletar={(p) => {
          if (!primero) {
            if (pinDebil(p)) return reiniciar("Ese PIN es muy fácil de adivinar. Elige otro.");
            setAviso(null);
            setPrimero(p);
            setIntento((n) => n + 1);
            return;
          }
          if (p !== primero) return reiniciar("Los PIN no coinciden. Empieza de nuevo.");
          onListo(p);
        }}
      />
      <p className="flex gap-2 text-footnote text-fg-secondary">
        <Icono nombre="shield" tamano={14} className="mt-0.5 shrink-0" />
        Evita 1234, 0000 o tu año de nacimiento. Si lo olvidas, tu supervisora lo restablece y creas uno nuevo.
      </p>
    </div>
  );
}


function PasoDatos({ etiqueta, empresa, onAceptar }: { etiqueta: string; empresa: string; onAceptar: () => Promise<string | null> }) {
  const [acepta, setAcepta] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function empezar() {
    setEnviando(true);
    setError(null);
    const mensaje = await onAceptar();
    if (mensaje) {
      setError(mensaje);
      setEnviando(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Encabezado antetitulo={etiqueta} titulo="Tus datos personales" texto={`${empresa} usa Kitchen para sus registros sanitarios. Esto es lo que se guarda sobre ti.`} />
      <DatosPersonales />
      <BarraInferior>
        {error ? (
          <p role="alert" className="rounded-md bg-danger-soft px-3.5 py-2.5 text-subheadline text-danger">
            {error}
          </p>
        ) : null}
        <Casilla id="acepta" checked={acepta} onChange={(e) => setAcepta(e.target.checked)}>
          Leí y acepto el tratamiento de mis datos.
        </Casilla>
        <Boton completo disabled={!acepta || enviando} onClick={empezar}>
          {enviando ? "Guardando…" : "Empezar a usar Kitchen"}
        </Boton>
      </BarraInferior>
    </div>
  );
}

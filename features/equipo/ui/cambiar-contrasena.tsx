"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { authClient } from "@/shared/auth/client";
import { Boton, CampoSuelto } from "@/shared/ui";

type Errores = { actual?: string; nueva?: string; repetida?: string; general?: string };

/** Cambiar contraseña desde Perfil. Cierra las demás sesiones: si alguien más la sabía, queda fuera. */
export function CambiarContrasena({ dni }: { dni: string | null }) {
  const router = useRouter();
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [repetida, setRepetida] = useState("");
  const [mostrar, setMostrar] = useState(false);
  const [errores, setErrores] = useState<Errores>({});
  const [listo, setListo] = useState(false);
  const [enviando, iniciar] = useTransition();

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const err: Errores = {};
    if (nueva.length < 8) err.nueva = "Debe tener al menos 8 caracteres.";
    else if (dni && nueva.includes(dni)) err.nueva = "No uses tu DNI.";
    else if (nueva === actual) err.nueva = "Es la misma que ya tienes.";
    if (!err.nueva && nueva !== repetida) err.repetida = "No coinciden.";
    setErrores(err);
    if (Object.keys(err).length) return;

    iniciar(async () => {
      const r = await authClient.changePassword({ currentPassword: actual, newPassword: nueva, revokeOtherSessions: true });
      if (r.error) {
        const codigo = r.error.code ?? "";
        if (codigo === "INVALID_PASSWORD" || r.error.status === 400) return setErrores({ actual: "No es tu contraseña actual." });
        if (r.error.status === 429) return setErrores({ general: "Demasiados intentos. Espera un minuto." });
        return setErrores({ general: "No se pudo cambiar. Revisa tu conexión e inténtalo otra vez." });
      }
      setListo(true);
      setTimeout(() => router.replace("/perfil"), 1200);
    });
  }

  const accesorio = (
    <button type="button" onClick={() => setMostrar((m) => !m)} className="text-body text-fg-secondary">
      {mostrar ? "Ocultar" : "Mostrar"}
    </button>
  );

  if (listo) {
    return (
      <div className="flex flex-col gap-1 rounded-lg bg-ok-soft p-4" role="status">
        <p className="text-headline text-ok">Contraseña cambiada</p>
        <p className="text-subheadline text-fg-secondary">Cerramos tu sesión en los demás equipos.</p>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-5" noValidate>
      {/* Para que el gestor de contraseñas sepa de qué cuenta es. */}
      <input type="text" name="username" autoComplete="username" value={dni ?? ""} readOnly hidden />
      <CampoSuelto id="c-actual" etiqueta="Contraseña actual" type={mostrar ? "text" : "password"} autoComplete="current-password" value={actual} onChange={(e) => setActual(e.target.value)} error={errores.actual} required />
      <CampoSuelto
        id="c-nueva"
        etiqueta="Nueva contraseña"
        type={mostrar ? "text" : "password"}
        autoComplete="new-password"
        value={nueva}
        onChange={(e) => setNueva(e.target.value)}
        error={errores.nueva}
        ayuda="Mínimo 8 caracteres. No uses tu DNI ni tu fecha de nacimiento."
        accesorio={accesorio}
        required
      />
      <CampoSuelto id="c-repetida" etiqueta="Repite la nueva" type={mostrar ? "text" : "password"} autoComplete="new-password" value={repetida} onChange={(e) => setRepetida(e.target.value)} error={errores.repetida} required />
      {errores.general ? (
        <p role="alert" className="rounded-md bg-danger-soft px-3.5 py-2.5 text-subheadline text-danger">
          {errores.general}
        </p>
      ) : null}
      <Boton type="submit" completo disabled={enviando || !actual || !nueva || !repetida}>
        {enviando ? "Guardando…" : "Cambiar contraseña"}
      </Boton>
      <p className="text-footnote text-fg-secondary">Al cambiarla, se cierra tu sesión en los demás celulares y computadoras.</p>
    </form>
  );
}

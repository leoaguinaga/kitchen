"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/shared/auth/client";
import { RUTA_INICIO_APP } from "@/shared/auth/rutas";
import { Boton, CampoTexto, GrupoCampos, Interruptor } from "@/shared/ui";

/** Solo rutas internas: evita que ?siguiente= mande a otro sitio. */
function destinoSeguro(): string {
  const siguiente = new URLSearchParams(window.location.search).get("siguiente");
  return siguiente && siguiente.startsWith("/") && !siguiente.startsWith("//") ? siguiente : RUTA_INICIO_APP;
}

function mensajeDeError(error: { status?: number; code?: string }): string {
  if (error.code === "INVALID_USERNAME_OR_PASSWORD" || error.code === "INVALID_EMAIL_OR_PASSWORD" || error.status === 401)
    return "El DNI, el correo o la contraseña no coinciden.";
  if (error.code === "BANNED_USER") return "Tu usuario está desactivado. Habla con tu supervisora.";
  if (error.status === 429) return "Demasiados intentos. Espera un minuto y vuelve a probar.";
  if (!error.status) return "No pudimos conectarnos. Revisa tu señal e inténtalo de nuevo.";
  return "No pudimos iniciar sesión. Inténtalo de nuevo en un momento.";
}

export function FormularioIngreso() {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function ingresar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    const usuario = String(datos.get("usuario") ?? "").trim();
    const password = String(datos.get("password") ?? "");
    // En el celular (L1) el interruptor está oculto pero marcado: la sesión se mantiene.
    const rememberMe = datos.get("mantener") !== null;

    setEnviando(true);
    setError(null);
    const { error } = usuario.includes("@")
      ? await authClient.signIn.email({ email: usuario.toLowerCase(), password, rememberMe })
      : await authClient.signIn.username({ username: usuario, password, rememberMe });

    if (error) {
      setEnviando(false);
      setError(mensajeDeError(error));
      return;
    }
    router.replace(destinoSeguro());
    router.refresh();
  }

  return (
    <form onSubmit={ingresar} className="flex flex-col gap-4">
      <GrupoCampos className="lg:bg-sunken">
        <CampoTexto
          id="usuario"
          name="usuario"
          etiqueta="DNI o correo"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
          required
          invalido={Boolean(error)}
        />
        <CampoTexto
          id="password"
          name="password"
          type="password"
          etiqueta="Contraseña"
          autoComplete="current-password"
          enterKeyHint="go"
          required
          invalido={Boolean(error)}
        />
      </GrupoCampos>

      <div className="hidden lg:block">
        <Interruptor id="mantener" name="mantener" etiqueta="Mantener sesión en este equipo" defaultChecked />
      </div>

      {error ? (
        <p role="alert" className="rounded-md bg-danger-soft px-3.5 py-2.5 text-subheadline text-danger">
          {error}
        </p>
      ) : null}

      <Boton type="submit" completo disabled={enviando}>
        {enviando ? "Ingresando…" : "Ingresar"}
      </Boton>

      <p className="text-center text-footnote text-fg-secondary">
        ¿Olvidaste tu contraseña? <span className="lg:hidden">Pídele a tu supervisora que la restablezca.</span>
        <span className="hidden lg:inline">Pídele a tu supervisora o al administrador que la restablezca.</span>
      </p>
    </form>
  );
}

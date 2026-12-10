"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { authClient } from "@/shared/auth/client";
import { RUTA_INGRESAR } from "@/shared/auth/rutas";
import { Hoja, Icono, cn, separadorCelda, type NombreIcono } from "@/shared/ui";
import type { PerfilActualDTO } from "../api/tipos";
import { DatosPersonales } from "./datos-personales";
import { NOMBRE_ROL, fechaCorta } from "./utiles";

/** M20 · Perfil: quién soy, seguridad (PIN y contraseña), mis datos personales y cerrar sesión. */
export function Perfil({ perfil }: { perfil: PerfilActualDTO }) {
  const router = useRouter();
  const [verDatos, setVerDatos] = useState(false);
  const [saliendo, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function cerrarSesion() {
    setError(null);
    iniciar(async () => {
      const r = await authClient.signOut();
      if (r.error) return setError("No se pudo cerrar la sesión. Revisa tu conexión e inténtalo otra vez.");
      router.replace(RUTA_INGRESAR);
      router.refresh();
    });
  }

  const iniciales = perfil.nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");

  return (
    <div className="flex flex-col gap-6 px-4 pb-4 lg:px-0">
      <header className="flex flex-col items-center gap-1 pt-2 text-center">
        <span aria-hidden className="mb-2 flex size-20 items-center justify-center rounded-full bg-brand-soft text-title-2 text-brand">
          {iniciales}
        </span>
        <h1 className="text-title-2">{perfil.nombre}</h1>
        <p className="text-subheadline text-fg-secondary">
          {NOMBRE_ROL[perfil.rol]} · {perfil.empresaNombre}
        </p>
        {perfil.dni ? <p className="text-footnote text-fg-tertiary tabular-nums">DNI {perfil.dni}</p> : null}
      </header>

      <Seccion titulo="Seguridad">
        <Celda href="/perfil/pin" icono="pen" titulo={perfil.tienePin ? "Cambiar PIN de firma" : "Crear PIN de firma"} />
        <Celda href="/perfil/contrasena" icono="lock" titulo="Cambiar contraseña" />
      </Seccion>

      <Seccion titulo="Ayuda">
        <Celda
          icono="shield-check"
          titulo="Mis datos personales (Ley 29733)"
          detalle={perfil.consentimientoDatosEn ? `Aceptaste el ${fechaCorta(perfil.consentimientoDatosEn)}` : undefined}
          onClick={() => setVerDatos(true)}
        />
      </Seccion>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={cerrarSesion}
          disabled={saliendo}
          className="flex min-h-11 items-center gap-3 rounded-lg bg-surface px-4 py-3 text-left text-body text-danger transition-opacity duration-150 active:opacity-60 disabled:opacity-40"
        >
          <Icono nombre="log-out" tamano={20} />
          {saliendo ? "Cerrando sesión…" : "Cerrar sesión"}
        </button>
        {error ? (
          <p role="alert" className="px-1 text-footnote text-danger">
            {error}
          </p>
        ) : null}
      </div>

      <Hoja abierta={verDatos} onCerrar={() => setVerDatos(false)} titulo="Mis datos personales">
        <div className="flex flex-col gap-5 rounded-lg bg-canvas p-3">
          <DatosPersonales />
          {perfil.consentimientoDatosEn ? (
            <p className="px-1 text-footnote text-fg-secondary">
              Aceptaste el tratamiento de tus datos el {fechaCorta(perfil.consentimientoDatosEn)} para {perfil.empresaNombre}{perfil.empresaNombre.endsWith(".") ? "" : "."}
            </p>
          ) : null}
        </div>
      </Hoja>
    </div>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-title-3">{titulo}</h2>
      <div className="overflow-hidden rounded-lg bg-surface">{children}</div>
    </section>
  );
}

type PropsCelda = { icono: NombreIcono; titulo: string; detalle?: string } & ({ href: string; onClick?: undefined } | { href?: undefined; onClick: () => void });

function Celda({ icono, titulo, detalle, href, onClick }: PropsCelda) {
  const clases = cn(
    separadorCelda("icono"),
    "flex min-h-[52px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-150 active:bg-sunken",
  );
  const contenido = (
    <>
      <span className="flex size-[30px] shrink-0 items-center justify-center rounded-sm bg-brand-soft text-brand">
        <Icono nombre={icono} tamano={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-body">{titulo}</span>
        {detalle ? <span className="block text-footnote text-fg-secondary">{detalle}</span> : null}
      </span>
      <Icono nombre="chevron-right" tamano={18} className="shrink-0 text-fg-tertiary" />
    </>
  );
  return href ? (
    <Link href={href} className={clases}>
      {contenido}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={clases}>
      {contenido}
    </button>
  );
}

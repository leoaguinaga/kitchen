import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Tokens" };

// Muestra de los tokens de Figma para revisarlos en claro y oscuro. Solo existe en desarrollo.

const superficies = [
  ["bg-canvas", "bg/canvas"],
  ["bg-surface", "bg/surface"],
  ["bg-sunken", "bg/sunken"],
] as const;

const marca = [
  ["bg-brand", "text-on-brand", "brand/default"],
  ["bg-brand-hover", "text-on-brand", "brand/hover"],
  ["bg-brand-soft", "text-brand", "brand/soft"],
] as const;

const estados = [
  ["bg-ok-soft", "text-ok", "Cumple", "status/ok"],
  ["bg-warn-soft", "text-warn", "Pendiente", "status/warn"],
  ["bg-danger-soft", "text-danger", "Fuera de rango", "status/danger"],
  ["bg-info-soft", "text-info", "Info", "status/info"],
] as const;

const textos = [
  ["text-large-title", "Large Title", "Hoy"],
  ["text-title-1", "Title 1", "Registros"],
  ["text-title-2", "Title 2", "Cámara de frío 1"],
  ["text-title-3", "Title 3", "Temperaturas"],
  ["text-headline", "Headline", "Recepción de insumos"],
  ["text-body", "Body", "Registra la temperatura antes de las 10:00."],
  ["text-callout", "Callout", "La firma usa la hora del servidor."],
  ["text-subheadline", "Subheadline", "Vence en 25 min"],
  ["text-subheadline-strong", "Subheadline Strong", "3 de 5 hechas"],
  ["text-footnote", "Footnote", "Firmado por Ana Quispe · 09:42"],
  ["text-caption", "Caption", "RM 1020-2010/MINSA"],
  ["text-data-lg tabular-nums", "Data/Grande", "4,2 °C"],
  ["text-data-md tabular-nums", "Data/Mediano", "92 %"],
] as const;

const radios = ["rounded-sm", "rounded-md", "rounded-lg", "rounded-xl", "rounded-full"] as const;

export default function Tokens() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8">
      <header>
        <h1 className="text-large-title">Tokens</h1>
        <p className="text-subheadline text-fg-secondary">
          Copiados de Figma. Cambia el modo del sistema para ver el oscuro.
        </p>
      </header>

      <Seccion titulo="Superficies y bordes">
        <div className="grid grid-cols-3 gap-3">
          {superficies.map(([clase, nombre]) => (
            <div key={clase} className={`${clase} flex h-20 items-end rounded-md border border-line p-3`}>
              <span className="text-caption text-fg-secondary">{nombre}</span>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-md border border-line bg-surface p-3 text-footnote">border/default</div>
          <div className="rounded-md border border-line-strong bg-surface p-3 text-footnote">border/strong</div>
        </div>
      </Seccion>

      <Seccion titulo="Texto">
        <div className="rounded-lg bg-surface p-4">
          <p className="text-headline">text/primary</p>
          <p className="text-subheadline text-fg-secondary">text/secondary</p>
          <p className="text-footnote text-fg-tertiary">text/tertiary</p>
        </div>
      </Seccion>

      <Seccion titulo="Marca">
        <div className="grid grid-cols-3 gap-3">
          {marca.map(([fondo, texto, nombre]) => (
            <div key={nombre} className={`${fondo} ${texto} flex h-14 items-center justify-center rounded-lg text-subheadline-strong`}>
              {nombre}
            </div>
          ))}
        </div>
      </Seccion>

      <Seccion titulo="Estados">
        <div className="flex flex-wrap gap-2">
          {estados.map(([fondo, texto, etiqueta, nombre]) => (
            <span key={nombre} className={`${fondo} ${texto} inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-caption`}>
              <span className="size-1.5 rounded-full bg-current" />
              {etiqueta}
            </span>
          ))}
        </div>
      </Seccion>

      <Seccion titulo="Tipografía">
        <div className="flex flex-col divide-y divide-line rounded-lg bg-surface">
          {textos.map(([clase, nombre, ejemplo]) => (
            <div key={nombre} className="flex items-baseline justify-between gap-4 px-4 py-3">
              <span className={`${clase} min-w-0 truncate`}>{ejemplo}</span>
              <span className="shrink-0 text-caption text-fg-tertiary">{nombre}</span>
            </div>
          ))}
        </div>
      </Seccion>

      <Seccion titulo="Radios y sombras">
        <div className="flex flex-wrap gap-3">
          {radios.map((r) => (
            <div key={r} className={`${r} flex size-16 items-center justify-center border border-line-strong bg-surface text-caption text-fg-secondary`}>
              {r.replace("rounded-", "")}
            </div>
          ))}
        </div>
        <div className="relative h-40 overflow-hidden rounded-lg bg-[linear-gradient(135deg,var(--color-brand-soft),var(--color-info-soft))]">
          <div className="absolute inset-x-6 top-6 h-12 rounded-full border border-line material shadow-tabbar" />
          <div className="absolute inset-x-0 bottom-0 h-14 rounded-t-xl bg-surface shadow-sheet" />
        </div>
      </Seccion>
    </main>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-footnote uppercase text-fg-secondary">{titulo}</h2>
      {children}
    </section>
  );
}

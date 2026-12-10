import { Icono, type NombreIcono, TituloGrande } from "@/shared/ui";

/** Página provisional mientras se construye la pantalla real. Se borra cuando ya no la use nadie. */
export function EnConstruccion({ titulo, icono, etapa }: { titulo: string; icono: NombreIcono; etapa: string }) {
  return (
    <main className="flex flex-col gap-4">
      <TituloGrande titulo={titulo} />
      <div className="mx-4 flex flex-col items-center gap-2 rounded-lg bg-surface px-6 py-10 text-center lg:mx-0">
        <span className="flex size-11 items-center justify-center rounded-md bg-brand-soft text-brand">
          <Icono nombre={icono} />
        </span>
        <p className="text-headline">En construcción</p>
        <p className="text-subheadline text-fg-secondary">Esta pantalla llega en {etapa}.</p>
      </div>
    </main>
  );
}

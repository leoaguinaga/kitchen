import { Icono, type NombreIcono } from "@/shared/ui";

const queSeGuarda: Array<{ icono: NombreIcono; titulo: string; detalle: string }> = [
  { icono: "user-check", titulo: "Nombre y DNI", detalle: "Para identificarte como firmante" },
  { icono: "pen", titulo: "Tus firmas, fotos y horas", detalle: "De cada registro que llenas" },
  { icono: "shield", titulo: "El celular que usas", detalle: "Para validar cada firma" },
];

/** Qué datos se guardan y quién los ve (Ley 29733). Se usa en el primer ingreso (M8) y en Perfil (M20). */
export function DatosPersonales() {
  return (
    <>
      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-title-3">Qué se guarda</h2>
        <ul className="overflow-hidden rounded-lg bg-surface">
          {queSeGuarda.map((f) => (
            <li
              key={f.titulo}
              className="relative flex items-center gap-3 px-4 py-2.5 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-[62px] not-first:before:h-px not-first:before:bg-line not-first:before:content-['']"
            >
              <span className="flex size-[34px] shrink-0 items-center justify-center rounded-[9px] bg-brand-soft text-brand">
                <Icono nombre={f.icono} tamano={19} />
              </span>
              <span className="flex flex-col">
                <span className="text-body">{f.titulo}</span>
                <span className="text-subheadline text-fg-secondary">{f.detalle}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-title-3">Quién lo ve</h2>
        <div className="flex flex-col gap-2 rounded-lg bg-surface px-4 py-3.5">
          <p className="text-callout">
            Solo tu empresa y, si hay una inspección, la autoridad sanitaria (DIGESA, municipalidad). Kitchen no vende ni comparte tus datos.
          </p>
          <p className="text-footnote text-fg-secondary">Puedes pedir acceso, corrección o eliminación de tus datos a tu empleador (Ley 29733).</p>
        </div>
      </section>
    </>
  );
}

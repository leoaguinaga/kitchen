/** Figma: "Indicador". Una cifra grande con su etiqueta y detalle (panel del dueño). */
export function Indicador({ etiqueta, valor, detalle }: { etiqueta: string; valor: React.ReactNode; detalle?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-lg bg-surface px-4 pt-3.5 pb-4">
      <span className="truncate text-subheadline text-fg-secondary">{etiqueta}</span>
      <span className="text-data-lg tabular-nums">{valor}</span>
      {detalle ? <span className="text-footnote text-fg-tertiary">{detalle}</span> : null}
    </div>
  );
}

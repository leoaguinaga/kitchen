/** Barra de avance (tarjeta "Registros de hoy" en M1). */
export function Progreso({ valor, max, etiqueta }: { valor: number; max: number; etiqueta: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (valor / max) * 100)) : 0;
  return (
    <div role="progressbar" aria-label={etiqueta} aria-valuemin={0} aria-valuemax={max} aria-valuenow={valor} className="h-2 overflow-hidden rounded-full bg-sunken">
      <div className="h-full rounded-full bg-brand transition-[width] duration-500 ease-out" style={{ width: `${pct}%` }} />
    </div>
  );
}

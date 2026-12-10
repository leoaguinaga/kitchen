/** Iniciales de la persona (esquina de "Hoy"). */
export function Avatar({ nombre }: { nombre: string }) {
  const iniciales = nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
  return (
    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-subheadline-strong text-brand" aria-label={nombre} role="img">
      {iniciales}
    </span>
  );
}

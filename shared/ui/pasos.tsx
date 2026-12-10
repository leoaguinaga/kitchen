/** Avance de un asistente por pasos (primer ingreso M6–M8): una barra por paso. */
export function Pasos({ actual, total }: { actual: number; total: number }) {
  return (
    <div className="flex gap-2" role="progressbar" aria-label="Avance" aria-valuemin={1} aria-valuemax={total} aria-valuenow={actual} aria-valuetext={`Paso ${actual} de ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ease-out ${i < actual ? "bg-brand" : "bg-line-strong"}`} />
      ))}
    </div>
  );
}

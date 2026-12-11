export type Filtros = {
  desde: string;
  hasta: string;
  plantilla: string;
  resultado: "" | "fuera" | "visto";
  q: string;
  vista?: string;
};

/** Arma la URL de /registros con los filtros (sin los vacíos). */
export function urlRegistros(f: Partial<Filtros>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `/registros?${s}` : "/registros";
}


/**
 * Números para mostrar, en formato peruano de la app: coma decimal y espacio fino para miles ("4 820,50").
 * A mano y no con Intl: el ICU del servidor no siempre trae los datos de "es" y devolvía "9.65" (y desajustes de hidratación).
 */
export function num(n: number, decimales: number): string {
  const [ent, dec] = Math.abs(n).toFixed(decimales).split(".");
  const miles = ent.length > 4 ? ent.replace(/\B(?=(\d{3})+(?!\d))/g, " ") : ent;
  return `${n < 0 ? "−" : ""}${miles}${dec ? `,${dec}` : ""}`;
}

/** 6,7 · 5 (hasta un decimal, sin ceros de más). */
export const unDecimal = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",").replace("-", "−");

export const soles = (n: number, decimales = 2) => `S/ ${num(n, decimales)}`;

export type UnidadBase = "g" | "ml" | "u";

/** El stock se guarda en g, ml o u; se muestra en kg, L o u. */
export const presentacion = (u: UnidadBase) => (u === "g" ? "kg" : u === "ml" ? "L" : "u");
export const factor = (u: UnidadBase) => (u === "u" ? 1 : 1000);

/** 37500 g → "37,5 kg"; 180 u → "180 u". */
export function cantidad(base: number, u: UnidadBase, conUnidad = true): string {
  const v = base / factor(u);
  const texto = u === "u" ? num(v, 0) : num(v, Number.isInteger(v) && v >= 10 ? 0 : v < 1 && v > 0 ? 2 : 1);
  return conUnidad ? `${texto} ${presentacion(u)}` : texto;
}

/** Texto escrito por la persona ("2,5") → número, o null. */
export const decimal = (texto: string): number | null => {
  const limpio = texto.trim().replace(",", ".");
  const n = Number(limpio);
  return limpio && Number.isFinite(n) ? n : null;
};

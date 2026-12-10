export interface Reloj {
  ahora(): Date;
}

export const relojSistema: Reloj = {
  ahora: () => new Date(),
};

export function crearRelojFijo(fecha: Date | string): Reloj {
  const instante = typeof fecha === "string" ? new Date(fecha) : fecha;
  if (Number.isNaN(instante.getTime())) {
    throw new Error(`Fecha inválida para reloj fijo: ${String(fecha)}`);
  }
  return {
    ahora: () => new Date(instante.getTime()),
  };
}

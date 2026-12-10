import { Icono } from "./icono";

/** Marca de Kitchen (L1, L2): escudo con check sobre el verde de la marca. */
export function Logo() {
  return (
    <span className="flex size-16 items-center justify-center rounded-[18px] bg-brand text-on-brand shadow-[0_8px_20px_color-mix(in_srgb,var(--color-brand)_35%,transparent)]">
      <Icono nombre="shield-check" tamano={34} />
    </span>
  );
}

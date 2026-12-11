import { Icono } from "@/shared/ui";

/** Formulario GET: funciona sin JavaScript y desde cualquier navegador. */
export function FormularioCodigo({ valor }: { valor?: string }) {
  return (
    <form action="/verificar" method="get" className="flex flex-col gap-3">
      <label htmlFor="codigo" className="sr-only">
        Código de verificación
      </label>
      <input
        id="codigo"
        name="codigo"
        required
        minLength={4}
        defaultValue={valor}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="Código, p. ej. KTC-20261210-908FA2"
        className="h-12 rounded-md bg-surface px-4 text-body font-mono tracking-wide uppercase outline-none placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-fg-tertiary focus-visible:outline-2 focus-visible:outline-brand lg:bg-sunken"
      />
      <button type="submit" className="flex h-12 items-center justify-center gap-2 rounded-md bg-brand text-headline text-on-brand transition-transform duration-150 ease-out active:scale-[0.98]">
        <Icono nombre="shield-check" tamano={20} />
        Verificar
      </button>
    </form>
  );
}

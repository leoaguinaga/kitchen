"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { TecladoPin } from "@/shared/ui";
import { cambiarPinAction } from "../api/actions";
import { pinDebil } from "./utiles";

type Paso = "actual" | "nuevo" | "confirmar";

const TEXTOS: Record<Paso, { titulo: string; instruccion: string }> = {
  actual: { titulo: "Ingresa tu PIN actual", instruccion: "Para confirmar que eres tú" },
  nuevo: { titulo: "Elige tu PIN nuevo", instruccion: "4 números que solo tú conozcas" },
  confirmar: { titulo: "Repite tu PIN nuevo", instruccion: "Ahora repítelo para confirmar" },
};

/** Cambiar el PIN de firma desde Perfil: actual → nuevo → confirmar. Sin PIN previo, empieza en "nuevo". */
export function CambiarPin({ tienePin }: { tienePin: boolean }) {
  const router = useRouter();
  const inicio: Paso = tienePin ? "actual" : "nuevo";
  const [paso, setPaso] = useState<Paso>(inicio);
  const [actual, setActual] = useState<string | undefined>();
  const [nuevo, setNuevo] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState(false);

  function ir(p: Paso, mensaje: string | null = null) {
    setPaso(p);
    setAviso(mensaje);
    setIntento((n) => n + 1);
  }

  async function completar(pin: string) {
    if (paso === "actual") {
      setActual(pin);
      return ir("nuevo");
    }
    if (paso === "nuevo") {
      if (pinDebil(pin)) return ir("nuevo", "Ese PIN es muy fácil de adivinar. Elige otro.");
      if (pin === actual) return ir("nuevo", "Es el mismo PIN que ya tienes. Elige otro.");
      setNuevo(pin);
      return ir("confirmar");
    }
    if (pin !== nuevo) {
      setNuevo(null);
      return ir("nuevo", "No coinciden. Elige tu PIN nuevo otra vez.");
    }
    setEnviando(true);
    const r = await cambiarPinAction({ pinActual: actual, nuevoPin: pin });
    setEnviando(false);
    if (!r.ok) {
      // Lo más común: el PIN actual estaba mal (el servidor lo verifica al final).
      setActual(undefined);
      setNuevo(null);
      return ir(inicio, r.mensaje);
    }
    setListo(true);
    setTimeout(() => router.replace("/perfil"), 900);
  }

  const t = TEXTOS[paso];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1 text-center">
        <h1 className="text-title-1">{listo ? "PIN cambiado" : t.titulo}</h1>
        <p className="text-subheadline text-fg-secondary">
          {listo ? "Desde ahora firmas con tu PIN nuevo." : "Con este PIN firmas cada registro. Nadie más lo conoce, ni el dueño."}
        </p>
      </div>
      <TecladoPin
        key={intento}
        instruccion={t.instruccion}
        error={Boolean(aviso)}
        mensajeError={aviso ?? undefined}
        deshabilitado={enviando || listo}
        onCompletar={completar}
      />
    </div>
  );
}

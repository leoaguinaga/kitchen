import type { Metadata } from "next";
import { EnConstruccion } from "../en-construccion";

export const metadata: Metadata = { title: "Producción" };

export default function Pagina() {
  return <EnConstruccion titulo="Producción" icono="calculator" etapa="E3 · Recetario" />;
}

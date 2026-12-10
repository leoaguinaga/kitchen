import type { Metadata } from "next";
import { EnConstruccion } from "../en-construccion";

export const metadata: Metadata = { title: "Formularios" };

export default function Pagina() {
  return <EnConstruccion titulo="Formularios" icono="sliders" etapa="E1 · Registros" />;
}

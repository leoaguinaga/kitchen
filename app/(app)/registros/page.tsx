import type { Metadata } from "next";
import { EnConstruccion } from "../en-construccion";

export const metadata: Metadata = { title: "Registros" };

export default function Pagina() {
  return <EnConstruccion titulo="Registros" icono="clipboard" etapa="E1 · Registros" />;
}

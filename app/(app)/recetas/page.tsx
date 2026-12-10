import type { Metadata } from "next";
import { EnConstruccion } from "../en-construccion";

export const metadata: Metadata = { title: "Recetas" };

export default function Pagina() {
  return <EnConstruccion titulo="Recetas" icono="book" etapa="E3 · Recetario" />;
}

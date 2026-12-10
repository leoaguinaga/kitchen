import type { Metadata } from "next";
import { EnConstruccion } from "../en-construccion";

export const metadata: Metadata = { title: "Almacén" };

export default function Pagina() {
  return <EnConstruccion titulo="Almacén" icono="package" etapa="E2 · Almacén" />;
}

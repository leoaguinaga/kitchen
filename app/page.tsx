import { redirect } from "next/navigation";
import { RUTA_INICIO_APP } from "@/shared/auth/rutas";

export default function Inicio() {
  redirect(RUTA_INICIO_APP);
}

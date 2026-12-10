import type { Rol } from "@/shared/kernel";
import type { ItemNavegacion, SeccionBarraLateral } from "@/shared/ui";

/**
 * Rutas de la app y qué ve cada rol.
 * Celular: las 4 pestañas son iguales para todos; la primera dice "Resumen" para el dueño (M4) y "Hoy" para el resto (M1).
 * Web: el dueño ve todo; supervisor no ve "Empresa"; operario tampoco ve "Formularios".
 */
export const RUTAS = {
  hoy: "/hoy",
  registros: "/registros",
  formularios: "/formularios",
  almacen: "/almacen",
  recetas: "/recetas",
  produccion: "/produccion",
  equipo: "/equipo",
  areas: "/areas",
  perfil: "/perfil",
} as const;

export const NOMBRE_ROL: Record<Rol, string> = {
  DUENO: "Dueño",
  SUPERVISOR: "Supervisor",
  OPERARIO: "Operario",
};

export function pestanasPara(rol: Rol): ItemNavegacion[] {
  return [
    { href: RUTAS.hoy, etiqueta: rol === "DUENO" ? "Resumen" : "Hoy", icono: "home" },
    { href: RUTAS.registros, etiqueta: "Registros", icono: "clipboard" },
    { href: RUTAS.almacen, etiqueta: "Almacén", icono: "package" },
    { href: RUTAS.recetas, etiqueta: "Recetas", icono: "book" },
  ];
}

export function seccionesPara(rol: Rol): SeccionBarraLateral[] {
  const inocuidad: ItemNavegacion[] = [
    { href: RUTAS.hoy, etiqueta: rol === "DUENO" ? "Resumen" : "Hoy", icono: "home" },
    { href: RUTAS.registros, etiqueta: "Registros", icono: "clipboard" },
  ];
  if (rol !== "OPERARIO") inocuidad.push({ href: RUTAS.formularios, etiqueta: "Formularios", icono: "sliders" });

  const secciones: SeccionBarraLateral[] = [
    { titulo: "Inocuidad", items: inocuidad },
    {
      titulo: "Producción",
      items: [
        { href: RUTAS.almacen, etiqueta: "Almacén", icono: "package" },
        { href: RUTAS.recetas, etiqueta: "Recetario", icono: "book" },
        { href: RUTAS.produccion, etiqueta: "Producción", icono: "calculator" },
      ],
    },
  ];
  if (rol === "DUENO") {
    secciones.push({
      titulo: "Empresa",
      items: [
        { href: RUTAS.equipo, etiqueta: "Equipo", icono: "user-check" },
        { href: RUTAS.areas, etiqueta: "Áreas y equipos", icono: "thermometer" },
      ],
    });
  }
  return secciones;
}

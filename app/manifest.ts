import type { MetadataRoute } from "next";

/** Manifiesto de la PWA: permite instalar Kitchen en la pantalla de inicio del celular. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Kitchen",
    short_name: "Kitchen",
    description: "Registros de inocuidad, almacén y producción.",
    lang: "es-PE",
    start_url: "/hoy",
    scope: "/",
    display: "standalone",
    background_color: "#f2f2f7",
    theme_color: "#f2f2f7",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

"use client";

import { Boton } from "@/shared/ui";

/** Descarga la tabla como CSV (abre en Excel). Separador ";" y BOM para que Excel en español respete tildes y columnas. */
export function ExportarCsv({ nombre, filas }: { nombre: string; filas: (string | number)[][] }) {
  function descargar() {
    const celda = (v: string | number) => {
      const s = String(v);
      return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = "﻿" + filas.map((f) => f.map(celda).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${nombre}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <Boton tamano="mediano" estilo="gris" icono="download" onClick={descargar}>
      Exportar a Excel
    </Boton>
  );
}

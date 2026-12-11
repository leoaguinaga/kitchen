import { describe, expect, it } from "vitest";
import {
  generarQrDataUrl,
  renderizarExpedientePdfBuffer,
} from "@/features/registros/infrastructure/expediente-pdf";

describe("expediente-pdf (@react-pdf/renderer)", () => {
  it("genera un PDF A4 válido con QR incrustado", async () => {
    const qr = await generarQrDataUrl(
      "https://kitchen.pe/verificar/KTC-20261210-ABC123",
    );
    expect(qr.startsWith("data:image/png;base64,")).toBe(true);

    const buffer = await renderizarExpedientePdfBuffer({
      expedienteId: "exp_test_0001",
      empresaNombre: "Pastelería Demo S.A.C.",
      empresaRuc: "20601234567",
      empresaDocumento: null,
      rangoDesde: "2026-12-01",
      rangoHasta: "2026-12-10",
      generadoEnLima: "10/12/2026 11:45",
      generadoPorNombre: "Carlos Mendoza",
      registros: [
        {
          codigoVerificacion: "KTC-20261210-ABC123",
          plantillaCodigo: "RM-1020-TEMP",
          plantillaNombre: "Control de temperatura de cámaras",
          plantillaNorma: "RM 1020-2010/MINSA",
          plantillaVersion: 1,
          titulo: "Cámara de frío N.° 1",
          areaNombre: "Cámaras y frío",
          equipoNombre: "Cámara de frío N.° 1",
          version: 1,
          fueraDeRango: false,
          valores: [
            { etiqueta: "Temperatura medida", valor: "2.4 °C" },
            { etiqueta: "Empaquetadura", valor: "Cumple" },
          ],
          accionCorrectiva: null,
          firmanteNombre: "Mateo Quispe",
          firmadoEnLima: "10/12/2026 08:05",
          hash: "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
          cantidadEvidencias: 1,
          urlVerificacion: "https://kitchen.pe/verificar/KTC-20261210-ABC123",
          qrDataUrl: qr,
        },
      ],
    });

    expect(buffer.length).toBeGreaterThan(1500);
    expect(buffer.subarray(0, 5).toString("utf8")).toBe("%PDF-");
  });
});

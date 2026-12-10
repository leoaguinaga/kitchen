import { confirmarEvidenciaAction, solicitarUrlSubidaEvidenciaAction } from "../api/actions";
import type { EvidenciaDTO } from "../api/tipos";

/** Lado mayor de la foto ya comprimida. Suficiente para leer un termómetro o una etiqueta de lote. */
const LADO_MAXIMO = 1600;
const CALIDAD = 0.8;

export type TipoEvidencia = "REGISTRO" | "ACCION_CORRECTIVA";

/**
 * Reduce la foto en el celular antes de subirla: una foto de 4–8 MB queda en ~300–600 KB, sube rápido con datos
 * móviles y no choca con el límite de 5 MB del servidor. Al redibujarla en un canvas también se pierden los metadatos
 * EXIF (ubicación GPS incluida).
 */
export async function comprimirImagen(archivo: Blob): Promise<Blob> {
  // `imageOrientation: "from-image"` respeta la rotación del celular (si no, las fotos verticales salen de costado).
  const imagen = await createImageBitmap(archivo, { imageOrientation: "from-image" });
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
  const ancho = Math.round(imagen.width * escala);
  const alto = Math.round(imagen.height * escala);

  const canvas = document.createElement("canvas");
  canvas.width = ancho;
  canvas.height = alto;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo preparar la foto.");
  ctx.drawImage(imagen, 0, 0, ancho, alto);
  imagen.close();

  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", CALIDAD));
  if (!blob) throw new Error("No se pudo comprimir la foto.");
  return blob;
}

/** Huella SHA-256 en hexadecimal. El servidor la guarda con la evidencia; prueba que la foto no cambió después. */
export async function sha256Hex(blob: Blob): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** PUT directo a R2 con la URL firmada. XHR (no fetch) para poder mostrar el avance con datos lentos. */
function subirConAvance(url: string, blob: Blob, onAvance: (pct: number) => void): Promise<void> {
  return new Promise((resolver, rechazar) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", blob.type);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onAvance(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolver() : rechazar(new Error(`R2 respondió ${xhr.status}`)));
    xhr.onerror = () => rechazar(new Error("Sin conexión"));
    xhr.send(blob);
  });
}

/**
 * Sube una foto ya comprimida: pide la URL firmada, la sube directo a R2 y la confirma con su huella.
 * Devuelve la evidencia lista para enviar su id al firmar.
 */
export async function subirEvidencia(params: {
  blob: Blob;
  tipo: TipoEvidencia;
  tomadaEn: Date;
  onAvance: (pct: number) => void;
}): Promise<EvidenciaDTO> {
  const { blob, tipo } = params;
  const contentType = "image/jpeg" as const;
  const [sha256, solicitud] = await Promise.all([sha256Hex(blob), solicitarUrlSubidaEvidenciaAction({ contentType, tamanoBytes: blob.size, tipo })]);
  if (!solicitud.ok) throw new Error(solicitud.mensaje);

  await subirConAvance(solicitud.data.uploadUrl, blob, params.onAvance);

  const confirmada = await confirmarEvidenciaAction({
    evidenciaId: solicitud.data.evidenciaId,
    storagePath: solicitud.data.storagePath,
    sha256,
    contentType,
    tamanoBytes: blob.size,
    tipo,
    tomadaEn: params.tomadaEn.toISOString(),
  });
  if (!confirmada.ok) throw new Error(confirmada.mensaje);
  return confirmada.data;
}

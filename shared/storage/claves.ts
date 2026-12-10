import { ErrorDominio } from "@/shared/kernel";

export const TIPOS_IMAGEN_EVIDENCIA = [
  "image/jpeg",
  "image/webp",
  "image/png",
] as const;

export type TipoImagenEvidencia = (typeof TIPOS_IMAGEN_EVIDENCIA)[number];

export const MAX_BYTES_EVIDENCIA = 5 * 1024 * 1024; // 5 MB

const EXT_POR_TIPO: Record<TipoImagenEvidencia, string> = {
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/png": "png",
};

export function validarArchivoEvidencia(
  contentType: string,
  tamanoBytes: number,
): TipoImagenEvidencia {
  if (!(TIPOS_IMAGEN_EVIDENCIA as readonly string[]).includes(contentType)) {
    throw ErrorDominio.validacion(
      "Formato de imagen no permitido. Usa JPG, WEBP o PNG.",
    );
  }
  if (!Number.isInteger(tamanoBytes) || tamanoBytes <= 0) {
    throw ErrorDominio.validacion("El tamaño del archivo es inválido.");
  }
  if (tamanoBytes > MAX_BYTES_EVIDENCIA) {
    throw ErrorDominio.validacion(
      "La foto excede el límite de 5 MB. Comprímela antes de subirla.",
    );
  }
  return contentType as TipoImagenEvidencia;
}

export function construirClaveEvidencia(
  empresaId: string,
  evidenciaId: string,
  contentType: TipoImagenEvidencia,
): string {
  const ext = EXT_POR_TIPO[contentType];
  return `empresas/${empresaId}/evidencias/${evidenciaId}.${ext}`;
}

export function construirClaveExpediente(
  empresaId: string,
  expedienteId: string,
): string {
  return `empresas/${empresaId}/expedientes/${expedienteId}.pdf`;
}

export function perteneceAEmpresaEnStorage(
  storagePath: string,
  empresaId: string,
  carpeta: "evidencias" | "expedientes",
): boolean {
  if (storagePath.includes("..") || storagePath.includes("\\")) {
    return false;
  }
  const prefijo = `empresas/${empresaId}/${carpeta}/`;
  return (
    storagePath.startsWith(prefijo) && storagePath.length > prefijo.length
  );
}

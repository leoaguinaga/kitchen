import "server-only";

export {
  construirClaveEvidencia,
  construirClaveExpediente,
  MAX_BYTES_EVIDENCIA,
  perteneceAEmpresaEnStorage,
  TIPOS_IMAGEN_EVIDENCIA,
  validarArchivoEvidencia,
} from "./claves";
export type { TipoImagenEvidencia } from "./claves";
export {
  crearUrlFirmadaLecturaR2,
  crearUrlFirmadaSubidaR2,
  subirBufferR2,
} from "./r2";

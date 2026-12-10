import "server-only";
import {
  crearUrlFirmadaLecturaR2,
  crearUrlFirmadaSubidaR2,
} from "@/shared/storage";
import type { StorageEvidencias } from "../application/puertos";

export const storageEvidenciasR2: StorageEvidencias = {
  crearUrlSubida(params) {
    return crearUrlFirmadaSubidaR2({
      key: params.key,
      contentType: params.contentType,
      contentLength: params.contentLength,
      expiraSegundos: 300,
    });
  },
  crearUrlLectura(key) {
    return crearUrlFirmadaLecturaR2({ key, expiraSegundos: 900 });
  },
};

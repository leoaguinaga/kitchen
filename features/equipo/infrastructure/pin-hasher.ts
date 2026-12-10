import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { PinHasher } from "../application/puertos";

const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 64;

export const pinHasherScrypt: PinHasher = {
  async hash(pin: string): Promise<string> {
    const salt = randomBytes(16).toString("hex");
    const derived = (await scryptAsync(pin, salt, KEY_LENGTH)) as Buffer;
    return `${salt}:${derived.toString("hex")}`;
  },

  async verificar(pin: string, storedHash: string): Promise<boolean> {
    const partes = storedHash.split(":");
    if (partes.length !== 2) return false;
    const [salt, hashHex] = partes;
    if (!salt || !hashHex) return false;

    const esperado = Buffer.from(hashHex, "hex");
    const derivado = (await scryptAsync(pin, salt, esperado.length)) as Buffer;
    if (derivado.length !== esperado.length) return false;
    return timingSafeEqual(derivado, esperado);
  },
};

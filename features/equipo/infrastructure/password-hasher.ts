import "server-only";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import type { PasswordHasher } from "../application/puertos";

export const passwordHasherBetterAuth: PasswordHasher = {
  hash(password: string): Promise<string> {
    return hashPassword(password);
  },
  verificar(password: string, hash: string): Promise<boolean> {
    return verifyPassword({ password, hash });
  },
};

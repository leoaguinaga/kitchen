import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { admin, username } from "better-auth/plugins";
import { prisma } from "@/shared/db";
import { env } from "@/shared/env";

function obtenerOrigenesConfiables(): string[] {
  const origenes = new Set<string>([env.BETTER_AUTH_URL]);

  if (process.env.VERCEL_URL) {
    origenes.add(`https://${process.env.VERCEL_URL}`);
  }

  if (env.NODE_ENV !== "production") {
    origenes.add("http://localhost:*");
    origenes.add("http://127.0.0.1:*");
  }

  return Array.from(origenes);
}

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: obtenerOrigenesConfiables(),
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 8,
  },
  databaseHooks: {
    session: {
      create: {
        async before(session) {
          const usuario = await prisma.user.findUnique({
            where: { id: session.userId },
            select: {
              activo: true,
              banned: true,
              empresa: { select: { activa: true } },
            },
          });

          if (
            !usuario ||
            !usuario.activo ||
            usuario.banned ||
            !usuario.empresa.activa
          ) {
            throw new APIError("FORBIDDEN", {
              code: "BANNED_USER",
              message: "Tu usuario está desactivado.",
            });
          }

          return { data: session };
        },
        async after(session) {
          await prisma.user.update({
            where: { id: session.userId },
            data: { ultimoIngresoEn: session.createdAt ?? new Date() },
          });
        },
      },
    },
  },
  user: {
    additionalFields: {
      empresaId: {
        type: "string",
        required: true,
        input: false,
      },
      rol: {
        type: "string",
        required: true,
        defaultValue: "OPERARIO",
        input: false,
      },
      primerIngresoPendiente: {
        type: "boolean",
        required: true,
        defaultValue: true,
        input: false,
      },
      activo: {
        type: "boolean",
        required: true,
        defaultValue: true,
        input: false,
      },
    },
  },
  plugins: [
    username({
      minUsernameLength: 6,
      maxUsernameLength: 15,
      usernameValidator: (valor) => /^[a-zA-Z0-9]+$/.test(valor.trim()),
      usernameNormalization: (valor) => valor.trim().toLowerCase(),
    }),
    admin({
      defaultRole: "user",
      adminRoles: ["admin"],
    }),
    nextCookies(),
  ],
});

export type AuthSession = typeof auth.$Infer.Session;
export type AuthUser = AuthSession["user"];

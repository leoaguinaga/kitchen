import { getSessionCookie } from "better-auth/cookies";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { esRutaPublica, RUTA_INGRESAR } from "@/shared/auth/rutas";

/**
 * Proxy optimista de Next.js 16:
 * Solo revisa la presencia de la cookie de sesión de Better Auth y redirige.
 * Nunca consulta la base de datos; la verificación real ocurre en `requireSesion()`.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (esRutaPublica(pathname)) {
    return NextResponse.next();
  }

  const cookieSesion = getSessionCookie(request);
  if (!cookieSesion) {
    const url = new URL(RUTA_INGRESAR, request.url);
    if (pathname !== "/") {
      url.searchParams.set("siguiente", pathname);
    }
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon\\.ico|manifest\\.webmanifest|manifest\\.json|sitemap\\.xml|robots\\.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};

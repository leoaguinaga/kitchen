<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Reglas del proyecto

Lee `docs/ARQUITECTURA.md` antes de escribir código. En corto:
- Stack: Next.js 16 (toda la API en Next), Tailwind 4, Better Auth, Prisma 7 + Neon, Cloudflare R2, Zod 4. No hay Supabase.
- Hexagonal por feature: `features/<feature>/{domain,application,infrastructure,ui}` + `index.ts` público. `domain` no importa nada; una feature solo usa a otra por su `index.ts`.
- `app/` solo tiene rutas delgadas. Las server actions: `requireSesion()` → Zod → rol → caso de uso.
- Aislamiento entre empresas en el código: repositorios con `dbEmpresa(ctx.empresaId)`; `empresaId` siempre de la sesión, nunca del cliente.
- Registro firmado = inmutable; corregir = nueva versión con motivo. `auditoria` solo inserción.
- Prisma fijado en 7.x (Better Auth no admite 8). Montos en `Decimal`.

## Plan y avance

- Quién hace qué: `docs/PLAN-DESARROLLO.md`. Claude = UI (`app/` páginas, `features/*/ui`, `shared/ui`); Antigravity = backend (`prisma/`, `shared/{db,auth,storage,kernel,env}`, `features/*/{domain,application,infrastructure,api}`, `app/api`, `proxy.ts`). No edites archivos del otro lado.
- Contrato primero: Antigravity publica `features/<f>/api/` con tipos y datos de ejemplo (`// STUB`) antes de que la UI empiece.
- **Al empezar o terminar una tarea, actualiza `docs/avance.html`** (solo el bloque `<script id="datos">`): estado, `actualizado` y una línea en `bitacora`. Reglas en `docs/PLAN-DESARROLLO.md` §5.

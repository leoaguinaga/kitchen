# Kitchen — Arquitectura

Reglas para construir la app. Si algo aquí choca con `PLAN.md`, manda este documento.

## 1. Stack

| Pieza | Elección | Notas |
|---|---|---|
| App y API | **Next.js 16** (App Router) | Toda la API vive en Next: server actions y route handlers. No hay backend aparte. |
| Estilos | **Tailwind 4** | Los tokens de Figma (página "Sistema") se pasan a variables CSS en `@theme`, con modo claro y oscuro. |
| Auth | **Better Auth** 1.7 | Login con DNI (plugin `username`) o correo + contraseña. Sin registro público; las cuentas las crea la empresa (plugin `admin`). |
| ORM | **Prisma 7.10** | Fijado en 7.x: Better Auth no admite aún Prisma 8. Cliente generado con el adaptador de Neon. |
| Base de datos | **Neon** (Postgres) | URL con pooler para la app; URL directa para las migraciones. |
| Archivos | **Cloudflare R2** | API compatible con S3 (`@aws-sdk/client-s3`). Bucket privado; subida y lectura con URLs firmadas. |
| Validación | **Zod 4** | Toda entrada que venga del cliente se valida antes de llegar a un caso de uso. |
| Hosting | **Vercel** | |

Antes de escribir código de Next, leer la guía correspondiente en `node_modules/next/dist/docs/`. Next 16 cambió APIs; por ejemplo, `middleware.ts` ahora es `proxy.ts`.

## 2. Estructura: hexagonal por feature

```
app/                         Solo rutas: páginas, layouts y route handlers. Delgadas: arman la vista y llaman a la feature.
  (auth)/ingresar/
  (app)/hoy/  registros/  almacen/  recetas/  equipo/ ...
  api/auth/[...all]/route.ts Handler de Better Auth
features/
  registros/                 Plantillas, tareas, registros, firma, correcciones, evidencias, expediente PDF
  almacen/                   Insumos, lotes, ingresos, salidas, kardex, ajustes, precios
  recetas/                   Recetas, cálculo "producir N", órdenes de producción y costo real
  equipo/                    Personas, roles, PIN, áreas y equipos
    domain/                  Entidades y reglas puras. No importa nada de Next, Prisma, R2 ni Zod.
    application/             Casos de uso (una función por caso) y los puertos (interfaces) que necesitan.
    infrastructure/          Adaptadores de salida: repositorios Prisma, almacenamiento R2, generador de PDF.
    api/                     Adaptadores de entrada: `actions.ts` (server actions) y `consultas.ts` (lecturas para Server Components). Exportan tipos DTO.
    ui/                      Componentes React de la feature. Solo llaman a `api/`.
    index.ts                 API pública de la feature. Lo demás es privado.
shared/
  kernel/                    Tipos comunes: `Ctx` (empresaId, usuarioId, rol), errores de dominio, `Result`, reloj.
  db/                        PrismaClient único y `dbEmpresa(empresaId)`.
  storage/                   Cliente de R2 y URLs firmadas.
  auth/                      Configuración de Better Auth y `requireSesion()` (capa de acceso a datos).
  ui/                        Componentes del sistema de diseño: Botón, Etiqueta de estado, Celda, Medición, Hoja…
prisma/schema.prisma
prisma.config.ts
proxy.ts                     Solo chequeo optimista de la cookie y redirecciones. Nunca consulta la base.
```

### Reglas de dependencia
1. Las flechas apuntan hacia adentro: `ui → api → application → domain`, e `infrastructure → application/domain`. `domain` no importa nada. `ui` nunca importa `application` ni `infrastructure`.
2. Los casos de uso reciben sus dependencias como argumento: `firmarRegistro(ctx, input, { registros, firmas, reloj })`. Así se prueban sin base de datos.
3. Una feature solo usa a otra a través de su `index.ts`. Ejemplo: `recetas` confirma una producción llamando al caso de uso público de `almacen` que descuenta stock (FEFO). Nunca importa sus repositorios.
4. Lo que solo corre en el servidor (`infrastructure/`, `shared/db`, `shared/storage`, `shared/auth`) empieza con `import 'server-only'`.
5. Sin capas que no se usen: si una feature no tiene reglas de dominio, no se inventa `domain/`.

### Camino de una petición
```
Componente (ui/) → server action (api/actions.ts)
  1. const ctx = await requireSesion()      // usuario, empresa y rol; redirige si no hay sesión
  2. const input = Esquema.parse(datos)      // Zod
  3. autorizar por rol (ctx.rol)
  4. return casoDeUso(ctx, input, deps)      // deps = adaptadores de infrastructure/
  5. revalidatePath / redirect
```
Los route handlers (`app/api/...`) siguen el mismo camino. Se usan solo para lo que no es una server action: el handler de Better Auth, la descarga del PDF y la verificación pública por código o QR.

## 3. Aislamiento entre empresas (multi-empresa)

Prisma entra a Neon con un usuario que ve todo, así que **el aislamiento es responsabilidad del código**:
- Toda tabla de datos de una empresa tiene `empresaId` e índice que empieza por `empresaId`.
- Los repositorios no usan el cliente global: usan `dbEmpresa(ctx.empresaId)`, una extensión de Prisma que agrega `empresaId` a todo `where` y a todo `data`. Así un olvido no filtra datos de otra empresa.
- `empresaId` sale siempre de la sesión (`ctx`), **nunca** del cliente.
- Las claves en R2 empiezan por el id de la empresa: `empresas/{empresaId}/evidencias/{id}.jpg`.

## 4. Autenticación, roles y firma

- **Better Auth**: plugins `username` (DNI), `admin` (crear y desactivar cuentas, restablecer acceso) y `nextCookies`. `emailAndPassword` con `disableSignUp: true`.
- La tabla de usuario de Better Auth se extiende con `empresaId` y `rol` (`DUENO | SUPERVISOR | OPERARIO`).
- **Primer ingreso** (M6–M8): cambiar contraseña, crear PIN y aceptar el uso de datos (Ley 29733). Hasta completarlo, `requireSesion()` lo redirige ahí.
- **PIN de firma**: separado de la contraseña, guardado como hash (no en texto). Se bloquea tras varios intentos fallidos.
- **Firmar** un registro:
  1. Exige conexión. Sin señal solo se guarda un borrador local.
  2. La hora la pone el servidor.
  3. Se calcula el SHA-256 del contenido canónico del registro (JSON con las claves ordenadas, incluida la versión de la plantilla).
  4. Se guarda la firma (usuario, tipo, hora, hash, dispositivo) y la entrada en `auditoria`.
- Un registro firmado no se edita. **Corregir** crea una versión nueva que apunta a la anterior (`reemplazaA`) y exige un motivo.
- `auditoria` es de solo inserción: el repositorio no tiene update ni delete, y una migración SQL agrega un trigger que rechaza `UPDATE` y `DELETE`.

## 5. Archivos (R2)

1. El cliente pide una URL firmada de subida a una server action, que valida sesión, tipo y tamaño.
2. El celular sube la foto directo a R2 (comprimida antes en el cliente).
3. El cliente confirma la subida y el servidor registra la evidencia con su `sha256` y la hora `tomadaEn`.
4. Para leerla, el servidor entrega una URL firmada de corta duración. El bucket nunca es público.

## 6. Sin señal y PWA

- La app se instala como PWA y está pensada primero para el celular.
- Sin señal se guarda **solo un borrador** en IndexedDB. Firmar, subir fotos y enviar requieren conexión.

## 7. Base de datos y Prisma

- Nombres del dominio en español, igual que en el diseño (`Empresa`, `Registro`, `Firma`, `Lote`). En Postgres, `snake_case` con `@@map` y `@map`.
- Montos en `Decimal`, nunca `Float`. Cantidades en gramos o unidades enteras.
- Migraciones con `prisma migrate`. Lo que Prisma no expresa (triggers, índices parciales) va en SQL dentro de la migración.
- Una sola instancia de `PrismaClient` (`shared/db`). En producción usa `@prisma/adapter-neon`; en desarrollo, `@prisma/adapter-pg` contra el Postgres local (el driver de Neon no se conecta a un Postgres común). Se elige según el host de `DATABASE_URL`.
- **Desarrollo local:** Postgres 16 de Homebrew, base `kitchen_dev`, usuario `kitchen` (con `CREATEDB` para la base temporal de `prisma migrate dev`). Las URLs están en `.env`.

## 8. Variables de entorno

```
DATABASE_URL            Neon, con pooler (la app)
DIRECT_URL              Neon, conexión directa (migraciones)
BETTER_AUTH_SECRET
BETTER_AUTH_URL
R2_ACCOUNT_ID
R2_ACCESS_KEY_ID
R2_SECRET_ACCESS_KEY
R2_BUCKET
```
Se validan con Zod al arrancar (`shared/env.ts`). `.env*` no se sube al repositorio.

## 9. Pendiente de decidir

- Librería para el PDF del expediente (W12).
- Pruebas: los casos de uso y el dominio son la primera prioridad.

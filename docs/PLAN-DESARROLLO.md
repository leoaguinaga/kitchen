# Kitchen — Plan de desarrollo

Cómo se construye la app, quién hace qué y dónde se cruzan los trabajos.
Las tareas y su estado viven en **`docs/avance.html`** (ábrelo en el navegador). Este documento explica las reglas; el HTML es la lista.

Referencias: `docs/ARQUITECTURA.md` (stack y capas), `docs/PLAN.md` (alcance y negocio), Figma https://www.figma.com/design/VhjJUJH0B1OFGP3mM7Fl45 (45 pantallas; M = celular, W = web, L = login).

## 1. Responsables

| Quién | Clave en el HTML | Hace |
|---|---|---|
| **Claude** | `claude` | Toda la interfaz: páginas, layouts, componentes, estilos, PWA, cámara y compresión de fotos, borrador sin señal, plantilla visual del PDF. |
| **Antigravity** | `agy` | Todo el backend: esquema Prisma, migraciones, seeds, Better Auth, dominio, casos de uso, repositorios, R2, PDF, hash, server actions y consultas. |
| **Leo** | `leo` | Decide, crea las cuentas (Neon, R2, Vercel), despliega a producción, prueba con las empresas y aprueba cada cruce. |
| **Cruce** | `ambos` | Punto en que UI y backend se prueban juntos de punta a punta. Lo cierra Leo. |

## 2. Frontera por carpeta

Cada archivo tiene un solo dueño. Si necesitas cambiar algo del otro lado, pídelo en la bitácora del HTML; no lo edites.

| Carpeta | Dueño |
|---|---|
| `app/**` (páginas y layouts), `app/globals.css`, `public/` | Claude |
| `app/api/**`, `proxy.ts` | Antigravity |
| `features/*/ui/`, `shared/ui/`, `shared/cliente/` (IndexedDB, compresión) | Claude |
| `features/*/{domain,application,infrastructure,api}/`, `features/*/index.ts` | Antigravity |
| `shared/{db,auth,storage,kernel,env}`, `prisma/`, `prisma.config.ts` | Antigravity |
| `docs/` | Quien cambia algo lo anota; las decisiones las toma Leo |

## 3. Cómo se cruzan: contrato primero

Cada etapa con UI y backend sigue el mismo orden:

1. **Contrato** (Antigravity, va primero). Escribe en `features/<f>/api/` las firmas de las server actions y consultas, con sus tipos DTO, devolviendo **datos de ejemplo** y marcadas `// STUB`. Es rápido: solo tipos y datos falsos.
2. **En paralelo.** Claude construye las pantallas contra el contrato. Antigravity implementa el dominio, los repositorios y reemplaza los stubs sin cambiar las firmas.
3. **Cruce.** Se quitan los últimos `// STUB` y se prueba el flujo completo. Leo lo marca como hecho.

Si una firma del contrato tiene que cambiar, Antigravity la cambia, lo anota en la bitácora y Claude ajusta la UI.

## 4. Etapas

| Etapa | Qué sale | Cruce que la cierra |
|---|---|---|
| **E0 Cimientos** | Cuentas y variables, base de datos, Better Auth, sesión, tokens de diseño, componentes base, layouts, login. | Login de punta a punta con los 3 roles. |
| **E1 Registros** (Entrega 1) | Equipo y primer ingreso, Hoy, registros con fotos, fuera de rango y acción correctiva, firma con PIN, borrador sin señal, panel del dueño, historial y corrección, visto bueno, expediente PDF con verificación por QR. | Flujo del operario en un celular real, expediente verificado y prueba en planta. |
| **E2 Almacén** (Entrega 2) | Recepción con lote y precio, precios pendientes, salidas FEFO, kardex, ajustes con visto bueno. | Ingreso → precio → salida → el kardex cuadra. |
| **E3 Recetario** (Entrega 3) | Recetas en gramos, costo teórico, "producir N" contra stock, confirmar producción (consume lotes FEFO), costo real frente al teórico. | Producir N → baja el stock → aparece el costo real. |
| **E4 Piloto** | Alta de las 6 empresas, pruebas en celulares reales, pulido, monitoreo. | Las 6 empresas usando la app. |

Una etapa empieza cuando su contrato está listo, aunque la anterior no haya cerrado del todo. El HTML marca en verde las tareas **listas para empezar** (todas sus dependencias hechas).

## 5. Cómo actualizar el avance (para Claude y Antigravity)

El estado está en el bloque `<script id="datos" type="application/json">` de `docs/avance.html`. Solo se edita ese bloque.

- **Al empezar una tarea:** `"estado": "en_curso"`.
- **Al terminarla:** `"estado": "en_revision"` si necesita que Leo la pruebe (todos los cruces), o `"hecho"` si no.
- **Si se traba:** `"estado": "bloqueado"` y explica en `"nota"` qué falta y de quién.
- Cambia siempre `"actualizado"` a la fecha de hoy (`AAAA-MM-DD`).
- Agrega una línea al inicio de `"bitacora"`: `{"fecha": "...", "quien": "claude|agy|leo", "texto": "..."}`. Una o dos frases: qué se terminó, qué cambió en un contrato o qué se necesita del otro.
- No cambies los `id`. Una tarea nueva lleva el siguiente número de su etapa.
- Los estados válidos son `pendiente`, `en_curso`, `bloqueado`, `en_revision` y `hecho`.

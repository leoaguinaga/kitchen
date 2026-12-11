# Alta de empresas (MCP local)

Servidor MCP que corre en tu Mac (no en Vercel) para cargar una empresa del piloto desde una **ficha**: empresa, personal, áreas y equipos, insumos con stock inicial y recetas. Reutiliza los casos de uso de la app (hash de contraseñas, rangos, kardex, auditoría). Nunca borra nada.

## Cómo se usa

1. Le pasas a Claude la data como la tengas (Excel, foto, texto).
2. Claude arma la ficha (ver `ficha-ejemplo.json`) y llama a **`previsualizar_ficha`**: muestra qué se crearía, qué cambia y qué ya existe, sin escribir. Devuelve un código.
3. Revisas y das el visto bueno. Claude llama a **`aplicar_ficha`** con ese código. Si la ficha cambió, el código ya no vale.
4. **`ver_empresa`** muestra cómo quedó. **`estado`** dice contra qué base está y lista las empresas.

Las contraseñas temporales quedan en `.setup/credenciales/<ruc o doc-DNI>-<entorno>-<fecha>.csv` (permiso 600, fuera de git) y no salen en el chat. Cada persona la cambia y crea su PIN en su primer ingreso. La ficha aplicada queda en `.setup/fichas/`.

## Reglas de la ficha

- Cantidades en la **unidad base** del insumo: `g`, `ml` o `u` (2,5 kg → `2500`). La unidad no se cambia después.
- Lo existente se reconoce por **RUC** (empresa; si no tiene RUC, se omite `ruc` y se usa el **DNI o carné del dueño**, que queda en `Empresa.documentoTitular`), **DNI** (persona) y **nombre** sin tildes ni mayúsculas (área, equipo, insumo, receta).
- Equipos e insumos existentes se **actualizan** (rango, tipo, categoría, mínimo). Las personas existentes **no** se tocan: el rol se cambia en `/equipo`.
- El stock inicial entra como un ingreso con lote; sin `precioTotal` queda con precio pendiente.
- Las plantillas base RM 1020-2010 se siembran solo si la empresa no tiene ninguna.
- Lo que hace el alta queda en la auditoría a nombre de **«Implementación Kitchen»**, un usuario técnico inactivo de cada empresa que no puede ingresar.
- Si algo falla al aplicar, se detiene. Corriges y vuelves a correr: lo ya creado no se duplica.

## Local y producción

- **Local** (`kitchen-setup-local`, ya registrado en `.mcp.json`): usa `.env`. Se niega a correr contra Neon.
- **Producción**: solo en tu máquina.
  1. Crea `.env.setup-produccion` (ignorado por git) con una sola línea: `DATABASE_URL="postgresql://…neon.tech/…"`.
  2. Regístralo solo para ti:
     `claude mcp add kitchen-setup-produccion --scope local -- pnpm exec tsx --conditions=react-server tools/setup-mcp/servidor.ts --entorno produccion`
  3. Antes del primer alta, crea un branch de respaldo en Neon.
  Se niega a correr si la URL no es de Neon. Cada respuesta dice `Base: PRODUCCIÓN`.

Probar a mano: `pnpm exec tsx --conditions=react-server tools/setup-mcp/servidor.ts --entorno local` (queda esperando por stdio).

# Kitchen — Plataforma de inocuidad, almacén y producción

> Piloto: 6 empresas (pastelerías / producción alimentaria, Perú).
> **Salida: lunes 7 dic 2026.** Prueba: 7 → 20 dic. Cobro: desde el 4 ene 2027 (ver §6).
> Equipo: Leo a tiempo completo (backend con Antigravity) + Claude (diseño y todas las interfaces).
> Estado al 1 dic: **no tenemos aún ningún documento de las empresas** (formatos, POES, recetas).

---

## 1. La realidad, sin adornos

| Hecho | Consecuencia para el plan |
|---|---|
| Quedan **5 días hábiles + 1 fin de semana** | El 7 dic sale **solo el módulo de registros**. Almacén y recetario NO están el día 1. |
| Una sola persona hace backend | Nada de funcionalidades "configurables": las plantillas se cargan por nosotros (seed), no hay editor de plantillas. |
| No tenemos formatos de las empresas | Partimos de las plantillas estándar de la **RM 1020-2010/MINSA** y las ajustamos a lo que llegue. Si nada llega el miércoles 2, salimos con las estándar. |
| Mi contacto es **dueño de 1 de las 6** empresas | Su empresa es el **piloto ancla**: se prueba ahí el sábado 5. Las otras 5 aún no están validadas: no sabemos si tienen el mismo dolor. |
| **Diciembre = temporada de panetón y tortas navideñas** | Los dueños no tendrán tiempo para capacitaciones largas. El onboarding debe durar ≤ 30 min y lo hacemos nosotros. También es el mes con más producción: el mejor momento para demostrar valor, y el peor para que la app falle. |
| Prueba de 2 semanas termina el 20 dic | Cobrar el 21 dic (en plena campaña navideña) es mala idea → primer cobro el 4 ene. |

**Lo que sí podemos prometer el lunes 7:** el operario llena sus registros en el celular con foto y firma,
el dueño ve en su celular qué se hizo y qué falta, y cualquiera descarga el expediente PDF para una inspección.
Eso es exactamente lo que hoy hace a mano la persona de campo de tu contacto.

## 2. Alcance por fecha

### Entrega 1 — lunes 7 dic · Registros (lo único que sale el día 1)
- Login por empresa; roles: **Dueño**, **Supervisor(a)**, **Operario**. Usuarios creados por nosotros.
- **5 plantillas fijas** (de la RM 1020-2010, ajustadas si llegan los formatos):
  1. Temperatura de cámaras y refrigeradoras (con rango por equipo)
  2. Recepción de materia prima (proveedor, lote, vencimiento, T°, estado, foto)
  3. Limpieza y desinfección de áreas/equipos (POES, checklist)
  4. Higiene y salud del personal (checklist diario)
  5. Temperatura de cocción/enfriamiento (PCC)
- **Tareas del día** generadas por frecuencia (ej. temperatura 08:00 / 13:00 / 18:00) → pendiente / vencida / hecha.
- **Foto obligatoria** donde aplique: comprimida en el celular y con hora del servidor.
- **Fuera de rango ⇒ acción correctiva** (texto + foto) antes de poder firmar.
- **Firma con PIN** del operario; registro firmado = no editable (corregir = nueva versión con motivo).
- **Bitácora de auditoría** append-only (quién, qué, cuándo).
- **Panel del dueño** (celular): cumplimiento de hoy, vencidos, fuera de rango, últimas fotos.
- **Expediente PDF** por rango de fechas y tipo de registro (firmante, hora, hash por registro).

**Recortado del día 1** (y por qué): editor de plantillas (lo hacemos nosotros), visto bueno del supervisor (llega en la semana 1),
plagas y cloro residual (semana 1), modo offline (solo guardamos el borrador local), notificaciones push.

### Formularios personalizables (en el diseño desde ya; en el código, por etapas)
- Las POES tienen formatos rígidos en el Perú → cada plantilla base queda **bloqueada** y marcada con su norma.
- La empresa puede **duplicarla y personalizarla**: agregar o quitar campos (número con rango, sí/no, opción, texto, foto, firma), cambiar la frecuencia y los responsables.
- Cada cambio crea una **nueva versión** del formulario; los registros antiguos conservan la versión con la que se llenaron (eso es clave para la auditoría).
- Código: el 7 dic salen las plantillas base configuradas por nosotros; el constructor llega cuando el desarrollo lo permita.

### Recetario (simple, como ya lo trabajan)
- Ficha por producto: rendimiento (ej. 1 torta de 20 cm) y lista de insumos con cantidad (100 g insumo 1, 200 g insumo 2…).
- **Calculadora de producción:** "voy a producir 40" → insumos necesarios vs stock disponible, con los faltantes resaltados.
- Al confirmar la producción, se descuenta del stock (FEFO por lote).

### Precios de insumos (decisión)
- **El precio se registra en cada ingreso, por lote** (precio unitario + comprobante). Nunca se sobrescribe un "precio del insumo".
  Ej.: lote A = 10 kg de harina a S/ 10,00/kg (1 dic); lote B = 10 kg a S/ 9,50/kg (8 dic).
- Si quien recibe no conoce el precio (el operario no ve la factura), el lote queda **"precio pendiente"** y administración lo completa después.
- Se usan tres costos, cada uno para algo distinto:
  | Costo | Cálculo | Se usa para |
  |---|---|---|
  | **Promedio ponderado** del stock actual | Σ(cantidad × precio) / Σ cantidad → S/ 9,75 en el ejemplo | Costo teórico en la ficha de receta y valor del inventario |
  | **Real por orden** | Σ de lo consumido de cada lote (FEFO) × precio de ese lote | Costo real de cada producción ("hoy la torta salió S/ 18,10") |
  | **Último precio** | Precio del ingreso más reciente | Referencia para compras y alerta de variación ("la mantequilla subió 12 %") |
- El historial de precios sale de los lotes: no hace falta otra tabla.
- Datos: `lotes(precio_unitario, moneda, proveedor_id, comprobante, precio_pendiente)`; `consumos(lote_id, cantidad, costo_unitario)` guarda el costo en el momento del consumo.

### Entrega 2 — lunes 14 dic · Almacén + lo recortado
- Visto bueno del supervisor, plantillas de plagas y de cloro residual.
- Insumos, proveedores, **lotes con vencimiento** (la recepción de MP crea el lote), salidas y ajustes, alertas de vencimiento y de stock mínimo.

### Entrega 3 — lun 21 dic (solo si la entrega 2 está estable) · Recetario
- Recetas con rendimiento y merma, orden de producción que descuenta stock por lote, costo teórico.
- **Realidad:** no se alcanza a probar dentro del piloto. Se presenta como "incluido en el plan Completo desde enero".

## 3. Día a día hasta la salida

| Día | Leo + Antigravity (backend) | Claude (diseño e interfaces) | Contacto / empresas |
|---|---|---|---|
| **Mar 1 dic** | Cerrar plan. Crear proyectos en Neon, R2 y Vercel | — | **Pedir hoy:** fotos de sus formatos actuales; lista de áreas, equipos (con rango de T°) y personal |
| **Mié 2** | Esquema Prisma + auth + seed de plantillas | Sistema visual + pantallas clave en Figma (1 día, sin iterar mucho) | Llegan los formatos → ajustar plantillas |
| **Jue 3** | Tareas por frecuencia, fotos en R2, firma y hash, auditoría | Flujo del operario: Hoy → Registro → Foto → Correctiva → Firma | — |
| **Vie 4** | PDF del expediente, deploy a producción | Panel del dueño, historial, expediente, login | Confirmar la visita del sábado |
| **Sáb 5** | Integración y corrección de errores | Ajustes de UI en celulares reales | **Prueba en planta con la empresa de tu contacto** (2–3 h) |
| **Dom 6** | Corregir lo del sábado; cargar datos de su empresa | Correcciones | — |
| **Lun 7** | 🚀 Sale la empresa ancla | Soporte | Agendar el onboarding de las otras 5 |
| **Mar 8 – Jue 10** | Onboarding de las otras 5 (1–2 por día) + inicio de la entrega 2 | Pantallas de almacén | Capacitación de 30 min por empresa |

**Regla de corte:** si el viernes 4 a las 18:00 el PDF no está listo, sale el lunes sin PDF y llega el miércoles.
**Lo que no se negocia:** registro con foto, firma y panel.

## 4. Normativa (qué cubre el MVP)

| Norma | Cobertura |
|---|---|
| DS 007-98-SA — vigilancia sanitaria de alimentos | Registros de control con evidencia |
| RM 1020-2010/MINSA — panificación, galletería y pastelería | Base de las 5 plantillas |
| RM 449-2006/MINSA — HACCP | PCC de cocción/enfriamiento, acción correctiva obligatoria |
| POES / PHS | Plantilla de limpieza y desinfección (plagas y agua en la semana 1) |
| Ley 27269 + DS 052-2008-PCM — firmas electrónicas | Firma electrónica: usuario personal + PIN + hora del servidor + hash + bitácora. *No* es firma digital con certificado (queda para el backlog) |
| Ley 29733 — datos personales | Consentimiento del personal al darlo de alta; datos aislados por empresa |

> ⚠️ Pendiente: preguntar a tu contacto quién le audita o inspecciona (municipalidad, DIGESA, auditor de un cliente corporativo)
> y mostrarle el PDF en la semana 1. Si exige un formato específico, se ajusta el PDF y no la app.

> El cronograma por día de arriba quedó como referencia. El plan vigente, con responsables y estado, está en [`PLAN-DESARROLLO.md`](./PLAN-DESARROLLO.md) y [`avance.html`](./avance.html).

## 5. Arquitectura
- **Next.js 16 + Tailwind 4**, web responsiva instalable (PWA), pensada primero para el celular. Toda la API vive en Next.
- **Better Auth** (login), **Prisma 7** sobre **Neon** (Postgres), **Cloudflare R2** (fotos y PDF). **Vercel** para el hosting.
- Detalle y reglas: [`ARQUITECTURA.md`](./ARQUITECTURA.md). El contrato de datos es `prisma/schema.prisma`.

### Tablas de la entrega 1
```
empresas, usuarios(rol, pin_firma_hash), areas, equipos(t_min, t_max),
plantillas(codigo, campos jsonb, frecuencia), tareas(vence_en, estado),
registros(valores jsonb, fuera_de_rango, version, reemplaza_a, estado),
evidencias(storage_path, tomada_en, sha256), acciones_correctivas,
firmas(usuario_id, tipo, firmado_en, hash, dispositivo), auditoria(append-only)
```

## 6. Modelo comercial aterrizado

| Plan | Precio | Incluye |
|---|---|---|
| Básico | S/ 150/mes | Registros, firma, panel, expediente PDF, usuarios ilimitados |
| Completo | S/ 220/mes | Básico + almacén + recetario y producción |

- **Argumento (empresa ancla):** la persona de campo le cuesta ≈ S/ 1,500–2,000/mes. El sistema no la reemplaza:
  le ahorra el armado de reportes y el orden de las fotos, y el dueño ve todo sin preguntar.
  Hay que **medirlo**: anotar el 7 dic cuántas horas al día dedica hoy a papel y reportes, y volver a medir el 18 dic.
- Las 6 empresas a precio Básico ≈ **S/ 900/mes**; las 6 en Completo ≈ S/ 1,320/mes. Cubre la infraestructura desde el mes 1; no cubre todavía tu tiempo.
- **Precio piloto congelado 6 meses** para quien firme antes del 20 dic. Primer cobro: 4 ene.
- Cobro manual (Yape/transferencia + factura o recibo) en enero. Nada de pasarela de pagos en el piloto.

## 7. Riesgos principales

| Riesgo | Prob. | Mitigación |
|---|---|---|
| No llegan los formatos a tiempo | Alta | Salir con las plantillas de la RM 1020-2010; ajustar en la semana 1 |
| Bugs el día 1 en plena campaña navideña | Media | Prueba real el sábado 5; salida escalonada (ancla primero, luego 1–2 empresas por día) |
| Leo se satura (backend, onboarding y soporte a la vez) | Alta | Recetario fuera del piloto; onboarding con un guion fijo de 30 min |
| Las otras 5 empresas no tienen el mismo dolor | Media | Llamada de 15 min con cada una esta semana: ¿quién llena hoy los registros y cuánto tiempo le toma? |
| Señal débil en planta | Media | Compresión de fotos, reintentos, borrador local |
| El inspector no acepta registros digitales | Baja–media | Validar el PDF con el auditor del ancla en la semana 1 |

## 8. Cómo sabremos que funcionó (al 20 dic)
- ≥ 80 % de las tareas programadas hechas a tiempo en la empresa ancla durante la semana 2.
- El dueño ancla confirma que se ahorran ≥ 2 h/día de su persona de campo.
- Expediente PDF generado en < 1 min y aceptado por su auditor.
- ≥ 4 de 6 empresas aceptan pagar desde enero.

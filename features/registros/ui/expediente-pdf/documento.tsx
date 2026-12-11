/* eslint-disable jsx-a11y/alt-text -- react-pdf <Image> no acepta alt. */
import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { DatosExpedientePdf, RegistroExpedientePdf } from "../../infrastructure/expediente-pdf";

/**
 * W12 · Expediente PDF (A4). Portada con resumen e índice, luego un formato por tipo de registro con el aspecto
 * de un registro en papel: una fila por registro, su código y QR, correcciones con asterisco, cómo verificar y
 * espacio para firmas de revisión. Recibe los mismos datos que arma el backend (DatosExpedientePdf).
 */

const C = { tinta: "#1d1d1f", gris: "#6e6e73", tenue: "#86868b", linea: "#d2d2d7", fondo: "#f5f5f7", marca: "#12715b", peligro: "#d70015", alerta: "#b25000" };

const s = StyleSheet.create({
  pagina: { paddingTop: 40, paddingBottom: 48, paddingHorizontal: 38, fontFamily: "Helvetica", fontSize: 8.5, color: C.tinta },
  cab: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", paddingBottom: 10, borderBottomWidth: 1.2, borderBottomColor: C.tinta, marginBottom: 16 },
  empresa: { fontFamily: "Helvetica", fontWeight: "bold", fontSize: 12 },
  sub: { color: C.gris, marginTop: 3 },
  derecha: { color: C.gris, textAlign: "right" },
  titulo: { fontFamily: "Helvetica", fontWeight: "bold", fontSize: 14, marginBottom: 3 },
  tituloPortada: { fontFamily: "Helvetica", fontWeight: "bold", fontSize: 22, marginTop: 40, marginBottom: 6 },
  kpis: { flexDirection: "row", marginTop: 20, marginBottom: 24, borderWidth: 0.8, borderColor: C.linea, borderRadius: 6 },
  kpi: { flex: 1, padding: 10, borderRightWidth: 0.8, borderRightColor: C.linea },
  kpiN: { fontFamily: "Helvetica", fontWeight: "bold", fontSize: 18, marginTop: 3 },
  indice: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderBottomWidth: 0.6, borderBottomColor: C.linea },
  tabla: { borderWidth: 0.8, borderColor: C.linea, borderRadius: 5, marginTop: 10 },
  fila: { flexDirection: "row", borderTopWidth: 0.6, borderTopColor: C.linea, paddingVertical: 5, paddingHorizontal: 6, alignItems: "center" },
  filaCab: { flexDirection: "row", backgroundColor: C.fondo, paddingVertical: 5, paddingHorizontal: 6, color: C.gris },
  nota: { color: C.gris, marginTop: 8 },
  verificar: { flexDirection: "row", gap: 12, borderWidth: 0.8, borderColor: C.linea, borderRadius: 6, padding: 12, marginTop: 16, alignItems: "center" },
  firmas: { flexDirection: "row", gap: 24, marginTop: 22 },
  firma: { flex: 1, borderTopWidth: 0.8, borderTopColor: C.linea, paddingTop: 6 },
  pie: { position: "absolute", bottom: 22, left: 38, right: 38, flexDirection: "row", justifyContent: "space-between", color: C.tenue, fontSize: 7 },
});

// Anchos de columna (suman 100 %).
const W = { dia: "7%", hora: "7%", lugar: "15%", valores: "22%", ok: "5%", accion: "18%", resp: "12%", codigo: "14%" } as const;

/** Helvetica (fuente estándar del PDF) no trae "−" (U+2212): sin esto, −18 °C saldría como 18 °C. */
function pdfTexto(t: string): string {
  return t.replace(/\u2212/g, "-").replace(/[\u2018\u2019]/g, "'");
}

/** "10/12/2026 12:12" → { dia: "10/12", hora: "12:12" } */
function partes(firmadoEnLima: string) {
  const [f = "", h = ""] = firmadoEnLima.split(" ");
  return { dia: f.split("/").slice(0, 2).join("/"), hora: h.slice(0, 5) };
}

function textoVistoBueno(r: RegistroExpedientePdf): string {
  const ac = r.accionCorrectiva;
  if (!ac) return "—";
  const vb = ac.estadoVistoBueno === "APROBADO" ? ` V° B° ${ac.vistoBuenoPor ?? ""}.` : ac.estadoVistoBueno === "OBSERVADO" ? ` Observado por ${ac.vistoBuenoPor ?? "el supervisor"}.` : " V° B° pendiente.";
  return `${ac.descripcion}${ac.medidaInmediata ? ` ${ac.medidaInmediata}` : ""}${vb}`;
}

function Cabecera({ datos }: { datos: DatosExpedientePdf }) {
  return (
    <View style={s.cab} fixed>
      <View>
        <Text style={s.empresa}>{datos.empresaNombre}</Text>
        <Text style={s.sub}>{datos.empresaRuc ? `RUC ${datos.empresaRuc}` : datos.empresaDocumento ? `Documento ${datos.empresaDocumento}` : "Expediente de inocuidad"}</Text>
      </View>
      <View>
        <Text style={s.derecha} render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        <Text style={[s.derecha, { marginTop: 3 }]}>Generado el {datos.generadoEnLima} · Kitchen</Text>
      </View>
    </View>
  );
}

function Pie({ datos }: { datos: DatosExpedientePdf }) {
  return (
    <View style={s.pie} fixed>
      <Text>Expediente {datos.expedienteId.slice(-8).toUpperCase()} · emitido por {datos.generadoPorNombre}</Text>
      <Text>Firmas electrónicas con usuario personal y PIN (Ley 27269 y DS 052-2008-PCM)</Text>
    </View>
  );
}

export function DocumentoExpediente({ datos }: { datos: DatosExpedientePdf }) {
  const secciones = new Map<string, RegistroExpedientePdf[]>();
  for (const r of datos.registros) secciones.set(r.plantillaCodigo, [...(secciones.get(r.plantillaCodigo) ?? []), r]);
  const fuera = datos.registros.filter((r) => r.fueraDeRango).length;
  const corregidos = datos.registros.filter((r) => r.version > 1).length;
  const baseVerificar = datos.registros[0]?.urlVerificacion.replace(/\/[^/]+$/, "") ?? "";

  return (
    <Document title={`Expediente de inocuidad ${datos.rangoDesde} a ${datos.rangoHasta}`} author={datos.empresaNombre} creator="Kitchen">
      {/* Portada */}
      <Page size="A4" style={s.pagina}>
        <Cabecera datos={datos} />
        <Text style={s.tituloPortada}>Expediente de inocuidad</Text>
        <Text style={{ color: C.gris, fontSize: 10 }}>
          Periodo: {datos.rangoDesde} al {datos.rangoHasta} · Base: RM 1020-2010/MINSA
        </Text>
        <View style={s.kpis}>
          <Kpi etiqueta="Registros firmados" valor={datos.registros.length} />
          <Kpi etiqueta="Conformes" valor={datos.registros.length - fuera} />
          <Kpi etiqueta="Fuera de rango" valor={fuera} color={fuera ? C.peligro : undefined} />
          <Kpi etiqueta="Corregidos" valor={corregidos} ultimo />
        </View>
        <Text style={{ fontFamily: "Helvetica", fontWeight: "bold", fontSize: 10, marginBottom: 4 }}>Contenido</Text>
        {datos.registros.length === 0 ? (
          <Text style={s.nota}>No hay registros firmados vigentes en este periodo.</Text>
        ) : (
          Array.from(secciones.values()).map((rs) => (
            <View key={rs[0].plantillaCodigo} style={s.indice}>
              <Text>
                {rs[0].plantillaNombre} <Text style={{ color: C.gris }}>· {rs[0].plantillaCodigo}</Text>
              </Text>
              <Text style={{ color: C.gris }}>
                {rs.length} {rs.length === 1 ? "registro" : "registros"}
                {rs.some((r) => r.fueraDeRango) ? ` · ${rs.filter((r) => r.fueraDeRango).length} fuera de rango` : ""}
              </Text>
            </View>
          ))
        )}
        <Verificar base={baseVerificar} />
        <Pie datos={datos} />
      </Page>

      {/* Un formato por tipo de registro */}
      {Array.from(secciones.values()).map((rs) => {
        const p = rs[0];
        const correcciones = rs.filter((r) => r.version > 1);
        return (
          <Page key={p.plantillaCodigo} size="A4" orientation="portrait" style={s.pagina}>
            <Cabecera datos={datos} />
            <Text style={s.titulo}>Registro de {p.plantillaNombre.charAt(0).toLowerCase() + p.plantillaNombre.slice(1)}</Text>
            <Text style={{ color: C.gris }}>
              {p.plantillaCodigo} · versión {p.plantillaVersion}
              {p.plantillaNorma ? ` · Base: ${p.plantillaNorma}` : ""} · Periodo: {datos.rangoDesde} al {datos.rangoHasta}
            </Text>
            <View style={s.tabla}>
              <View style={s.filaCab} fixed>
                <Text style={{ width: W.dia }}>Día</Text>
                <Text style={{ width: W.hora }}>Hora</Text>
                <Text style={{ width: W.lugar }}>Área / equipo</Text>
                <Text style={{ width: W.valores }}>Valores</Text>
                <Text style={{ width: W.ok }}>OK</Text>
                <Text style={{ width: W.accion }}>Acción correctiva</Text>
                <Text style={{ width: W.resp }}>Responsable</Text>
                <Text style={{ width: W.codigo }}>Código</Text>
              </View>
              {rs.map((r, i) => {
                const { dia, hora } = partes(r.firmadoEnLima);
                return (
                  <View key={`${r.codigoVerificacion}-${i}`} style={s.fila} wrap={false}>
                    <Text style={{ width: W.dia }}>{dia}</Text>
                    <Text style={{ width: W.hora }}>{hora}</Text>
                    <Text style={{ width: W.lugar, paddingRight: 4 }}>{[r.areaNombre, r.equipoNombre].filter(Boolean).join(" · ") || r.titulo}</Text>
                    <View style={{ width: W.valores, paddingRight: 4 }}>
                      {r.valores.map((v, i) => (
                        <Text key={i} style={{ color: C.tinta }}>
                          <Text style={{ color: C.gris }}>{v.etiqueta}: </Text>
                          {pdfTexto(v.valor)}
                        </Text>
                      ))}
                    </View>
                    <Text style={{ width: W.ok, color: r.fueraDeRango ? C.peligro : C.tinta }}>{r.fueraDeRango ? "No" : "Sí"}</Text>
                    <Text style={{ width: W.accion, paddingRight: 4 }}>{pdfTexto(textoVistoBueno(r))}</Text>
                    <Text style={{ width: W.resp, paddingRight: 4 }}>
                      {r.firmanteNombre}
                      {r.version > 1 ? "*" : ""}
                    </Text>
                    <View style={{ width: W.codigo, alignItems: "flex-start" }}>
                      <Image src={r.qrDataUrl} style={{ width: 34, height: 34 }} />
                      <Text style={{ fontSize: 6.5, marginTop: 2 }}>{r.codigoVerificacion}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
            {correcciones.length > 0 ? (
              <Text style={s.nota}>
                * Corregido por el responsable (versión {correcciones.map((r) => r.version).join(", ")}). La versión anterior se conserva en el sistema y se puede consultar con el mismo QR.
              </Text>
            ) : null}
            <Verificar base={baseVerificar} />
            <View style={s.firmas} wrap={false}>
              <View style={s.firma}>
                <Text style={{ color: C.gris }}>Revisado por</Text>
                <Text style={{ marginTop: 18 }}>Nombre, cargo y fecha</Text>
              </View>
              <View style={s.firma}>
                <Text style={{ color: C.gris }}>Responsable del establecimiento</Text>
                <Text style={{ marginTop: 18 }}>{datos.generadoPorNombre}</Text>
              </View>
            </View>
            <Pie datos={datos} />
          </Page>
        );
      })}
    </Document>
  );
}

function Kpi({ etiqueta, valor, color, ultimo }: { etiqueta: string; valor: number; color?: string; ultimo?: boolean }) {
  return (
    <View style={[s.kpi, ultimo ? { borderRightWidth: 0 } : {}]}>
      <Text style={{ color: C.gris }}>{etiqueta}</Text>
      <Text style={[s.kpiN, color ? { color } : {}]}>{valor}</Text>
    </View>
  );
}

function Verificar({ base }: { base: string }) {
  return (
    <View style={s.verificar} wrap={false}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: "Helvetica", fontWeight: "bold", fontSize: 10, marginBottom: 4 }}>Cómo verificar este documento</Text>
        <Text style={{ color: C.gris }}>
          Cada fila lleva el código y el QR de su registro. Escanee el QR o ingrese el código en {base || "la página de verificación"} para ver el registro original, la hora del servidor y la huella SHA-256 de la firma.
        </Text>
      </View>
    </View>
  );
}

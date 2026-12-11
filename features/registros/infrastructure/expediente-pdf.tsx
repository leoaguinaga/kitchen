import "server-only";
import {
  Document,
  Image,
  Page,
  renderToBuffer,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import QRCode from "qrcode";

export interface RegistroExpedientePdf {
  readonly codigoVerificacion: string;
  readonly plantillaCodigo: string;
  readonly plantillaNombre: string;
  readonly plantillaNorma: string | null;
  readonly plantillaVersion: number;
  readonly titulo: string;
  readonly areaNombre: string | null;
  readonly equipoNombre: string | null;
  readonly version: number;
  readonly fueraDeRango: boolean;
  readonly valores: ReadonlyArray<{ readonly etiqueta: string; readonly valor: string }>;
  readonly accionCorrectiva: {
    readonly descripcion: string;
    readonly medidaInmediata: string | null;
    readonly estadoVistoBueno: string;
    readonly vistoBuenoPor: string | null;
  } | null;
  readonly firmanteNombre: string;
  readonly firmadoEnLima: string;
  readonly hash: string;
  readonly cantidadEvidencias: number;
  readonly urlVerificacion: string;
  readonly qrDataUrl: string;
}

export interface DatosExpedientePdf {
  readonly expedienteId: string;
  readonly empresaNombre: string;
  readonly empresaRuc: string | null;
  readonly empresaDocumento: string | null;
  readonly rangoDesde: string;
  readonly rangoHasta: string;
  readonly generadoEnLima: string;
  readonly generadoPorNombre: string;
  readonly registros: readonly RegistroExpedientePdf[];
}

const styles = StyleSheet.create({
  page: {
    padding: 36,
    fontFamily: "Helvetica",
    fontSize: 9.5,
    color: "#1d1d1f",
    lineHeight: 1.4,
  },
  header: {
    borderBottomWidth: 1.5,
    borderBottomColor: "#12735e",
    paddingBottom: 10,
    marginBottom: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  title: {
    fontSize: 16,
    fontFamily: "Helvetica-Bold",
    color: "#12735e",
  },
  subtitle: {
    fontSize: 9.5,
    color: "#5f5f66",
    marginTop: 2,
  },
  metaRight: {
    textAlign: "right",
    fontSize: 8.5,
    color: "#5f5f66",
  },
  summaryBox: {
    flexDirection: "row",
    backgroundColor: "#f5f5f7",
    borderRadius: 6,
    padding: 10,
    marginBottom: 14,
    gap: 16,
  },
  kpi: {
    flex: 1,
  },
  kpiLabel: {
    fontSize: 8,
    color: "#5f5f66",
    textTransform: "uppercase",
  },
  kpiVal: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    marginTop: 2,
  },
  card: {
    borderWidth: 1,
    borderColor: "#d9d9df",
    borderRadius: 6,
    padding: 10,
    marginBottom: 10,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottomWidth: 0.75,
    borderBottomColor: "#e6e6eb",
    paddingBottom: 6,
    marginBottom: 6,
  },
  cardTitle: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
  },
  cardMeta: {
    fontSize: 8.5,
    color: "#5f5f66",
    marginTop: 2,
  },
  badgeOk: {
    backgroundColor: "#e1f3e8",
    color: "#1f8a4c",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 99,
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
  },
  badgeAlert: {
    backgroundColor: "#fbe3e3",
    color: "#c62f2f",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 99,
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
  },
  cardBody: {
    flexDirection: "row",
    gap: 10,
  },
  cardFields: {
    flex: 1,
  },
  fieldRow: {
    flexDirection: "row",
    marginBottom: 2,
  },
  fieldLabel: {
    width: "45%",
    color: "#5f5f66",
    fontSize: 8.5,
  },
  fieldValue: {
    width: "55%",
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
  },
  correctivaBox: {
    marginTop: 6,
    padding: 6,
    backgroundColor: "#fdf4e7",
    borderLeftWidth: 2,
    borderLeftColor: "#b26b00",
  },
  correctivaTitle: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#8a5a00",
  },
  qrCol: {
    width: 68,
    alignItems: "center",
  },
  qrImg: {
    width: 58,
    height: 58,
  },
  qrCodeText: {
    fontSize: 6.5,
    color: "#5f5f66",
    marginTop: 2,
    textAlign: "center",
  },
  signBar: {
    marginTop: 6,
    paddingTop: 5,
    borderTopWidth: 0.5,
    borderTopColor: "#e6e6eb",
    fontSize: 7.5,
    color: "#5f5f66",
  },
  hashText: {
    fontFamily: "Courier",
    fontSize: 6.8,
    color: "#5f5f66",
    marginTop: 1,
  },
  footer: {
    position: "absolute",
    bottom: 18,
    left: 36,
    right: 36,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: "#8e8e95",
    borderTopWidth: 0.5,
    borderTopColor: "#e6e6eb",
    paddingTop: 5,
  },
  empty: {
    padding: 24,
    textAlign: "center",
    color: "#5f5f66",
  },
});

export function ExpedientePdfDocument({ datos }: { datos: DatosExpedientePdf }) {
  const fueraDeRango = datos.registros.filter((r) => r.fueraDeRango).length;
  const conformes = datos.registros.length - fueraDeRango;

  return (
    <Document
      title={`Expediente de inocuidad ${datos.rangoDesde} a ${datos.rangoHasta}`}
      author={datos.empresaNombre}
      creator="Kitchen"
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.header} fixed>
          <View>
            <Text style={styles.title}>Expediente de Inocuidad</Text>
            <Text style={styles.subtitle}>
              {datos.empresaNombre}
              {datos.empresaRuc ? ` · RUC ${datos.empresaRuc}` : datos.empresaDocumento ? ` · Documento ${datos.empresaDocumento}` : ""}
            </Text>
          </View>
          <View style={styles.metaRight}>
            <Text>
              Periodo: {datos.rangoDesde} al {datos.rangoHasta}
            </Text>
            <Text>Generado: {datos.generadoEnLima} (hora Perú)</Text>
            <Text>Emitido por: {datos.generadoPorNombre}</Text>
          </View>
        </View>

        <View style={styles.summaryBox}>
          <View style={styles.kpi}>
            <Text style={styles.kpiLabel}>Registros firmados</Text>
            <Text style={styles.kpiVal}>{datos.registros.length}</Text>
          </View>
          <View style={styles.kpi}>
            <Text style={styles.kpiLabel}>Conformes</Text>
            <Text style={styles.kpiVal}>{conformes}</Text>
          </View>
          <View style={styles.kpi}>
            <Text style={styles.kpiLabel}>Fuera de rango</Text>
            <Text style={styles.kpiVal}>{fueraDeRango}</Text>
          </View>
          <View style={styles.kpi}>
            <Text style={styles.kpiLabel}>ID Expediente</Text>
            <Text style={styles.kpiVal}>{datos.expedienteId.slice(-8).toUpperCase()}</Text>
          </View>
        </View>

        {datos.registros.length === 0 ? (
          <Text style={styles.empty}>
            No se encontraron registros firmados vigentes en el rango seleccionado.
          </Text>
        ) : (
          datos.registros.map((r) => (
            <View key={r.codigoVerificacion} style={styles.card} wrap={false}>
              <View style={styles.cardTop}>
                <View>
                  <Text style={styles.cardTitle}>
                    {r.plantillaNombre} — {r.titulo}
                  </Text>
                  <Text style={styles.cardMeta}>
                    {r.plantillaCodigo} v{r.plantillaVersion}
                    {r.plantillaNorma ? ` · ${r.plantillaNorma}` : ""}
                    {r.areaNombre ? ` · ${r.areaNombre}` : ""}
                    {r.version > 1 ? ` · Corrección v${r.version}` : ""}
                  </Text>
                </View>
                <Text style={r.fueraDeRango ? styles.badgeAlert : styles.badgeOk}>
                  {r.fueraDeRango ? "Fuera de rango" : "Conforme"}
                </Text>
              </View>

              <View style={styles.cardBody}>
                <View style={styles.cardFields}>
                  {r.valores.map((item, idx) => (
                    <View key={idx} style={styles.fieldRow}>
                      <Text style={styles.fieldLabel}>{item.etiqueta}:</Text>
                      <Text style={styles.fieldValue}>{item.valor}</Text>
                    </View>
                  ))}

                  {r.accionCorrectiva ? (
                    <View style={styles.correctivaBox}>
                      <Text style={styles.correctivaTitle}>
                        Acción correctiva · Visto bueno: {r.accionCorrectiva.estadoVistoBueno}
                        {r.accionCorrectiva.vistoBuenoPor
                          ? ` (${r.accionCorrectiva.vistoBuenoPor})`
                          : ""}
                      </Text>
                      <Text>{r.accionCorrectiva.descripcion}</Text>
                      {r.accionCorrectiva.medidaInmediata ? (
                        <Text>Medida inmediata: {r.accionCorrectiva.medidaInmediata}</Text>
                      ) : null}
                    </View>
                  ) : null}
                </View>

                <View style={styles.qrCol}>
                  {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image no acepta alt */}
                  <Image style={styles.qrImg} src={r.qrDataUrl} />
                  <Text style={styles.qrCodeText}>{r.codigoVerificacion}</Text>
                </View>
              </View>

              <View style={styles.signBar}>
                <Text>
                  Firmado electrónicamente por {r.firmanteNombre} · {r.firmadoEnLima} ·{" "}
                  {r.cantidadEvidencias} evidencia(s)
                </Text>
                <Text style={styles.hashText}>SHA-256: {r.hash}</Text>
              </View>
            </View>
          ))
        )}

        <View style={styles.footer} fixed>
          <Text>Kitchen · Registros sanitarios RM 1020-2010/MINSA · Ley 27269</Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `Página ${pageNumber} de ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  );
}

export async function generarQrDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, {
    margin: 1,
    width: 140,
    errorCorrectionLevel: "M",
  });
}

export async function renderizarExpedientePdfBuffer(
  datos: DatosExpedientePdf,
): Promise<Buffer> {
  return renderToBuffer(<ExpedientePdfDocument datos={datos} />);
}

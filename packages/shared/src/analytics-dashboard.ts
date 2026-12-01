export type OperationalKpiCategory =
  | "OPERATIONS"
  | "LOGISTICS"
  | "AUDIT"
  | "INCIDENTS"
  | "WORKFORCE";

export type OperationalKpiStatus = "ON_TRACK" | "AT_RISK" | "CRITICAL";

export type DashboardWidgetType =
  | "COUNTER"
  | "BAR_CHART"
  | "LINE_CHART"
  | "GAUGE";

/**
 * Calcula o status de um KPI com base no valor atual e meta.
 * Para métricas onde maior é melhor (ex: taxa de presença, urnas lacradas):
 * - >= 95% da meta: ON_TRACK
 * - 80% a 94%: AT_RISK
 * - < 80%: CRITICAL
 *
 * Para métricas onde menor é melhor (ex: incidentes abertos, MTTR):
 * - <= 100% da meta: ON_TRACK
 * - 101% a 120%: AT_RISK
 * - > 120%: CRITICAL
 */
export function calculateKpiStatus(
  currentValue: number,
  targetValue: number,
  higherIsBetter: boolean = true,
): OperationalKpiStatus {
  if (targetValue === 0) {
    return currentValue === 0 ? "ON_TRACK" : "CRITICAL";
  }

  if (higherIsBetter) {
    const ratio = (currentValue / targetValue) * 100;
    if (ratio >= 95) return "ON_TRACK";
    if (ratio >= 80) return "AT_RISK";
    return "CRITICAL";
  } else {
    const ratio = (currentValue / targetValue) * 100;
    if (ratio <= 100) return "ON_TRACK";
    if (ratio <= 120) return "AT_RISK";
    return "CRITICAL";
  }
}

/**
 * Converte um conjunto de registros em formato CSV com cabeçalhos.
 */
export function convertToCsv(records: Array<Record<string, any>>): string {
  if (!records || records.length === 0) return "";

  const headers = Object.keys(records[0]);
  const headerLine = headers.join(",");

  const rows = records.map((record) =>
    headers
      .map((header) => {
        const val = record[header];
        if (val === null || val === undefined) return "";
        const str = String(val);
        if (str.includes(",") || str.includes('"') || str.includes("\n")) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      })
      .join(","),
  );

  return [headerLine, ...rows].join("\n");
}

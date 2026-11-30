export interface OperationalKpiItem {
  id: string;
  code: string;
  name: string;
  category: "OPERATIONS" | "LOGISTICS" | "AUDIT" | "INCIDENTS" | "WORKFORCE";
  description?: string | null;
  currentValue: number;
  targetValue: number;
  unit: string;
  status: "ON_TRACK" | "AT_RISK" | "CRITICAL";
  electionId?: string | null;
  calculatedAt: string;
}

export interface DashboardWidgetItem {
  id: string;
  title: string;
  widgetType: "COUNTER" | "BAR_CHART" | "LINE_CHART" | "GAUGE";
  kpiCode?: string | null;
  displayOrder: number;
  width: number;
  config?: any;
}

export interface ReportExportLogItem {
  id: string;
  format: string;
  reportName: string;
  recordsCount: number;
  filters?: any;
  exportedBy: string;
  exportedAt: string;
}

export interface AnalyticsOverview {
  totalKpis: number;
  onTrackCount: number;
  atRiskCount: number;
  criticalCount: number;
  kpis: OperationalKpiItem[];
  widgets: DashboardWidgetItem[];
}

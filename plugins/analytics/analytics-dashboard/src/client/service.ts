import { apiClient } from "@eops/api-client";
import type {
  AnalyticsOverview,
  DashboardWidgetItem,
  OperationalKpiItem,
  ReportExportLogItem,
} from "../types";

export const analyticsDashboardApi = {
  async getOverview(electionId?: string): Promise<AnalyticsOverview> {
    const q = electionId ? `?electionId=${encodeURIComponent(electionId)}` : "";
    return apiClient.get<AnalyticsOverview>(`/analytics-dashboard/overview${q}`);
  },

  async listKpis(params: { category?: string; status?: string } = {}): Promise<OperationalKpiItem[]> {
    const query = new URLSearchParams();
    if (params.category) query.set("category", params.category);
    if (params.status) query.set("status", params.status);

    const suffix = query.toString() ? `?${query.toString()}` : "";
    return apiClient.get<OperationalKpiItem[]>(`/analytics-dashboard/kpis${suffix}`);
  },

  async createKpi(data: {
    code: string;
    name: string;
    category: string;
    description?: string;
    currentValue: number;
    targetValue: number;
    unit?: string;
    higherIsBetter?: boolean;
  }): Promise<OperationalKpiItem> {
    return apiClient.post<OperationalKpiItem>("/analytics-dashboard/kpis", data);
  },

  async updateKpi(
    id: string,
    data: {
      currentValue?: number;
      targetValue?: number;
      higherIsBetter?: boolean;
    },
  ): Promise<OperationalKpiItem> {
    return apiClient.patch<OperationalKpiItem>(`/analytics-dashboard/kpis/${encodeURIComponent(id)}`, data);
  },

  async listWidgets(): Promise<DashboardWidgetItem[]> {
    return apiClient.get<DashboardWidgetItem[]>("/analytics-dashboard/widgets");
  },

  async exportReport(data: {
    reportName: string;
    format: "CSV" | "JSON";
    filters?: any;
  }): Promise<{ log: ReportExportLogItem; payload: string }> {
    return apiClient.post<{ log: ReportExportLogItem; payload: string }>(
      "/analytics-dashboard/exports",
      data,
    );
  },

  async listExports(): Promise<ReportExportLogItem[]> {
    return apiClient.get<ReportExportLogItem[]>("/analytics-dashboard/exports");
  },
};

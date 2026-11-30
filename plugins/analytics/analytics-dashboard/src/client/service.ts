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
    const res = await apiClient.get<AnalyticsOverview>(`/analytics-dashboard/overview${q}`);
    return res.data;
  },

  async listKpis(params: { category?: string; status?: string } = {}): Promise<OperationalKpiItem[]> {
    const query = new URLSearchParams();
    if (params.category) query.set("category", params.category);
    if (params.status) query.set("status", params.status);

    const suffix = query.toString() ? `?${query.toString()}` : "";
    const res = await apiClient.get<OperationalKpiItem[]>(`/analytics-dashboard/kpis${suffix}`);
    return res.data;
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
    const res = await apiClient.post<OperationalKpiItem>("/analytics-dashboard/kpis", data);
    return res.data;
  },

  async updateKpi(
    id: string,
    data: {
      currentValue?: number;
      targetValue?: number;
      higherIsBetter?: boolean;
    },
  ): Promise<OperationalKpiItem> {
    const res = await apiClient.patch<OperationalKpiItem>(`/analytics-dashboard/kpis/${encodeURIComponent(id)}`, data);
    return res.data;
  },

  async listWidgets(): Promise<DashboardWidgetItem[]> {
    const res = await apiClient.get<DashboardWidgetItem[]>("/analytics-dashboard/widgets");
    return res.data;
  },

  async exportReport(data: {
    reportName: string;
    format: "CSV" | "JSON";
    filters?: any;
  }): Promise<{ log: ReportExportLogItem; payload: string }> {
    const res = await apiClient.post<{ log: ReportExportLogItem; payload: string }>(
      "/analytics-dashboard/exports",
      data,
    );
    return res.data;
  },

  async listExports(): Promise<ReportExportLogItem[]> {
    const res = await apiClient.get<ReportExportLogItem[]>("/analytics-dashboard/exports");
    return res.data;
  },
};

import type { PluginClient } from "@eops/plugin-sdk";
import { analyticsDashboardManifest } from "./manifest";
import {
  AnalyticsDashboardPage,
  OperationalKpisManagementPage,
  ReportExportsPage,
} from "./client/pages";

export const analyticsDashboardPlugin: PluginClient = {
  manifest: analyticsDashboardManifest,
  routes: [
    {
      path: "/analytics-dashboard",
      component: AnalyticsDashboardPage,
    },
    {
      path: "/analytics-dashboard/kpis",
      component: OperationalKpisManagementPage,
    },
    {
      path: "/analytics-dashboard/exports",
      component: ReportExportsPage,
    },
  ],
};

export default analyticsDashboardPlugin;
export * from "./types";
export * from "./manifest";

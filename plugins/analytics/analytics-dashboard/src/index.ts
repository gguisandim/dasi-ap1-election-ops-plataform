import type { PlatformPlugin } from "@eops/plugin-sdk";
import { analyticsDashboardManifest } from "./manifest";
import {
  AnalyticsDashboardPage,
  OperationalKpisManagementPage,
  ReportExportsPage,
} from "./client/pages";

export const analyticsDashboardPlugin: PlatformPlugin = {
  manifest: analyticsDashboardManifest,
  routes: [
    {
      path: "/analytics-dashboard",
      Component: AnalyticsDashboardPage,
    },
    {
      path: "/analytics-dashboard/kpis",
      Component: OperationalKpisManagementPage,
    },
    {
      path: "/analytics-dashboard/exports",
      Component: ReportExportsPage,
    },
  ],
};

export default analyticsDashboardPlugin;
export * from "./types";
export * from "./manifest";

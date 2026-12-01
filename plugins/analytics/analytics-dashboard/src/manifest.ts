import type { PluginManifest } from "@eops/plugin-sdk";

export const analyticsDashboardManifest: PluginManifest = {
  id: "analytics-dashboard",
  name: "Painel de Análise Operacional",
  shortName: "Análise",
  description: "Painel executivo de indicadores-chave (KPIs), widgets interativos e exportação de dados analíticos.",
  category: "analytics",
  navigationGroup: "planning",
  navigationIcon: "chart",
  icon: "chart",
  version: "0.1.0",
  status: "beta",
  route: "/analytics-dashboard",
  permissions: ["analytics.read"],
};

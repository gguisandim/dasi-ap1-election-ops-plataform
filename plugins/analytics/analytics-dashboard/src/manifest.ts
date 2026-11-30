import type { PluginManifest } from "@eops/plugin-sdk";

export const analyticsDashboardManifest: PluginManifest = {
  id: "analytics-dashboard",
  name: "Painel de Análise Operacional",
  description: "Painel executivo de indicadores-chave (KPIs), widgets interativos e exportação de dados analíticos.",
  version: "0.1.0",
  category: "analytics",
  author: "Election Ops Platform",
  entrypoint: "/analytics-dashboard",
  navigation: [
    {
      title: "Painel Analítico",
      path: "/analytics-dashboard",
      icon: "BarChart3",
      permission: "analytics.read",
      children: [
        {
          title: "Visão Geral",
          path: "/analytics-dashboard",
          permission: "analytics.read",
        },
        {
          title: "Indicadores (KPIs)",
          path: "/analytics-dashboard/kpis",
          permission: "analytics.read",
        },
        {
          title: "Central de Exportação",
          path: "/analytics-dashboard/exports",
          permission: "analytics.read",
        },
      ],
    },
  ],
  routes: [
    {
      path: "/analytics-dashboard",
      permission: "analytics.read",
    },
    {
      path: "/analytics-dashboard/kpis",
      permission: "analytics.read",
    },
    {
      path: "/analytics-dashboard/exports",
      permission: "analytics.read",
    },
  ],
  permissions: [
    {
      key: "analytics.read",
      name: "Visualizar métricas e KPIs",
      description: "Permite visualizar dashboards analíticos, gráficos e indicadores.",
    },
    {
      key: "analytics.manage",
      name: "Gerenciar KPIs e widgets",
      description: "Permite cadastrar ou editar metas de KPIs e organizar widgets.",
    },
    {
      key: "analytics.export",
      name: "Exportar dados analíticos",
      description: "Permite emitir relatórios estruturados em CSV e JSON.",
    },
  ],
};

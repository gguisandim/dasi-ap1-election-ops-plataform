import type { PluginManifest } from "@eops/plugin-sdk";

export const manifest: PluginManifest = {
  id: "contingency-supplies",
  name: "Contingência e Suprimentos",
  shortName: "Contingência",
  description:
    "Chamados de contingência, urnas de reserva, lacres, transferência de MR e estoque de suprimentos críticos.",
  category: "operations",
  navigationGroup: "field-support",
  navigationIcon: "siren",
  navigationOrder: 32,
  icon: "◈",
  version: "0.1.0",
  status: "beta",
  route: "/contingency-supplies",
  permissions: ["contingency.read"],
};

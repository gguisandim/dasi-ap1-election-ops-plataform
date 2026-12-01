import type { PluginManifest } from "@eops/plugin-sdk";

export const manifest: PluginManifest = {
  id: "poll-workers",
  name: "Mesários e Convocações",
  shortName: "Mesários",
  description: "Cadastro, convocações, formação e presença nas mesas eleitorais.",
  category: "operations",
  navigationGroup: "field-support",
  navigationIcon: "users",
  navigationOrder: 33,
  icon: "♟",
  version: "0.1.0",
  status: "beta",
  route: "/poll-workers",
  permissions: ["poll-workers.read"],
};

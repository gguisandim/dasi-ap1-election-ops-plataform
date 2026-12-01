import type { PluginManifest } from "@eops/plugin-sdk";

export const urnaIntegrityManifest: PluginManifest = {
  id: "urna-integrity",
  name: "Auditoria de Urnas",
  shortName: "Urnas",
  description: "Auditoria de integridade, votação paralela e conferência criptográfica de urnas eletrônicas.",
  category: "operations",
  navigationGroup: "electoral-structure",
  navigationIcon: "shield-check",
  icon: "shield-check",
  version: "0.1.0",
  status: "beta",
  route: "/urna-integrity",
  permissions: ["urna-integrity.read"],
};

import type { PluginManifest } from "@eops/plugin-sdk";

export const urnaIntegrityManifest: PluginManifest = {
  id: "urna-integrity",
  name: "Auditoria de Urnas",
  description: "Auditoria de integridade, votação paralela e conferência criptográfica de urnas eletrônicas.",
  version: "0.1.0",
  category: "operations",
  author: "Election Ops Platform",
  entrypoint: "/urna-integrity",
  navigation: [
    {
      title: "Auditoria de Urnas",
      path: "/urna-integrity",
      icon: "ShieldCheck",
      permission: "urna-integrity.read",
      children: [
        {
          title: "Painel Geral",
          path: "/urna-integrity",
          permission: "urna-integrity.read",
        },
        {
          title: "Sessões de Auditoria",
          path: "/urna-integrity/sessions",
          permission: "urna-integrity.read",
        },
        {
          title: "Hashes de Lacração",
          path: "/urna-integrity/digests",
          permission: "urna-integrity.read",
        },
      ],
    },
  ],
  routes: [
    {
      path: "/urna-integrity",
      permission: "urna-integrity.read",
    },
    {
      path: "/urna-integrity/sessions",
      permission: "urna-integrity.read",
    },
    {
      path: "/urna-integrity/sessions/new",
      permission: "urna-integrity.manage",
    },
    {
      path: "/urna-integrity/sessions/:id",
      permission: "urna-integrity.read",
    },
    {
      path: "/urna-integrity/digests",
      permission: "urna-integrity.read",
    },
  ],
  permissions: [
    {
      key: "urna-integrity.read",
      name: "Consultar auditorias de urna",
      description: "Permite visualizar sessões de integridade, votos simulados e relatórios.",
    },
    {
      key: "urna-integrity.manage",
      name: "Gerenciar auditorias de urna",
      description: "Permite criar sessões, registrar lotes de cédulas e digitar votos.",
    },
    {
      key: "urna-integrity.audit",
      name: "Auditar e concluir sessões",
      description: "Permite validar hashes criptográficos, reconciliar Boletins de Urna e homologar atas.",
    },
  ],
};

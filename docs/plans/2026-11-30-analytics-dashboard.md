# Painel de Análise Operacional e KPIs

## Objetivo

Implementar o plugin de Painel de Análise Operacional e KPIs (`plugins/analytics/analytics-dashboard`), fornecendo centralização de indicadores de desempenho em tempo real, widgets analíticos customizáveis e exportação estruturada de relatórios em formatos abertos (CSV, JSON).

## SPEC Gate

`EXISTING_SPEC_OK` — [SPEC aprovada](../../SPEC/2026-11-29-analytics-dashboard.md), originalmente proposta em `9e77af1` e atualizada para execução normativa.

## Fases

| Fase | Arquivos previstos | Responsável |
| --- | --- | --- |
| Contratos e Modelagem | Prisma schema, permissões RBAC em `@eops/security`, contratos de eventos em `@eops/event-bus`, contratos compartilhados em `@eops/shared` | Agente Orquestrador / Especificador |
| Backend do Plugin | Módulo, service, controller, DTOs e regras em `plugins/analytics/analytics-dashboard/src/server/`, registro em `apps/api/src/app.module.ts` | Agente Implementador |
| Frontend do Plugin | Dashboard executivo, visualizador de KPIs, gráficos responsivos, exportador de relatórios e registro no `pluginRegistry.ts` | Agente Implementador |
| Testes | Testes unitários de cálculo de KPIs, testes do serviço e endpoints | Agente de Testes |
| Validações e Entrega | `spec:check`, `check:boundaries`, testes unitários, commits locais e handoff | Agente Especificador / Commitador |

## Critérios de Aceite e Validação

- Consulta de KPIs com apuração automática de status (`ON_TRACK`, `AT_RISK`, `CRITICAL`).
- Criação e atualização de widgets customizáveis do dashboard.
- Exportação de dados operacionais nos formatos CSV e JSON.
- Autorização RBAC estrita com `analytics.read`, `analytics.manage`, `analytics.export`.
- Validações de integridade de workspace e rastreabilidade Git.

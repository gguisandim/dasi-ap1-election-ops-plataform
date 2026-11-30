# Execution issues — gestão de mesários

## ISSUE-001 — Modelos de referência indisponíveis

- Categoria: `TOOL_LIMITATION`.
- Preflight: `RELATED_NON_BLOCKING`.
- Evidência: os agentes com histórico completo herdam o modelo da sessão do Codex. O despacho não disponibiliza os modelos OpenCode de referência nem permite fixar Astra low com o histórico completo.
- Contorno: orquestração, implementação e testes em agentes com responsabilidades distintas. Identificador disponível `codex/gpt-6`.
- Estado: `open`. Reavaliar em ambiente que ofereça os modelos de referência.

## ISSUE-002 — Sincronização de exports CJS com múltiplos re-exports no server

- Categoria: `REPO_DIVERGENCE`.
- Preflight: `BLOCKS_CURRENT_TASK`.
- Evidência: `scripts/sync-server-workspace-dist.mjs` capturava apenas o primeiro specifier via `match(/from\s+["'](.+)["']/)`. Quando um plugin exporta múltiplos elementos em `server/index.ts` (ex.: `NotificationsModule` e `NotificationsService`), apenas o primeiro era reexportado no dist CJS, gerando falha em tempo de execução na injeção do NestJS.
- Contorno: ajuste no script para coletar todos os specifiers únicos e agregar os exports via `Object.assign(module.exports, ...)`.
- Estado: `resolved`.

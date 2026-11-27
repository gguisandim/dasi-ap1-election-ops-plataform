# Profundidade e integração

## Objetivo

Corrigir o isolamento dos ativos e da auditoria e verificar os fluxos entre simulador, Command Center, relatórios e auditoria conforme a SPEC atualizada no commit `2e623c3`.

## SPEC Gate

`EXISTING_SPEC_OK` — [SPEC de Profundidade e Integração](../../SPEC/2026-10-06-platform-depth-integration.md).

## Fases

| Fase | Arquivos previstos | Aceite e validação | Modelo designado |
| --- | --- | --- | --- |
| Restauração | Serviço do simulador e testes adjacentes | Execuções secas preservam ativos. Execuções aplicadas restauram o primeiro estado real, no cenário e no fluxo legado. | `openai/gpt-6-astra` (low) para implementação, papel de testes no ambiente disponível |
| Auditoria | Contratos do Event Bus, publicação do simulador, consumidor e consultas de auditoria, testes adjacentes | Identidade do run chega à auditoria. Leituras operacionais omitem efeitos simulados e preservam eventos reais e lifecycle conforme RBAC. | `openai/gpt-6-astra` (low) para implementação, papel de testes no ambiente disponível |
| Reports | Contrato compartilhado de filtros, controller de exportação, serviço de visões e métricas, testes adjacentes | CSV e PDF preservam o opt-in da visão. Séries e drill-down respeitam a janela filtrada sem alterar o alinhamento dos buckets. | `openai/gpt-6-astra` (low) para implementação, papel de testes no ambiente disponível |
| Fluxo integrado | `tests/e2e/flows/` e configuração Playwright se necessário | Mesmo pleito e janela. Verificar Command Center, opt-in de Reports, JSON/CSV/PDF, visões privadas e correlação na auditoria. Executar duas vezes com build atual e PostgreSQL isolado. | Papel de testes no ambiente disponível |
| Entrega | Commits locais por unidade e registro de validação | Conferir diff, SPEC, fronteiras, tipos, lint, testes e build. Registrar LOC real quando disponível. | Codex, modelo exato indisponível para a orquestração |

## Preflight e go/no-go

- Isolamento de dados: `RELATED_NON_BLOCKING` para desenvolvimento isolado. A restauração não pode sobrescrever estado com base em evento que não aplicou efeito.
- PostgreSQL: `RELATED_NON_BLOCKING` para código e testes sem banco. A ausência de banco de teste migrado e semeado bloqueia o aceite E2E. Antes de executar a suíte, confirmar que o banco é descartável e que não há API ou preview de outro checkout.
- cloc: `RELATED_NON_BLOCKING`. Registrar a saída oficial ou a falha do executável.
- Seguir os contratos existentes e preservar RBAC. Divergência normativa retorna à orquestração antes de integrar a mudança.

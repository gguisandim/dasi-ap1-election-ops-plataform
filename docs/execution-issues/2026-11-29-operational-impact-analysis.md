# Execution issues — Análise de impacto de indisponibilidades

## Contexto

- Data: 2026-11-29
- SPEC: `SPEC/2026-11-29-operational-impact-analysis.md`
- Agente: `opencode/deepseek-v4.1-flash-free` (SPEC, implementação, testes e validação)
- Escopo: Central de Comando

## ISSUE-001 — Implementador designado indisponível

- Categoria: `TOOL_LIMITATION`
- Severidade: `non-blocking`
- Etapa: implementação
- Classificação no preflight: `RELATED_NON_BLOCKING`
- Evidência: o subagente com `openai/gpt-6-astra#low` falhou com `subscription_sharing_usage_limit_exceeded`.
- Impacto: o modelo designado para implementação não pôde executar. A implementação foi feita no modelo desta sessão, reduzindo a separação de papéis prevista na SPEC de orquestração.
- Contorno: código de produto, testes e validação executados por `opencode/deepseek-v4.1-flash-free`, com a divergência registrada no README e no handoff.
- Estado: `not-actionable` nesta execução. Reavaliar quando a cota do modelo designado estiver disponível.

## ISSUE-002 — E2E sem infraestrutura local

- Categoria: `DATA_OR_INFRA`
- Severidade: `non-blocking`
- Etapa: validação
- Classificação no preflight: `RELATED_NON_BLOCKING`
- Evidência: a API em `http://127.0.0.1:3001` recusou conexão durante a validação.
- Impacto: o fluxo E2E da página e dos endpoints não foi executado nesta sessão.
- Contorno: testes unitários do serviço e do contrato, typecheck, lint e build; a pendência está declarada na SPEC.
- Estado: `not-actionable` nesta execução. Reexecutar `npm run e2e` com aplicação e banco inicializados.

## ISSUE-003 — Trailer da SPEC fora do bloco final

- Categoria: `SPEC_TRACEABILITY`
- Severidade: `non-blocking`
- Etapa: validação de rastreabilidade
- Classificação no preflight: `RELATED_NON_BLOCKING`
- Evidência: `npm run spec:check -- d76b80b..HEAD` acusou zero trailers `Agent:` no commit `4717fde`, embora o trailer existisse separado do `Spec:` por uma linha em branco.
- Impacto: a checagem de intervalo falhava mesmo com a checagem de `HEAD` aprovada.
- Correção: reescrita local autorizada do commit da SPEC para manter `Agent:` e `Spec:` no mesmo bloco final. O intervalo passou a validar os três commits.
- Estado: `resolved`.

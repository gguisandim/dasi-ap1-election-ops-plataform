# Execution issues — Habilitação operacional de integrante

## Contexto

- Data: 2026-11-29
- SPEC: `SPEC/2026-11-29-member-operational-qualification.md`
- Agente: `codex/model-unavailable` (orquestração)
- Escopo: Equipes de Campo

## ISSUE-001 — Modelo de referência indisponível

- Categoria: `TOOL_LIMITATION`
- Severidade: `non-blocking`
- Etapa: descoberta
- Classificação no preflight: `RELATED_NON_BLOCKING`
- Evidência: a ferramenta de subagentes oferece modelos GPT, sem a opção `opencode/deepseek-v4.1-flash-free` para o papel Especificador, commitador e testes.
- Impacto: o modelo de referência não pode ser fixado nesta execução.
- Contorno: agente separado com modelo herdado, cujo identificador exato não foi exposto pela ferramenta. A divergência segue a regra de modelo real da SPEC de orquestração.
- Estado: `not-actionable` nesta execução. Reavaliar quando a ferramenta oferecer a opção de referência ou expuser o identificador do modelo herdado.

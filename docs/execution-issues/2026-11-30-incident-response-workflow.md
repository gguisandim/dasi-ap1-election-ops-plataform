# Execution issues — incident-response-workflow

## Contexto

- Data: 2026-11-30
- Prompt/sessão: implementação da SPEC de fluxo de resposta a incidentes
- SPEC: `SPEC/2026-11-29-incident-response-workflow.md`
- Agente: `model-unavailable`
- Escopo: plugin `incidents`, Event Bus, Prisma e validações

---

## ISSUE-001

### Categoria

SPEC_TRACEABILITY

### Severidade

non-blocking

### Etapa

validação

### Problema observado

`npm run spec:check` rejeita o commit de atualização da SPEC `cd3f9ab`, embora
o texto exibido pelo Git contenha `Agent:` e `Spec:`. Os trailers foram
gravados em blocos separados por linhas vazias; `git interpret-trailers`
considera somente o último bloco e o verificador deixa de enxergar `Agent:`.

### Evidência

`npm run spec:check` retorna: `expected exactly one Agent trailer, found 0`
para `cd3f9abb70890c98a0153b6f30c9c81b4fb88638`.

### O que era esperado

Os commits de SPEC deveriam passar no verificador de rastreabilidade do
repositório.

### Impacto

O commit histórico continua inválido quando incluído explicitamente em um
range de rastreabilidade. A validação obrigatória de `HEAD` voltou a passar
após os commits novos, que usam trailers contíguos.

### Contorno utilizado

Os novos commits desta entrega usam trailers contíguos. Corrigir os commits
históricos exige reescrita de histórico, que não foi autorizada nesta sessão.

### Correção estrutural sugerida

Autorizar a reescrita dos commits `c23fef8` e `cd3f9ab` para manter os
trailers em um único bloco, ou decidir formalmente se o verificador deve
aceitar esse formato legado.

### Estado

partially-resolved

### Decisão e evidência de encerramento

Não houve reescrita de histórico. `npm run spec:check` passou para o `HEAD`
em `e8656c1`; `npm run spec:check -- cd3f9ab..01030cd` confirmou o commit
funcional desta entrega. O range que inclua `cd3f9ab` permanece pendente de
decisão sobre reescrita ou compatibilidade do verificador.

---

## ISSUE-002

### Categoria

VALIDATION

### Severidade

non-blocking

### Etapa

validação

### Problema observado

A suíte unitária completa falha em teste fora deste escopo e a execução E2E
completa ficou bloqueada após falhar no fluxo pré-existente do mapa operacional.

### Evidência

`npm test`: `ClosureReconciliationService — abertura — gera códigos distintos
para eleições diferentes do mesmo ano`, com `expected 1 to be 2`.
`npx playwright test` executou os primeiros nove cenários, incluindo o novo
workflow de incidentes com sucesso, e parou em
`operations-flow-navega-do-pleito-ao-local-e-volta-pelo-mapa-chromium`; o
artefato registra a tela do mapa sem o marcador individual esperado.

### O que era esperado

As suítes globais deveriam terminar sem depender de estado externo ou de uma
representação instável de marcadores agrupados no mapa.

### Impacto

Não foi possível declarar sucesso da suíte integral; as validações direcionadas
do escopo passaram.

### Contorno utilizado

Foram executados com sucesso os 15 testes unitários dos serviços novos, a
medição de cobertura e o E2E direcionado do workflow de tickets.

### Correção estrutural sugerida

Corrigir a geração de código da conciliação e tornar o teste de mapa resiliente
ao agrupamento de marcadores; executar a suíte integral novamente em tarefa
própria.

### Estado

open

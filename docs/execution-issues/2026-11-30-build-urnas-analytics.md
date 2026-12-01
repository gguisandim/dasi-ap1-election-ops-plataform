# Execution issues — correção de build de urnas e analytics

## Contexto

- Data: 2026-11-30
- Prompt/sessão: correção de erros de build em `urna-integrity` e `analytics-dashboard`
- SPEC: `SPEC/2026-11-29-auditoria-integridade-urnas.md` e `SPEC/2026-11-29-analytics-dashboard.md`
- Agente: `copilot/model-unavailable`
- Escopo: alinhamento dos plugins aos contratos atuais de segurança, Event Bus, SDK e cliente HTTP

---

## ISSUE-001

### Categoria

VALIDATION

### Severidade

non-blocking

### Etapa

validação

### Problema observado

`npm run lint` falha com 28 erros preexistentes, principalmente
`@typescript-eslint/no-explicit-any` e um import não utilizado. A falha não
impede o build dos plugins ou da aplicação, mas deixa o gate global de lint
pendente.

### Evidência

`npm run lint`: 28 problemas (28 erros, 0 avisos); a execução anterior
identificou violações em arquivos ou linhas não alterados por esta correção.

### O que era esperado

O lint global deveria terminar sem erros para permitir declarar todos os gates
de qualidade verdes.

### Impacto

Não é possível declarar a validação global completa nem inferir prontidão de
deploy a partir do build aprovado.

### Contorno utilizado

O build, os testes focados dos dois plugins e a checagem de fronteiras foram
executados separadamente. Os erros de lint não relacionados foram preservados.

### Correção estrutural sugerida

Tratar as violações de lint em tarefa própria e executar novamente
`npm run lint`.

### Estado

open

### Decisão e evidência de encerramento

Permanece aberto: a correção atual limita-se aos contratos que bloqueavam o
build. Reavaliar após corrigir as violações listadas pelo lint global.

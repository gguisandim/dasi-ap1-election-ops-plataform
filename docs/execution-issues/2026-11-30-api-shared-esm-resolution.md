# Execution issues — resolução ESM de `@eops/shared` no desenvolvimento

## Contexto

- Data: 2026-11-30
- Prompt/sessão: inicialização local da API após a correção dos plugins
- SPEC Gate: `SPEC_EXEMPT` — correção do launcher de desenvolvimento, sem mudança funcional ou normativa
- Agente: `copilot/model-unavailable`
- Escopo: resolução de módulos TypeScript no processo de desenvolvimento da API

---

## ISSUE-001

### Categoria

REPO_DIVERGENCE

### Severidade

blocking

### Etapa

runtime

### Problema observado

O processo de desenvolvimento iniciava o JavaScript compilado com o resolver
ESM nativo do Node, enquanto `@eops/shared` expõe `src/index.ts` e usa imports
relativos sem extensão. No Node 24, o resolver não encontrou `src/auth`.

### Evidência

`npm run dev` encerrava a API com `ERR_MODULE_NOT_FOUND`, procurando
`packages/shared/src/auth` a partir de `packages/shared/src/index.ts`.
`node --import=tsx` resolveu `@eops/shared` com sucesso a partir do workspace
`apps/api`.

### O que era esperado

O launcher local deveria resolver os entrypoints fonte TypeScript declarados
pelos packages e iniciar a API.

### Impacto

A API não iniciava localmente; o watcher permanecia aguardando alterações.

### Contorno utilizado

O runtime do servidor passou a pré-carregar `tsx`, preservando o watcher do
Node e sem alterar os entrypoints públicos.

### Correção estrutural sugerida

Manter o launcher da API compatível com os entrypoints TypeScript usados em
desenvolvimento e documentar a distinção para os artefatos CommonJS de
produção.

### Estado

partially-resolved

### Decisão e evidência de encerramento

O script `start:dev` agora usa `node --import=tsx --watch`; o comportamento do
loader foi confirmado com uma importação direta de `@eops/shared` a partir de
`apps/api`, e o typecheck da API passou. `docs/PLUGIN_ARCHITECTURE.md` registra
o modo de desenvolvimento. A confirmação de `/api/health` depende de reiniciar
o watcher que já estava em execução; reavaliar após essa verificação.

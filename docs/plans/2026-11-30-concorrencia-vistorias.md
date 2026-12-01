# Plano — concorrência de vistorias

Data: 2026-11-30

Objetivo: concluir a concorrência otimista do agregado de vistoria e validar os fluxos existentes.

SPEC Gate: EXISTING_SPEC_OK. SPEC: `SPEC/2026-11-17-vistoria-acessibilidade-locais.md`, atualizada em `13e6cde`.

Fases e modelos: orquestração e revisão pelo modelo indisponível desta sessão; implementação de serviço, schema e migração por `openai/gpt-6-astra`; contratos e cliente por `openai/gpt-6-astra`; testes por modelo indisponível nesta sessão. Os modelos de referência de orquestração e testes previstos pela governança não estão disponíveis neste runtime.

1. Revisar diferenças existentes e implementação transacional em `packages/database/prisma/` e no servidor do plugin.
2. Migrar contratos e cliente do plugin para `expectedVersion`; preservar compatibilidade de timestamp no servidor.
3. Cobrir regressões unitárias e E2E em arquivos adjacentes e `tests/e2e/flows/`.
4. Executar geração, validações, E2E e medição oficial; atualizar status e métricas somente com evidência real.
5. Revisar alterações e criar commits locais atômicos; push depende de pedido explícito.

Aceite: incremento único e atômico por mutação bem-sucedida; falhas não consomem versão; concorrência obsoleta retorna 409/STALE_VERSION; ambos os contratos de entrada funcionam; clientes novos usam versão; quatro cenários E2E e validações obrigatórias passam.

Riscos: corridas em alterações de entidades filhas, emissão de eventos antes de commit, dependência de PostgreSQL/E2E e restrições locais de Git. Go: validações pertinentes concluídas e diff isolado; no-go: falha relevante, transação incompleta, infraestrutura indisponível sem evidência compensatória ou impossibilidade de isolar alterações.

Execution issues preflight: ISSUE-001 histórico de limitação de modelo é RELATED_NON_BLOCKING; ISSUE-002 de banco foi marcado resolved e será reavaliado pela infraestrutura presente. Outros issues não relacionados são OUT_OF_SCOPE.

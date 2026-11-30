# Conclusão integral — administração e gestão de trabalho

Data: 2026-11-29
Papel: Orquestrador — `codex/model-unavailable`.
SPEC Gate inicial: `EXISTING_SPEC_OK`; reclassificado como `UPDATE_SPEC` em 2026-11-29 após comprovar que eventos administrativos persistidos ficam inacessíveis pela API de auditoria.
SPEC: `SPEC/2026-10-05-platform-administration-work-improvements.md`.
SPEC complementar: `SPEC/2026-10-06-platform-depth-integration.md`, seção 4.7 (mapa de categorias do Audit).

## Objetivo e aceite

Comprovar os AC-01–AC-37, corrigir divergências dentro da SPEC e registrar resultados reais de banco, testes, E2E e gates. Preservar alterações preexistentes de vistoria, ambiente e migrations não versionadas. Não alterar requisitos nem infraestrutura compartilhada.

## Fases e responsáveis

1. Orquestração (`codex/model-unavailable`): preflight, preparação de PostgreSQL isolado, revisão dos critérios e decisões go/no-go. Arquivos: este plano e documentação de execução.
2. Testes/validação (`codex/model-unavailable`, subagente validation): revisar cobertura nos três plugins, completar testes necessários e executar spec:check, boundaries, typecheck, lint, testes, build e db:validate. Arquivos: testes colocados junto ao código e `tests/e2e/flows/platform-administration-work.spec.ts`.
3. Implementação (`openai/gpt-6-astra`, esforço low): corrigir AC-15/19 em `plugins/operations/tasks/src/server/tasks.service.ts`. Depois de atualização normativa previamente commitada pelo papel de SPEC, acrescentar exclusivamente `access: users.read` ao mapa de categorias de `plugins/system/audit/src/server/audit.rules.ts`, preservando `audit.read`, negativa de categorias desconhecidas, subscriber e inferência de entidade. Testes de regressão pertencem ao papel de testes. Uma instância `openai/gpt-6.2-astra` foi interrompida antes de executar comandos ou editar arquivos por seleção incorreta de modelo; não participou da implementação.
4. Testes/commit: executar migrations e E2E em alvo isolado, registrar reconciliação, evidências, métricas e commits atômicos. Arquivos: SPEC (evidências), execution issues e `docs/metrics/LOC-ap2.md`.

Os modelos OpenCode de referência não são oferecidos pelo ambiente; o identificador exato da sessão não está exposto. Não se declara conformidade fictícia. A skill caveman não consta no catálogo instalado; nenhuma implementação será delegada com alegação de uso dessa skill.

## Preflight de execution issues

| Issue | Estado inicial | Classificação |
| --- | --- | --- |
| Parte 3 / ISSUE-001, engine Windows | not-actionable | RELATED_NON_BLOCKING; reavaliar se db:generate falhar |
| Parte 3 / ISSUE-002, migration/banco real | open | BLOCKS_CURRENT_TASK; resolver por validação isolada e verificar estado atual sem escrita no banco compartilhado |
| Parte 3 / ISSUE-003, trailer | partially-resolved | RELATED_NON_BLOCKING; usar identificador aceito e verdadeiro |
| Parte 3 / ISSUE-004, check-ap1 | partially-resolved | OUT_OF_SCOPE; não integra AC-37 |

## Riscos e go/no-go

Não executar reset, seed ou migrations no banco compartilhado. Não incluir migrations locais alheias na validação do histórico versionado. Falha relevante ou infraestrutura ausente impede declarar conclusão integral; falhas externas ficam documentadas. Go para commit somente após revisão do diff, segredos e resultados aplicáveis. Push e reescrita de histórico ficam fora do escopo.

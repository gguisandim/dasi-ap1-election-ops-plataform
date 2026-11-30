# Execution issues — conclusão de administração e gestão de trabalho

## Contexto

- Data: 2026-11-29
- SPEC: `SPEC/2026-10-05-platform-administration-work-improvements.md`
- Agente: `codex/model-unavailable` — orquestração; implementação `openai/gpt-6-astra`, low.
- Escopo: administração de acessos, tarefas, preparação e validação em banco isolado.

## ISSUE-001 — divergência de schema fora do domínio

### Categoria

REPO_DIVERGENCE

### Severidade

non-blocking

### Etapa

validação

### Problema observado

Aplicar todas as 28 migrations versionadas num PostgreSQL 17 vazio termina com sucesso, mas o diff com o schema atual ainda aponta duas diferenças no domínio de escalas: default de `FieldShift.updatedAt` e nome do índice de `FieldShiftTemplateSpecialtyRequirement`.

### Evidência

`prisma migrate deploy` e `prisma migrate status` no schema temporário com migrations versionadas: sucesso, histórico atualizado. `prisma migrate diff --from-url <banco-local-isolado> --to-schema-datamodel packages/database/prisma/schema.prisma --exit-code` exibiu:

```text
FieldShift.updatedAt: default Some(Now) -> None
FieldShiftTemplateSpecialtyRequirement: índice
FieldShiftTemplateSpecialtyRequirement_templateId_specialtyId_k
-> FieldShiftTemplateSpecialtyRequirement_templateId_specialty_key
```

### O que era esperado

Schema atual e histórico versionado sem diferenças residuais.

### Impacto

Não afeta os modelos da SPEC desta tarefa nem impede seus testes. Classificação operacional: `OUT_OF_SCOPE`. Não alegar equivalência global de schema.

### Contorno utilizado

Executar migrations a partir de cópia ignorada em `node_modules/.cache/admin-validation-prisma`, incluindo somente arquivos rastreados por Git. Preservar a migration local não versionada `20261105150127` e o `migration_lock.toml` preexistente.

### Correção estrutural sugerida

Reconciliar o domínio de escalas em tarefa própria, preservando migrations históricas.

### Estado

open

## ISSUE-002 — modelos de referência e skill indisponíveis

### Categoria

TOOL_LIMITATION

### Severidade

non-blocking

### Etapa

descoberta

### Problema observado

O ambiente não oferece os modelos OpenCode de referência nem a skill caveman no catálogo instalado. O identificador exato do modelo da orquestração e dos testes não é exposto. A ferramenta oferece o modelo de implementação `gpt-6-astra` com esforço low.

### Evidência

Catálogo de skills da sessão e modelos disponíveis em `collaboration.spawn_agent`. Implementação delegada explicitamente a `gpt-6-astra`, low; orquestração, revisão e testes identificados como `codex/model-unavailable`.

### O que era esperado

Disponibilidade da configuração de referência do AGENTS.md.

### Impacto

Classificação operacional: `RELATED_NON_BLOCKING`. A separação de revisão, testes e implementação foi preservada, com registro dos modelos reais e sem alegar uso de skill ausente.

### Contorno utilizado

Delegação pelos papéis disponíveis; respostas concisas, artefatos em PT-BR. Instância inicialmente configurada com `gpt-6.2-astra` interrompida antes de qualquer comando ou edição e substituída pelo modelo correto.

### Correção estrutural sugerida

Disponibilizar modelos de referência e skill na ferramenta escolhida, ou definir substituições normativas em tarefa de governança.

### Estado

not-actionable

### Decisão e evidência de encerramento

Limite do catálogo externo, sem correção no código do produto. Reavaliar quando houver mudança de ferramentas instaladas. Não houve alteração normativa incidental.

## ISSUE-003 — eventos administrativos persistidos e invisíveis no Explorer

### Categoria

SPEC_CONFLICT

### Severidade

blocking

### Etapa

validação

### Problema observado

A SPEC de administração exige auditabilidade de eventos `access.*`, mas excluía qualquer mudança no Audit. O Explorer posterior nega categorias sem mapeamento e não incluía `access`. Os eventos são gravados pelo subscriber e ocultados nas consultas, inclusive do administrador.

### Evidência

E2E das transições LOCKED/ACTIVE retornou lista vazia para eventos do usuário de teste. Consulta direta somente leitura ao PostgreSQL isolado confirmou registros com `eventName=access.user_status_changed`, `entityType=access` e `category=access`. `plugins/system/audit/src/server/audit.rules.ts` não mapeava a categoria, e `SPEC/2026-10-06-platform-depth-integration.md` seção 4.7 determina negativa por padrão.

### O que era esperado

Auditoria administrativa consultável por usuário autorizado, preservando a filtragem por domínio.

### Impacto

Classificação operacional: `BLOCKS_CURRENT_TASK`. Não é suficiente remover a asserção de leitura da API para declarar conclusão integral.

### Contorno utilizado

Reclassificar gate para `UPDATE_SPEC`, aprovar exceção restrita ao mapa `access -> users.read` sob a autorização do usuário para conclusão integral e commitar atualização normativa antes da correção. Manter `audit.read`, subscriber, inferência de entidade e negativa de categorias desconhecidas.

### Correção estrutural sugerida

Alinhar SPEC administrativa, mapa normativo do Explorer, implementação e regressões de acesso autorizado/restrito.

### Estado

resolved

### Decisão e evidência de encerramento

Atualização normativa commitada em `5dcf85b` antes da implementação. Correção mínima em `7f9c8f7`: categoria `access` exige `users.read`, mantendo o gate global `audit.read`. Testes unitários de autorização e negativa aprovados; E2E `e651980` aprovado, consultando exatamente dois eventos LOCKED/ACTIVE para o administrador e confirmando categoria restrita para conta com `audit.read` sem `users.read`. Subscriber e inferência de entidade preservados. A rodada final teve 5/5 testes E2E aprovados em 16,6s; suíte global 850 testes aprovada.

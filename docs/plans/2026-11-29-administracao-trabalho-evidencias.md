# Evidências — administração e gestão de trabalho

Data: 2026-11-29.
SPEC principal: `SPEC/2026-10-05-platform-administration-work-improvements.md`.
SPEC complementar: `SPEC/2026-10-06-platform-depth-integration.md`, seção 4.7.
Plano: `2026-11-29-conclusao-integral-administracao-trabalho.md`.

## Revisão dos critérios

Os grupos abaixo combinam revisão de código, testes unitários e integração E2E. Não representam um teste individual para cada critério nem prova exaustiva de concorrência.

| Critérios | Evidência |
| --- | --- |
| AC-01–05 | Catálogo e seed em `packages/security/src/permissions.ts` e `packages/database/prisma/seed.ts`; `roles.service.ts`, `roles.service.test.ts`; E2E criação, permissão inválida e proteção de perfis |
| AC-06–10 | `users.service.ts`, `access-invariants.ts`, `users.service.test.ts`; E2E múltiplos perfis, substituição/remoção, permissões derivadas e LOCKED/ACTIVE |
| AC-11–13 | `auth.guards.test.ts`, catálogo derivado em `roles.service.ts`; E2E mantém o mesmo token ao revogar/restaurar perfil, alterar permissões e bloquear conta; verifica 401/403 |
| AC-14 | `RoleMatrixPage.tsx`; E2E cria perfil por API e confere células de tasks.read/tasks.manage na interface |
| AC-15–16 | `tasks.service.ts`, `tasks.service.test.ts`, quatro regressões novas em `tasks.admin.service.test.ts`; E2E profundidade, herança de localização e bloqueio de conclusão do pai |
| AC-17–20 | `tasks.service.ts`, DTOs e páginas do plugin; E2E checklist interno pendente não impede conclusão, rótulo/marco via PATCH, filtro combinado e privacidade de filtro salvo |
| AC-21 | Testes unitários de lote em `tasks.admin.service.test.ts`; E2E nega chamada sem tasks.manage, rejeita lote com ID inexistente sem alterar a tarefa válida e confirma lote válido |
| AC-22–24 | Regras de dependência, ciclos e agregação em `tasks.service.test.ts`; E2E ciclo rejeitado, leitura de dependências/bloqueio e carga de trabalho |
| AC-25–27 | Funções derivadas em `preparation-checklists.service.ts` e testes colocados junto ao serviço; E2E readiness, bloqueadores, atraso e ON_TRACK após aprovação |
| AC-28–29 | Unitários de versão semântica/nome/snapshot; E2E altera template e adiciona item, confirmando checklist previamente criado inalterado |
| AC-30–31 | Unitários de overview e aprovação; E2E testa responsável, item obrigatório, evidência, item opcional bloqueado, aprovação com prazo vencido, repetição rejeitada e linha real na visão consolidada |
| AC-32 | Testes focados confirmam emissão condicional de readiness_changed/blocker_detected e evento único de lote; contratos em `packages/event-bus/src/contracts.ts` |
| AC-33 | Subscriber existente preservado; regressão de categoria em `audit.rules.test.ts`; E2E exige exatamente dois eventos de status e verifica leitura restrita sem users.read |
| AC-34 | `npm.cmd run check:boundaries`: 38 workspaces, sem import interno entre workspaces |
| AC-35 | Migration original preservada e aplicada, junto às outras 27 migrations versionadas, em PostgreSQL 17 isolado |
| AC-36 | Sete arquivos de testes nos três plugins; quatro regressões de edição de pleito adicionadas, além da regressão de autorização de auditoria |
| AC-37 | Gates e comandos registrados abaixo; nenhum sucesso é inferido da simples presença de código |

## Banco isolado

Container `eops-admin-validation-20261129`, PostgreSQL 17, publicação somente em `127.0.0.1:55439`. Nenhuma migration, seed ou escrita de teste foi executada contra o banco compartilhado.

O container foi parado após a validação, mantendo os dados para reprodução. Para retomar, usar `docker start eops-admin-validation-20261129` e apontar explicitamente `DATABASE_URL` para esse banco local antes de iniciar o E2E; não depender do alvo configurado no `.env`.

Para separar alterações preexistentes, foi copiado o schema atual e somente o histórico de migrations rastreado por `git ls-files` para `node_modules/.cache/admin-validation-prisma`. O `migration_lock.toml` temporário declara o provider PostgreSQL. Os arquivos temporários e artefatos de execução são ignorados e não integram os commits.

```text
prisma migrate deploy: 28 migrations aplicadas com sucesso
prisma migrate status: Database schema is up to date!
npm.cmd run db:seed: 1 pleito, 4 zonas, 32 locais e 208 seções
```

Uma comparação adicional entre banco migrado e schema encontrou somente duas divergências antigas de escalas (default e nome de índice), documentadas em execution issue próprio. Não se declara equivalência global dos schemas nem resolução da divergência do banco remoto.

## Camadas de validação

- Unitário: testes colocados junto aos serviços e regras dos domínios envolvidos.
- Integração: chamadas HTTP reais da API, Prisma e Event Bus, com dados criados pelos próprios testes no banco dedicado.
- E2E: `tests/e2e/flows/platform-administration-work.spec.ts`, incluindo Chromium/Edge e dados reais na matriz e no overview. Não foi executada a suíte E2E inteira de módulos alheios.

## Gates finais e commits

| Comando | Resultado real |
| --- | --- |
| `npm.cmd run spec:check -- 9e77af1..HEAD` após e651980 | PASS, quatro commits |
| `npm.cmd run check:boundaries` | PASS, 38 workspaces |
| `npm.cmd run typecheck` | PASS |
| `npm.cmd run lint` | PASS, global após correções |
| `npm.cmd test` | PASS, 79 arquivos e 850 testes |
| `npm.cmd run build` | PASS; API reconstruída após correções, frontend sem alterações de produto |
| `npm.cmd run db:validate` | PASS |
| `npx.cmd playwright test tests/e2e/flows/platform-administration-work.spec.ts --reporter=list` | PASS, 5/5 em 16,6s, banco dedicado e navegador real |

No PowerShell deste ambiente foram usados os entrypoints `.cmd` para evitar o bloqueio de `npm.ps1`/`npx.ps1`. Para o E2E foi exportada a URL do banco local dedicado antes da execução; o arquivo `.env` e o banco compartilhado foram preservados. A criação de navegador e o seed exigiram execução fora do sandbox. O build inicial completo passou; a API foi reconstruída depois de cada correção de produto para evitar validar binário antigo.

- `5dcf85b`: atualização normativa anterior à correção da categoria de auditoria (dois arquivos de SPEC).
- `8b85dca`: correção de consistência de pleito em tarefas e quatro regressões unitárias.
- `7f9c8f7`: reconhecimento de `access` sob `users.read` e regressão de leitura autorizada/restrita.
- `e651980`: E2E ampliado para administração, tarefas, preparação e interface.

## EXECUTION ISSUES PREFLIGHT

| Issue | Estado inicial | Classificação |
| --- | --- | --- |
| Parte 3 / ISSUE-001 engine Windows | not-actionable | RELATED_NON_BLOCKING |
| Parte 3 / ISSUE-002 banco compartilhado | open | BLOCKS_CURRENT_TASK |
| Parte 3 / ISSUE-003 trailer | partially-resolved | RELATED_NON_BLOCKING |
| Parte 3 / ISSUE-004 check-ap1 | partially-resolved | OUT_OF_SCOPE |

## EXECUTION ISSUES RECONCILIATION

| Issue | Antes | Depois | Ação e evidência | Bloqueia próxima fase? |
| --- | --- | --- | --- | --- |
| Parte 3 / ISSUE-001 | not-actionable | not-actionable | Client disponível; sem necessidade de substituir engine | Não |
| Parte 3 / ISSUE-002 | open | partially-resolved | Migration aplicada e integração executada em alvo isolado; remoto preservado | Não para esta SPEC; reavaliar antes de implantação remota |
| Parte 3 / ISSUE-003 | partially-resolved | parcialmente resolvido, preservado | Trailers reais no formato aceito e spec:check | Não |
| Parte 3 / ISSUE-004 | partially-resolved | preservado | Não integra AC-37 nem foi executado | Não |
| Conclusão / ISSUE-001 | identificado nesta execução | open | Drift de escalas registrado, OUT_OF_SCOPE | Não para esta SPEC |
| Conclusão / ISSUE-002 | indisponibilidade no catálogo | not-actionable | Modelos reais registrados; separação de papéis preservada | Não |
| Conclusão / ISSUE-003 | conflito normativo identificado nesta execução | resolved | SPEC 5dcf85b, correção 7f9c8f7 e E2E 5/5 com consulta autorizada e restrita | Não |

## Limites e rastreabilidade

Orquestração, revisão, SPEC, testes e commits: `codex/model-unavailable`. Implementação: `openai/gpt-6-astra`, low. Modelos OpenCode e skill caveman indisponíveis, conforme issue registrado. Instância `openai/gpt-6.2-astra` interrompida antes de executar comandos ou editar arquivos; não participou do produto.

Alterações preexistentes de vistoria, `.env.example` e migrations locais foram preservadas. Sem push, reset, restore ou reescrita de histórico. A métrica do recorte deve registrar o hash de produto efetivamente medido em `docs/metrics/LOC-ap2.md`.

```text
SPEC COMPLIANCE: PASS
SPEC Gate: UPDATE_SPEC (inicial EXISTING_SPEC_OK, antes do achado de auditoria)
SPEC: SPEC/2026-10-05-platform-administration-work-improvements.md
SPEC complementar: SPEC/2026-10-06-platform-depth-integration.md, seção 4.7
Evidence: 5dcf85b, 8b85dca, 7f9c8f7, e651980; 850 testes; 5 E2E; 28 migrations aplicadas; gates acima.
Deviations: modelos OpenCode e skill caveman indisponíveis; modelos reais e limites registrados; nenhuma pendência funcional desta SPEC no ambiente validado.
```

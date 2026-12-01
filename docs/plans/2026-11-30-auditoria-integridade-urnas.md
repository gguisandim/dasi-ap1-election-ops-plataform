# Auditoria de Integridade e Votação Paralela das Urnas Eletrônicas

## Objetivo

Implementar o plugin de Auditoria de Integridade e Votação Paralela das Urnas Eletrônicas (`plugins/operations/urna-integrity`), incluindo cerimônias de lacração com verificação de hashes SHA-512, sessões de votação paralela e autenticidade biométrica, reconciliação automatizada de votos de teste contra Boletim de Urna e emissão de atas formais auditáveis.

## SPEC Gate

`EXISTING_SPEC_OK` — [SPEC aprovada](../../SPEC/2026-11-29-auditoria-integridade-urnas.md), originalmente proposta em `9e77af1` e aprovada para implementação.

## Fases

| Fase | Arquivos previstos | Responsável |
| --- | --- | --- |
| Contratos e Modelagem | Prisma schema, permissões RBAC em `@eops/security`, contratos de eventos em `@eops/event-bus`, contratos compartilhados em `@eops/shared` | Agente Orquestrador / Especificador |
| Backend do Plugin | Módulo, service, controller, DTOs e regras de negócio em `plugins/operations/urna-integrity/src/server/`, registro em `apps/api/src/app.module.ts` | Agente Implementador |
| Frontend do Plugin | Páginas, componentes, cockpit de batimento em tempo real, service HTTP, estilos CSS e registro no `pluginRegistry.ts` | Agente Implementador |
| Testes | Testes unitários de regras de reconciliação, testes de integração de endpoints e fluxo E2E | Agente de Testes |
| Validações e Entrega | `spec:check`, `check:boundaries`, `typecheck`, `lint`, `npm test`, `build`, commits locais e métricas LOC | Agente Especificador / Commitador |

## Critérios de Aceite e Validação

- Ciclo de vida completo da sessão de integridade (`SCHEDULED` → `PREPARATION` → `VOTING` → `RECONCILING` → `CONCLUDED` / `INVALIDATED`).
- Verificação de hash SHA-512 contra o repositório de lacração oficial.
- Reconciliação automatizada entre votos simulados nas cédulas de teste e o totalizador emitido pelo Boletim de Urna (exigindo discrepância zero para conclusão normal).
- Atas circunstanciadas com assinaturas de operador e auditor.
- Permissões RBAC estritas: `urna-integrity.read`, `urna-integrity.manage`, `urna-integrity.audit`.
- Execução limpa das suítes de validação (`spec:check`, `check:boundaries`, `typecheck`, `lint`, `npm test`, `build`).

# Habilitação operacional de integrante

Data: 2026-11-29. Papel da sessão principal: orquestração e revisão, `codex/model-unavailable`.

## Objetivo e SPEC Gate

`NEW_SPEC`, `SPEC/2026-11-29-member-operational-qualification.md`. As SPECs de Field Teams e Workforce cobrem alocações e especialidades, sem associar validade de capacitações ao integrante. A entrega permite gerir essa validade e consultar e aplicar requisitos nas alocações de campo.

## Fases

1. Especificação e commit isolado em `SPEC/`. Papel Especificador, commitador e testes, modelo herdado `codex/model-unavailable`. O modelo de referência DeepSeek está indisponível nesta ferramenta.
2. Implementação no servidor, serviços cliente e páginas de integrante e alocações de `plugins/operations/field-teams/`, com schema e migration em `packages/database/prisma/`. Implementador designado `openai/gpt-6-astra` (`low`), com a skill `caveman`. Divergências de contrato retornam à orquestração.
3. Testes de regra e serviço junto ao plugin pelo Especificador, commitador e testes. Validar pré-checagem, motivos, bloqueio de gravação e compatibilidade com registros anteriores.
4. Revisão dos critérios, migration, permissões e fronteiras, seguida das validações e dos commits locais. Registrar evidência de LOC por meio do comando oficial do README.

## Aceite, validações e decisão

- Consultar e administrar capacitações com validade no detalhe do integrante.
- Informar requisitos na alocação, consultar incompatibilidades por integrante e bloquear o POST quando houver incompatibilidade.
- Preservar alocações sem requisitos e o uso atual de especialidades por outros fluxos.
- Executar `spec:check`, `check:boundaries`, `typecheck`, `lint`, `npm test`, `build` e validação do schema. Registrar a execução de integração/E2E e a infraestrutura disponível.
- Go após commit da SPEC e confirmação de contrato, escopo e permissões. No-go para alterar código sem a SPEC commitada, introduzir dependência entre plugins ou commitar implementação com falha relevante de validação.
- A indisponibilidade do modelo de referência para especificação/testes é `RELATED_NON_BLOCKING`. Registrar o modelo efetivo conforme a regra de divergência da SPEC de orquestração.

## Evidências de execução

- A SPEC foi versionada isoladamente em `2d289dc` antes de iniciar as alterações de produto.
- PostgreSQL 16 temporário, acessível apenas localmente, com as migrations anteriores, o seed fictício e a migration de habilitação. `npm run db:validate` confirmou a validade do schema.
- `check:boundaries`, `typecheck` e `lint` concluídos. `npm test` passou com 79 arquivos e 842 testes, incluindo 12 testes novos no plugin.
- `npm run build` passou na revisão final. O E2E `tests/e2e/flows/member-operational-qualification.spec.ts` passou no Edge contra a API e o PostgreSQL locais. O cenário verifica cadastro e renovação no detalhe, motivos no formulário, RBAC, validação de entradas, revalidação na gravação e persistência dos requisitos.

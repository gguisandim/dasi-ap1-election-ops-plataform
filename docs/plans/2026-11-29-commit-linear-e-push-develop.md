# Commit linear e publicação da develop

Data: 2026-11-29. Papel: orquestração, `codex/model-unavailable`.

## Objetivo e SPEC Gate

Versionar as alterações pendentes autorizadas pelo usuário e publicar `develop` em `origin/develop` por avanço linear, sem alterar commits existentes. Gate principal `EXISTING_SPEC_OK`: `SPEC/2026-11-17-vistoria-acessibilidade-locais.md` para a vistoria e `SPEC/2026-10-04-workforce-operations-part-1.md` para o alinhamento da persistência de escalas. Plano, documentação e exemplo de ambiente são manutenção associada.

## Fases e responsáveis

1. Orquestração: conferir branch/remoto e preservar histórico; `git fetch origin develop` confirmou seis commits locais e nenhuma divergência ou merge no trecho a publicar.
2. Revisão independente (`codex/model-unavailable`): conferir diff de vistoria, contratos, RBAC, requisitos e interface.
3. Testes/commit (`codex/model-unavailable`): executar gates e E2E de API/interface com PostgreSQL dedicado; separar commits de vistoria, alinhamento de banco e manutenção documental/ambiente.
4. Orquestração: revisar resultados e decidir go/no-go. Se surgirem defeitos de produto, delegar correção ao implementador conforme governança antes do commit.
5. Testes/commit: medir LOC real após commits de produto e atualizar evidências; orquestração publica `git push origin develop:develop` e confere hash remoto.

## Aceite e validações

- Tipos, lint, testes, build, validação Prisma, boundaries, rastreabilidade e diff aprovados.
- Migration local `20261105150127` e lock revisados; aplicar histórico inteiro e conferir diff em banco isolado. Não alterar migrations anteriores nem banco compartilhado.
- Vistoria: testes de API e UI reais, incluindo filtros, teclado e revisão. Só promover status após evidência suficiente dos critérios existentes.
- Revisar credenciais e staging antes de cada commit; usar autoria humana configurada e trailers reais.
- Nenhum merge novo, force-push, rebase, reset ou restore. Divergência remota bloqueia push até solução explícita compatível.

## Preflight e riscos

| Condição | Classificação | Tratamento |
| --- | --- | --- |
| Alterações de vistoria antes preservadas | RELATED_NON_BLOCKING | Agora autorizadas explicitamente pelo pedido de commit de tudo; revisar e validar |
| Drift de escalas documentado anteriormente | RELATED_NON_BLOCKING | Migration pendente parece corrigir exatamente default e índice; comprovar em banco real |
| Arquivo local q | OUT_OF_SCOPE para código versionado | Identificado como saída ANSI de git log; preservado em node_modules/.cache/pre-push-review/git-log-original-q.txt, ignorado |
| Modelos OpenCode e skill caveman ausentes | RELATED_NON_BLOCKING | Papéis separados e modelos reais registrados; não alegar uso de skill ausente |

O container de validação é `eops-prepush-validation-20261129`, PostgreSQL 17 na interface local e porta 55440. O arquivo `.env.example` contém apenas dados locais de demonstração; o `.env` real permanece ignorado.

## Decisão final do usuário

Após a identificação de duas falhas nos quatro E2E da vistoria, o usuário determinou: "não precisa de tantos testes, apenas commite logo" e, depois, "continue". Esta instrução posterior prioriza versionar e publicar o estado atual, interrompendo validações adicionais e a correção iniciada de concorrência. O implementador foi interrompido antes de alterar arquivos. A SPEC de vistoria não é promovida para implemented. A pendência e os resultados reais ficam em `docs/execution-issues/2026-11-29-publicacao-develop.md`.

O agente de testes/commit ficou indisponível por limite de uso do provedor. A orquestração executa os commits e o push solicitados, identificada como `codex/model-unavailable`, preservando autoria humana e staging explícito.

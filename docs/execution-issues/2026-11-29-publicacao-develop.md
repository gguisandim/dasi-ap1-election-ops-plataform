# Publicação da develop e pendência de concorrência da vistoria

Data: 2026-11-29. SPEC: `SPEC/2026-11-17-vistoria-acessibilidade-locais.md`, critério 7. Modelo de orquestração, revisão, testes e commit: `codex/model-unavailable`.

## ISSUE-001

- Categoria: `VALIDATION`.
- Estado: `open`.
- Severidade: bloqueia declarar conclusão integral da vistoria.
- Classificação inicial: `BLOCKS_CURRENT_TASK` para o fechamento integral; publicação do estado atual autorizada posteriormente pelo usuário.
- Evidência: quatro E2E de vistoria executados em PostgreSQL 17 isolado; dois passaram e dois falharam. A atribuição altera a tabela filha sem avançar `updatedAt` do agregado, fazendo a espera da UI expirar. A API aceitou uma versão obsoleta com HTTP 200 em vez de 409 após alteração de resposta.
- Diagnóstico: `current()` verifica versão por leitura fora de transação; mutações de filhos não avançam a versão do agregado. Falta proteção transacional coerente para as mutações concorrentes.
- Correção necessária: atualizar agregado, filhos e histórico atomicamente, com comparação de versão na escrita e eventos após commit. Não relaxar a asserção de versão obsoleta para esconder a falha.
- Decisão do usuário: "não precisa de tantos testes, apenas commite logo", seguida de "continue". Novos testes e a correção de produto foram interrompidos para executar os commits e o push já autorizados. Nenhuma alteração parcial do implementador foi incorporada. Não se declara risco aceito nem problema resolvido; a autorização de publicação não equivale ao fechamento da SPEC.

## Resultados já obtidos

- Tipagem, lint, boundaries, schema e build aprovados.
- Suíte global: 79 arquivos, 850 testes aprovados.
- E2E de vistoria: 2 aprovados, 2 falhos; sem nova rodada após a instrução de interrupção.
- Banco isolado: 29 migrations aplicadas e seed concluído. `prisma migrate diff` entre banco e schema retornou `No difference detected`, exit code 0. A migration `20261105150127` corrige as diferenças de default e índice anteriormente documentadas.
- Arquivo `q`: saída ANSI de git log preservada em `node_modules/.cache/pre-push-review/git-log-original-q.txt`, ignorada pelo Git. Nenhum dump ou credencial real é publicado.
- Medições de LOC anteriores preservadas com seus hashes; não se apresenta a medição de `bddde29` como contagem deste novo estado.

## EXECUTION ISSUES RECONCILIATION

| Condição | Antes | Depois | Ação e evidência | Bloqueia próxima fase? |
| --- | --- | --- | --- | --- |
| Concorrência da vistoria | Não comprovada por E2E atual | open, duas falhas reproduzidas | Publicação do estado atual solicitada; correção interrompida | Sim para declarar a SPEC concluída |
| Drift de escalas | Duas diferenças de schema | Corrigido no alvo isolado | Migration pendente aplicada; diff sem diferenças | Não |
| Limite do agente de commit | Papel separado disponível | Indisponível | Orquestração executa staging/commit por solicitação do usuário | Não |

```text
SPEC COMPLIANCE: PARTIAL
SPEC Gate: EXISTING_SPEC_OK
SPEC: SPEC/2026-11-17-vistoria-acessibilidade-locais.md
Evidence: 850 testes aprovados, gates estáticos aprovados, 29 migrations aplicadas; 2/4 E2E aprovados.
Deviations: critério 7 de concorrência permanece pendente; usuário solicitou interromper validações/correção e commitar/publicar o estado atual.
```

# Encerramento de vistoria e avaliação da conciliação

Data: 2026-11-27. Papel principal: orquestração/revisão; modelo será registrado conforme metadados disponíveis, sem inferência. Usuário autorizou encerrar a vistoria e verificar a possibilidade de implementação da conciliação, sem autorizar execução funcional desta última.

## SPEC Gate e objetivo

`EXISTING_SPEC_OK`: `SPEC/2026-11-17-vistoria-acessibilidade-locais.md`. Não alterar requisitos; confrontar os nove critérios com código, testes e validação da interface antes de marcar `implemented`. Conciliação: leitura de `SPEC/2026-11-18-conciliacao-encerramento-pleito.md` e do plugin correspondente, com diagnóstico de viabilidade e pendências, sem alterações de produto.

## Fases e responsáveis

1. Principal: preservar `.env.example` e migrations não versionadas; ler SPECs/guides e revisar matriz de aceite. Arquivos: SPEC de vistoria, registro de issues e relatório de conclusão/viabilidade.
2. Testes/especificação/commit: agente separado, modelo herdado efetivo (referência DeepSeek indisponível na ferramenta). Revisar teste API existente e completar validação de interface em `tests/e2e/flows/polling-place-inspections.spec.ts` ou arquivo adjacente do mesmo domínio. Usar navegador e PostgreSQL exclusivos, sem escrever no banco do usuário. Registrar limitações e modelo real.
3. Principal: avaliar service, rotas, permissões, dependências e testes da conciliação; informar o que existe e o que falta para validação integral. Não criar requisitos ou ampliar escopo.
4. Revisão e entrega: fechar vistoria apenas com evidências suficientes; registrar sessão literal em `prompts/sessoes/`, métricas reais com comando do README e commit local atômico de vistoria/handoff com trailers. Sem push.

## Critérios de aceite, validação e go/no-go

- Matriz dos nove critérios distingue inspeção estática, teste unitário, fluxo real de API e interface/teclado.
- Confrontar registros de migration/rollback de `e4bc08f` com evidências existentes, sem declarar rollback de produção.
- Executar testes focados e validações compatíveis (`spec:check`, boundaries, typecheck, lint, testes, build); não declarar sucesso de comandos não executados.
- Registrar avaliação da conciliação com seus dez critérios, testes existentes e requisitos de infraestrutura; não marcar essa SPEC como concluída nesta tarefa.
- Go para fechamento: evidências suficientes e nenhum critério material descoberto sem implementação. No-go: falha funcional ou requisito material descoberto; corrigir dentro da SPEC somente após revisão, sem alterar contrato/RBAC incidentalmente.

## EXECUTION ISSUES PREFLIGHT

| Condição | Classificação | Ação |
| --- | --- | --- |
| Status proposed da vistoria, apesar de código e validação API | RELATED_NON_BLOCKING | Reconciliar com matriz e aceite de interface |
| Teardown Playwright no Windows historicamente trava | RELATED_NON_BLOCKING | Usar configuração temporária com serviços exclusivos, documentar processo e cleanup |
| Migration local e `.env.example` modificados | OUT_OF_SCOPE | Preservar e excluir de staging; banco de testes deve usar migrations versionadas |
| Conciliação com integração/E2E historicamente pendentes | RELATED_NON_BLOCKING para diagnóstico | Reavaliar evidências e testes; não confundir implementação existente com aprovação integral |

## Decisão de revisão antes das correções de UI

A revisão encontrou controles sem nome acessível em respostas, responsáveis e revisão, e filtros da SPEC ausentes na listagem apesar de suportados no backend. Esses pontos bloqueiam marcar a vistoria implementada até correção. O implementador separado `inspection_ui_fixes`, solicitado como `gpt-6-astra`/`low`, corrige somente o frontend do plugin, sem alterações de requisitos, RBAC ou API; `inspection_closure_tests` mantém a propriedade das suítes. A decisão permanece `EXISTING_SPEC_OK`, critérios 3 e 8 já normativos. A disponibilidade da skill caveman e os modelos reais serão reconciliados no handoff.

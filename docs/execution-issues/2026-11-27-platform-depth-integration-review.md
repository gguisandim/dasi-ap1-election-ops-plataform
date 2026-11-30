# Revisão de Profundidade e Integração — 2026-11-29

Base da inspeção: `d7cb51b6f4b5ee6a55b7099baf10bdcf8b44da2b`. O diagnóstico usa a [SPEC de Profundidade e Integração](../../SPEC/2026-10-06-platform-depth-integration.md). As divergências abaixo foram identificadas por leitura do código. Os cenários descrevem como confirmá-las com PostgreSQL e API.

| Prioridade | Lacuna e evidência | Verificação proposta |
| --- | --- | --- |
| 1 | Encerrar uma execução seca pode alterar um ativo real. `applyScenarioEvent` registra `previousStatus` para `ASSET_FAILURE` mesmo com `applied: false`. `closeRun` chama `restoreAssets`, que usa o estado anterior sem verificar `applyToOperations` ou `applied`. | Execute uma falha programada em modo seco, altere o ativo pela operação real e finalize, cancele ou falhe a execução. O status e a condição atuais devem permanecer. |
| 1 | A execução legada que aplica uma falha real registra o estado anterior num evento `INCIDENT_CREATE`. A restauração lê apenas `ASSET_FAILURE`. O caminho legado pode deixar o ativo em manutenção após encerrar. | Execute uma falha de equipamento no fluxo legado com `applyToOperations=true`. Confira status e condição antes do tick, após o tick e após o encerramento. |
| 2 | Efeitos simulados aplicados a ativos são publicados como `asset.status_changed` com o payload operacional comum. O consumidor de auditoria grava o evento e as consultas filtram por categoria e permissão. O evento `simulated_incident.created` é persistido, mas sua categoria é negada por padrão por ausência de mapeamento. | Consulte a auditoria com permissão de leitura de ativos após disparar uma falha simulada aplicada, e compare com uma mudança real no mesmo teste. Verifique listagem, Explorer e timeline sem perder a trilha operacional real. |
| 2 | Os 30 testes E2E coletados incluem os seis fluxos normativos. A consulta E2E da auditoria verifica status HTTP, mas a suíte não cruza um incidente real e um simulado com Command Center, relatórios e exportações. Os filtros de incidentes foram encontrados no código do Command Center e de Reports. | Use o mesmo pleito e janela para um incidente real e um simulado. Compare totais padrão e `includeSimulated=true`, arquivos JSON/CSV/PDF, correlação HTTP na auditoria e acesso às visões salvas por perfil. |
| 3 | Localmente, o Playwright pode reutilizar a API e o preview que estiverem nas portas configuradas. As fixtures criam registros em pleito semeado, e o helper de exclusão não é chamado pela suíte. Isso permite testar um build diferente ou acumular estado em reexecuções locais. | Rode os fluxos duas vezes com build atual e PostgreSQL isolado. Compare as falhas por fluxo e o estado das fixtures após cada rodada. O job E2E de CI já provisiona PostgreSQL, migra e semeia. |

Referências no código: [simulador](../../plugins/simulation/operational-simulator/src/server/simulator.service.ts), [consumidor de auditoria](../../plugins/system/audit/src/server/audit.subscriber.ts), [categorias](../../plugins/system/audit/src/server/audit.rules.ts), [consultas de auditoria](../../plugins/system/audit/src/server/audit.service.ts), [relatórios](../../plugins/analytics/reports/src/server/reports.service.ts) e [Playwright](../../playwright.config.ts).

## EXECUTION ISSUES RECONCILIATION

| Issue | Antes | Depois | Ação e evidência | Impacto |
| --- | --- | --- | --- | --- |
| PostgreSQL local (`DATA_OR_INFRA`) | Sem `.env` e sem `DATABASE_URL` | Aberto | Docker CLI presente, mas `docker info` não encontrou o pipe da engine Linux. A coleta do Playwright funcionou. | `BLOCKS_CURRENT_TASK` para a confirmação E2E local. |
| cloc (`TOOL_LIMITATION`) | Medição histórica preservada | Aberto para a revisão atual | O executável do PATH falhou ao iniciar com “Realocação Inválida da DLL do Sistema”. | `RELATED_NON_BLOCKING` para a revisão de integração. |

Passaram a rastreabilidade da SPEC, as fronteiras dos 38 workspaces, os 822 testes no Vitest e o build de API/web. O Playwright coletou 30 cenários. `npm run e2e` encerrou antes do primeiro cenário porque o Prisma retornou `P1012` na inicialização da API por ausência de `DATABASE_URL`.

## Implementação e reavaliação

O [plano da fase](../plans/2026-11-27-platform-depth-integration.md) seguiu a SPEC atualizada em `2e623c3`. As regressões de restauração cobrem conclusão, cancelamento e falha sem escrita no ativo em execução seca e restauração do primeiro estado aplicado no fluxo legado. O novo cenário cross-domain confirma os resultados por API e usa o mesmo pleito e intervalo para comparar dados reais e simulados.

| Questão | Estado na revisão | Ação e evidência | Impacto |
| --- | --- | --- | --- |
| Restauração de ativos | Aberta | Os eventos com aplicação confirmada determinam o primeiro status e a primeira condição a restaurar. A recuperação também registra o estado anterior. Vitest e cenário integrado cobrem as regressões. | Critérios de restauração cobertos. |
| Origem simulada na auditoria | Aberta | O Event Bus carrega a origem simulada e o identificador do run. A auditoria conserva o registro e aplica o filtro nas leituras operacionais. A rodada focada confirmou a mudança real por correlação e a exclusão dos efeitos simulados. | Eventos históricos de ativo gravados sem proveniência não são reclassificados por inferência. |
| Janela de Reports | Detectada no E2E | Na primeira rodada, o bucket diário retornou 4 incidentes diante de uma janela com 1. A série e o drill-down passaram a calcular a interseção com a janela solicitada. A regressão preserva rótulos alinhados e incidentes resolvidos na janela. | Corrigida. Visões salvas também preservam `includeSimulated` nas exportações. |
| Estabilidade dos fluxos | Aberta | Desativada a reutilização de API e preview pelo Playwright. Os testes de mapa, navegação, RBAC e transmissão foram alinhados às rotas, categorias e respostas reais. | A rodada inicial registrou 25 aprovações e 6 falhas. A verificação focada seguinte aprovou 9 de 10 cenários e apontou a última asserção desatualizada no analytics de transmissão. |
| Banco de teste | Bloqueava E2E local | O Docker foi iniciado e PostgreSQL 16 recebeu as 27 migrations e o seed. As rodadas de aceite usam bancos separados oriundos da base semeada. | Ambiente disponível para E2E. |
| Identificação de modelo | Referência de testes em OpenCode indisponível | Agentes de implementação foram configurados para GPT-6 Astra com esforço baixo. A orquestração, o papel de testes e os commits usam `codex/model-unavailable` quando o identificador exato não foi exposto. | `RELATED_NON_BLOCKING`. |

Validação estática concluída com checagem de tipos, ESLint e fronteiras de 38 workspaces. O build passou e 830 testes passaram no Vitest.

As duas rodadas consecutivas de aceite passaram com 31 de 31 cenários cada, em 50,6 s e 50,7 s. Ambas usaram o build atual, API e preview iniciados pelo Playwright e um banco PostgreSQL 16 separado, migrado e semeado. O comando de cada rodada foi `playwright test --retries=0`. O bloqueio de infraestrutura da revisão inicial foi resolvido para esta entrega.

O contêiner descartável foi encerrado após as rodadas. A medição oficial voltou a funcionar fora do sandbox com cloc 2.12. [Registro da medição](../metrics/LOC-ap2.md)

## Reconciliação documental em 2026-11-29

O estado `approved` da SPEC não acompanhava o aceite técnico acima, registrado em `1609a5d`. Classificação: `SPEC_TRACEABILITY`, `RELATED_NON_BLOCKING` para a tarefa de relatório. A correção documental atualiza o estado para `implemented` e registra os resultados existentes; não declara execução nova de CI remoto ou de E2E nesta revisão.

Parte 8 condicional: `NOT_CREATED`. A decisão de orquestração desta reconciliação não ativa Business Continuity: não foi demonstrado valor de domínio suficiente para cumprir todas as condições cumulativas, e LOC isoladamente não autoriza criar produto. A medição oficial no snapshot `bddde29`, cloc 2.12, tem 13.708 linhas adicionadas, 216 modificadas e 20 removidas, líquido 13.688; a meta continua pendente. Os requisitos e critérios condicionais permanecem preservados.

Estado da divergência documental: `resolved`, com evidências no [relatório do período](../metrics/SPECs-e-LOC-desde-2026-11-27.md) e na seção de reconciliação da SPEC. O histórico anterior permanece como checkpoint de cada etapa.

---
Title: Data Warehouse e Análises Operacionais
Domain: analytics/data-warehouse
Status: approved
SPEC Gate: UPDATE_SPEC
---

# Visão geral

Esta SPEC cria o plugin `data-warehouse`. Ele mantém uma camada analítica
separada das tabelas transacionais e oferece consultas, exportações e uma
execução ETL idempotente para dados operacionais internos.

## Escopo

- Dimensões Prisma `DimTime`, `DimLocation` e `DimParty`.
- Fatos Prisma `FactElectionResult` e `FactOperationMetric`.
- ETL diário, acionável por endpoint protegido e por comando Node, que:
  - materializa tempo e localização a partir de `Election`, `ElectoralZone` e
    `PollingPlace`;
  - consolida `Incident` em métricas operacionais diárias;
  - aceita resultados eleitorais normalizados de uma fonte interna por meio de
    contrato tipado, com chave idempotente;
  - persiste execução, contagens e erros em `WarehouseEtlRun`.
- O Event Bus dispara atualização assíncrona de métricas para eventos de
  incidente. A execução diária permanece a fonte de reconciliação.
- API REST em `/data-warehouse` para executar ETL, consultar resultados e
  métricas por período, zona e partido, além de exportar CSV e JSON.
- Integração Metabase por configuração: o plugin fornece views estáveis do
  banco e documenta variáveis sem segredos para conectar uma instância
  administrada externamente. O plugin não embarca, inicia nem autentica o
  Metabase.

## Fora de escopo

- apuração oficial, publicação de resultados ou integração com sistema externo
  de Justiça Eleitoral;
- interface visual específica do plugin;
- agendador de infraestrutura: o comando deve ser chamado pelo orquestrador
  diário do ambiente;
- replicação de dados pessoais de eleitores.

## Segurança e permissões

- `analytics.read` protege consultas e exportações;
- `analytics.manage` protege a execução ETL e a ingestão de resultados;
- exportação não retorna dados pessoais nem payloads brutos de eventos;
- a configuração do Metabase usa somente variáveis de ambiente e nunca grava
  credenciais no repositório.

## Contratos e retenção

- `FactElectionResult` é único por eleição, zona, partido e data de apuração;
- `FactOperationMetric` é único por data, localização, nome e dimensão;
- a ETL pode ser repetida para a mesma janela sem duplicar fatos;
- dimensões são atualizadas por chave natural e preservam identificadores dos
  sistemas operacionais;
- resultados recebidos devem conter eleição, zona, partido, data e votos
  inteiros não negativos.

## Testes e validação

- testes unitários cobrem normalização, idempotência, filtros e CSV;
- testes de integração cobrem persistência das dimensões/fatos e RBAC do
  controller;
- teste de carga exercita lote de 100.000 resultados em memória, verificando
  particionamento do lote e contagens, sem exigir banco externo;
- `npm run spec:check`, `npm run check:boundaries`, `npm run typecheck`,
  `npm run lint`, `npm test` e `npm run build` são as validações de entrega.

## Critérios de aceitação

- [ ] Schemas Prisma e migração criam dimensões, fatos e auditoria de ETL.
- [ ] ETL diário é idempotente e materializa fontes internas suportadas.
- [ ] API analítica filtra por período, zona e partido.
- [ ] API exporta consultas em CSV e JSON.
- [ ] Permissões restringem leitura e gestão.
- [ ] README do plugin documenta uso, comando diário e conexão Metabase.
- [ ] Testes cobrem regras críticas e lote de 100.000 registros.

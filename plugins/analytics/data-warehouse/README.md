# Data Warehouse

O plugin materializa métricas operacionais e resultados eleitorais normalizados
em tabelas analíticas. A execução diária é `POST /data-warehouse/etl/daily`,
protegida por `analytics.manage`; o orquestrador do ambiente deve chamá-la uma
vez por dia.

`POST /data-warehouse/results` recebe resultados internos normalizados.
Consultas e exportações usam `analytics.read` em `/results`, `/metrics`,
`/export.json` e `/export.csv`.

Para Metabase, configure uma instância externa com conexão somente leitura ao
mesmo banco e modele perguntas sobre `DimTime`, `DimLocation`, `DimParty`,
`FactElectionResult` e `FactOperationMetric`. Não armazene credenciais do
Metabase neste repositório.

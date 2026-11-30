---
Title: Integração com API Externa Nacional
Domain: integrations/external-api
Status: implemented
SPEC Gate: UPDATE_SPEC
---

# Visão Geral

Esta SPEC define o plugin isolado `external-api`, responsável por sincronizar
dados da API nacional eleitoral configurada no ambiente. A integração não
presume uma URL pública ou credencial concreta: o fornecedor é configurado por
variáveis de ambiente e o contrato de entrada é normalizado antes de persistir
qualquer dado.

## Limites e configuração

- O plugin usa somente `EXTERNAL_ELECTION_API_BASE_URL` HTTPS e, quando
  presente, `EXTERNAL_ELECTION_API_TOKEN` como credencial Bearer. Tokens nunca
  são persistidos, devolvidos pela API ou gravados em `SyncLog`.
- O fornecedor expõe `GET /elections`, `GET /results` e `GET /statistics` com
  paginação `page` e `pageSize`. Cada resposta contém `items` e pode conter
  `nextPage`; o cliente interrompe ao receber lista vazia, página repetida ou
  sem próxima página.
- A ausência de configuração não derruba a API. Um disparo manual cria log
  `SKIPPED` com mensagem segura; o agendador aguarda a próxima execução.
- A integração não cria ou altera pleitos, zonas ou resultados internos nesta
  versão. Ela preserva o registro externo normalizado e oferece consulta para
  uso posterior por domínios autorizados.

## Persistência e normalização

- `ExternalRecord` é idempotente pela chave `(source, entityType, externalId)`;
  guarda hash do payload, versão/fonte temporal externa, payload original
  limitado, payload normalizado, estado de validação, motivo de rejeição e
  timestamps de primeira e última observação.
- `SyncLog` identifica a execução, escopo solicitado, modo (`MANUAL` ou
  `SCHEDULED`), status, início/fim, contadores lido/criado/atualizado/inalterado
  /rejeitado, cursor, resumo de erro seguro e metadados não sensíveis.
- Tipos sincronizados: `ELECTION`, `RESULT` e `STATISTIC`. Um item precisa de
  identificador externo, nome/título e data ISO válida quando aplicável.
  Resultados exigem número de votos inteiro não negativo; estatísticas exigem
  métrica não vazia e valor numérico finito não negativo. Itens inválidos são
  contabilizados e persistidos como rejeitados sem interromper o lote.
- O hash SHA-256 de serialização estável evita atualização desnecessária e
  permite classificar o reprocessamento como inalterado.

## Sincronização e resiliência

- `ExternalApiSyncService` busca páginas em lotes de até 500 itens, processa
  gravações em blocos de até 250 e limita cada execução a 10.000 registros por
  tipo para impedir execução infinita. Ao atingir o limite, finaliza como
  `PARTIAL` com cursor explícito.
- O worker interno executa o conjunto completo a cada
  `EXTERNAL_API_SYNC_INTERVAL_MS` milissegundos; o padrão é 15 minutos, com
  mínimo de um minuto. Ele evita sobreposição local e pode ser acionado em
  teste por método público de drenagem. Não introduzir BullMQ, Temporal ou nova
  biblioteca de agendamento.
- Requisições externas usam timeout de 15 segundos, no máximo três tentativas
  para falhas transitórias (rede, 429 e 5xx), respeitando `Retry-After` quando
  válido. Erros permanentes, JSON inválido e contrato inválido encerram a
  execução como `FAILED`, mantendo os registros já confirmados.
- Cada execução concluída ou falha publica evento tipado no Event Bus, sem
  incluir credenciais, payload integral ou dados pessoais não necessários.

## API, autorização e interface

- `GET /external-api/records` filtra por tipo, status de validação, origem,
  texto e período, com paginação; `GET /external-api/records/:id` retorna o
  detalhe sanitizado.
- `GET /external-api/sync-logs` lista execuções e `GET
  /external-api/sync-logs/:id` retorna o detalhe.
- `POST /external-api/sync` inicia sincronização manual de um ou todos os
  tipos; `POST /external-api/sync/:id/retry` repete uma execução falha ou
  parcial usando seu escopo, nunca reenvia segredo.
- Leitura requer `external-api.read`; disparo e retry requerem
  `external-api.manage`. As permissões são registradas no catálogo e seed.
- O cliente oferece `/external-api`, `/external-api/records/:id` e
  `/external-api/sync-logs/:id`, com estado vazio/carregando/erro, filtros,
  disparo manual, tabela paginada e detalhe de registro/log.

## Requisitos de Alto Impacto

- Criar modelos Prisma, migration e índices necessários para `ExternalRecord`
  e `SyncLog`.
- Implementar serviço de ingestão batch e worker agendado, sem sobreposição e
  com tentativas transitórias seguras.
- Implementar endpoints REST, RBAC, contratos tipados e registro do plugin nos
  composition roots.
- Mapear e validar os três tipos externos sem interromper lote por item ruim.
- Testar regras unitárias, integração de serviço, worker e cenário de carga com
  10.000 registros, sem chamada de rede real.

## Critérios de Aceitação
- [x] Migração e modelos Prisma criados e `db:generate` executado.
- [x] Serviço de sync, cliente HTTP e worker implementados e testados.
- [x] API de registros, logs, disparo e retry funcional e autorizada.
- [x] UI de operação e detalhes registrada no shell, com estados explícitos.
- [x] Testes de carga com 10.000 registros aprovados sem rede externa.
- [x] Eventos de conclusão/falha tipados e sem segredos.
- [x] Documentação de configuração, operação e limites atualizada.

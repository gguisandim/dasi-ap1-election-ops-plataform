# Gestão de contingência, suprimentos críticos e urnas de reserva

## Status

`implemented`

## SPEC Gate

`NEW_SPEC`

## Objetivo

Coordenar a substituição de urnas e a reposição de suprimentos críticos durante a operação eleitoral, com rastreabilidade de chamado, decisão, urna reserva, lacres, transferência de memória de resultado, ata e tempo de restabelecimento.

O domínio responde "qual seção está sem operação, qual reserva foi acionada, quem autorizou, quais lacres foram rompidos e quando a votação foi restabelecida".

## Escopo

- Novo plugin `plugins/operations/contingency-supplies`, package `@eops/plugin-contingency-supplies`, rota web `/contingency-supplies`, API `/contingency-supplies`.
- Chamados de contingência por seção, tipo de falha, severidade e SLA.
- Triagem técnica e decisão de substituição.
- Alocação de urna reserva a partir do pool por polo/zona.
- Registro de troca de urna, números de série, lacres rompidos e novos lacres.
- Registro de transferência de memória de resultado (MR) quando aplicável.
- Estoque e movimentação de suprimentos críticos: bobinas, cabos, baterias e lacres numerados.
- Ata/termo de contingência com responsáveis e aceites.
- Dashboard de MTTR, seções interrompidas e saldo de reservas.

## Fora de escopo

- Cadastro, status, movimentação, reserva e manutenção de ativos; isso pertence a `logistics/inventory`.
- Cadastro de seção, local, zona ou pleito; isso pertence aos plugins de estrutura eleitoral.
- Registro do incidente operacional; isso pertence a `monitoring/incidents`. O chamado pode referenciar um incidente, mas não cria um segundo domínio.
- Aquisição, compra, financeiro ou integração com fornecedor.
- Logística de transporte de urnas; isso pertence a `logistics/routes`.
- Substituição automática sem decisão humana registrada.
- Armazenamento de evidência binária; usa vínculo opaco ao domínio de evidências.

## Ownership e fronteiras

- `inventory` é proprietário de `Asset`, `AssetReservation`, `AssetMaintenance` e do estado físico da urna.
- `contingency-supplies` é proprietário dos chamados, decisões, alocações de reserva, trocas, movimentos de suprimentos e atas.
- A reserva de urna usa o serviço público de inventário; o plugin de contingência não altera `Asset.status` diretamente.
- `polling-sections` e `polling-places` são referenciados por ID; não há escrita nessas tabelas.
- `monitoring/incidents` é referenciado por `incidentId` opcional; o chamado não substitui o incidente.
- Nenhum plugin importa `src/` de outro workspace.

## Vocabulário e lifecycle

- **chamado:** registro de falha ou necessidade de contingência em uma seção.
- **reserva:** urna disponível para substituição, controlada pelo inventário.
- **despacho:** decisão de enviar uma reserva e/ou suprimento.
- **troca:** substituição física da urna titular pela reserva.
- **ata:** termo formal com responsáveis e lacres.
- **MTTR:** tempo médio entre abertura do chamado e restabelecimento da votação.

Decisão de triagem (`ContingencyDecision`):

- `REPLACE_URNA`: substituir a urna por uma reserva.
- `RESUPPLY`: repor suprimento crítico.
- `REPAIR_IN_PLACE`: reparo local com apoio técnico/material.
- `OTHER`: outra decisão registrada em texto.

```text
OPEN → TRIAGED → DISPATCHED → SWAPPED → RESTORED → CLOSED
  └──────────────┴────────────┴─────────┴──────────→ CANCELLED
```

Regras:

1. `TRIAGED` exige tipo de falha e decisão técnica.
2. `DISPATCHED` exige reserva ou suprimento alocado.
3. `SWAPPED` exige urna titular, urna substituta e lacres.
4. `RESTORED` exige confirmação de votação restabelecida.
5. `CLOSED` exige ata e encerramento do chamado.
6. `CANCELLED` exige motivo e ator.
7. Transições fora da tabela são rejeitadas no backend.

## Modelo de dados

```text
ContingencyCall
  id
  code                String @unique
  electionId          String
  electoralZoneId     String
  pollingPlaceId      String
  pollingSectionId    String
  incidentId          String?
  failureType         ContingencyFailureType
  severity            ContingencySeverity
  status              ContingencyStatus @default(OPEN)
  decision            ContingencyDecision?
  description         String @db.Text
  triageNotes         String? @db.Text
  reportedById        String?
  reportedAt          DateTime @default(now())
  triagedById         String?
  triagedAt           DateTime?
  dispatchNotes       String? @db.Text
  dispatchedAt        DateTime?
  swappedAt           DateTime?
  restoredById        String?
  restoredAt          DateTime?
  restorationNotes    String? @db.Text
  closedById          String?
  closedAt            DateTime?
  cancelledById       String?
  cancelledAt         DateTime?
  cancellationReason  String? @db.Text
  slaDeadline         DateTime?
  createdAt
  updatedAt
  @@index([electionId, status])
  @@index([pollingSectionId, status])
  @@index([severity, status])
  @@index([slaDeadline, status])

ReserveUrnaAllocation
  id
  callId              String
  assetId             String
  reservedById        String
  allocatedAt         DateTime @default(now())
  releasedAt          DateTime?
  releaseReason       String?
  @@unique([callId, assetId])
  @@index([assetId, releasedAt])

UrnaSwap
  id
  callId              String
  fromAssetId         String
  toAssetId           String
  brokenSealNumber    String
  newSealNumber       String
  mrTransferred       Boolean @default(false)
  mrTransferNotes     String?
  performedById       String
  performedAt         DateTime @default(now())
  @@index([callId])

CriticalSupply
  id
  key                 String @unique
  name                String
  unit                String
  active              Boolean @default(true)
  @@index([active, name])

CriticalSupplyStock
  id
  supplyId            String
  scopeKey            String // GLOBAL | ZONE:<id> | PLACE:<id>
  electoralZoneId     String?
  pollingPlaceId      String?
  quantity            Int @default(0)
  minimumQuantity     Int @default(0)
  updatedAt
  @@unique([supplyId, scopeKey])
  @@index([supplyId, quantity])

CriticalSupplyMovement
  id
  supplyId            String
  stockId             String?
  callId              String?
  kind                CriticalSupplyMovementKind // IN | OUT | ADJUSTMENT
  quantity            Int
  balanceAfter        Int
  reason              String
  actorId             String
  createdAt
  @@index([supplyId, createdAt])
  @@index([callId])

ContingencyAct
  id
  callId              String @unique
  summary             String @db.Text
  decisions           String @db.Text
  signers             Json // [{ role, name, document?, acceptedAt }]
  closedById          String
  closedAt            DateTime
  @@index([callId])
```

Regras:

- Estoque nunca fica negativo; saída exige saldo suficiente.
- `scopeKey` é obrigatório e canônico (`GLOBAL`, `ZONE:<id>` ou `PLACE:<id>`); ele evita a semântica de `NULL` distinto em chave única do PostgreSQL.
- `UrnaSwap` não altera `Asset` diretamente; solicita a mudança ao inventário.
- `signers` não armazena biometria; documentos são opcionais e restritos.
- `mrTransferred` é declaração operacional; não copia conteúdo da MR.

## API

```http
GET    /contingency-supplies/dashboard
GET    /contingency-supplies/references
GET    /contingency-supplies/calls
POST   /contingency-supplies/calls
GET    /contingency-supplies/calls/:id
PATCH  /contingency-supplies/calls/:id
POST   /contingency-supplies/calls/:id/triage
POST   /contingency-supplies/calls/:id/dispatch
POST   /contingency-supplies/calls/:id/swap
POST   /contingency-supplies/calls/:id/restore
POST   /contingency-supplies/calls/:id/close
POST   /contingency-supplies/calls/:id/cancel
GET    /contingency-supplies/supplies
POST   /contingency-supplies/supplies
PATCH  /contingency-supplies/supplies/:id
POST   /contingency-supplies/supplies/:id/stock
POST   /contingency-supplies/supplies/:id/movements
GET    /contingency-supplies/reserves
```

- `references` retorna pleitos, zonas, locais, seções, incidentes abertos, urnas e suprimentos para os formulários.
- `dispatch` recebe reserva e/ou suprimentos; valida disponibilidade e cria movimentos de saída.
- `swap` recebe urnas, lacres e declaração de MR.
- `restore` exige confirmação e observação do restabelecimento.
- `close` exige ata e restauração.
- `stock` define saldo e mínimo de um suprimento em um escopo (`GLOBAL`, `ZONE:<id>` ou `PLACE:<id>`).
- `movements` registra `IN`, `OUT` ou `ADJUSTMENT`; `OUT` nunca deixa saldo negativo.
- Paginação e filtros por pleito, zona, local, seção, status, severidade e período.

## Permissões

Adicionar ao catálogo:

```text
contingency.read
contingency.create
contingency.triage
contingency.dispatch
contingency.close
contingency.supplies.manage
```

- `read`: dashboard, chamados, reservas e estoque.
- `create`: abrir chamado.
- `triage`: triagem e decisão técnica.
- `dispatch`: alocar reserva e suprimentos.
- `close`: restaurar, encerrar e assinar ata.
- `supplies.manage`: cadastrar suprimento e ajustar estoque.

A autorização é verificada no backend.

## Eventos e auditoria

```text
contingency.call_opened
contingency.call_triaged
contingency.reserve_allocated
contingency.urna_swapped
contingency.voting_restored
contingency.call_closed
contingency.call_cancelled
contingency.supply_moved
```

- Eventos contêm `entityId`, `callId`, seção, urna, status e ator.
- Nenhum documento de signatário ou detalhe sensível é emitido.
- A auditoria global observa os eventos; o histórico do chamado é imutável.

## Interface

```text
/contingency-supplies                  dashboard
/contingency-supplies/calls            fila de chamados
/contingency-supplies/calls/new        abertura
/contingency-supplies/calls/:id        cockpit do chamado
/contingency-supplies/supplies         estoque e movimentos
/contingency-supplies/reserves         pool de reservas
```

Requisitos:

- dashboard com seções interrompidas, MTTR, reservas disponíveis e suprimentos abaixo do mínimo;
- fila ordenada por severidade, SLA e tempo de interrupção;
- cockpit com triagem, despacho, troca, restauração, ata e timeline;
- formulário de troca com validação de lacres e urnas distintas;
- estoque com saldo, mínimo e movimentos;
- estados de loading, erro, vazio e permissão negada;
- acessibilidade por teclado, foco visível e contraste;
- CSS em CSS Modules do plugin.

## Critérios de aceite

1. Chamado registra seção, tipo de falha, severidade e SLA.
2. Triagem exige decisão e ator; despacho exige reserva/suprimento disponível.
3. A mesma urna reserva não é alocada simultaneamente para dois chamados ativos.
4. Troca exige urnas distintas, lacre rompido e novo lacre; inventário é atualizado pelo serviço público.
5. Estoque não fica negativo e movimentos são auditáveis.
6. Restauração e encerramento exigem confirmação e ata.
7. Permissões são verificadas no backend para cada ação.
8. Nenhum dado sensível de signatário é exposto em lista ou evento.
9. `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` e `npm run db:validate` passam.

## Testes e validação

- Unitários: transições, SLA, alocação única, troca, estoque, ata, cancelamento e permissões.
- Integração: chamado real com banco, reserva via inventário, troca, movimentos e eventos.
- E2E: abrir chamado, triar, despachar reserva, trocar urna, restaurar, encerrar e conferir ata; caso de estoque insuficiente.
- Executar `npm run spec:check`, `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run db:validate` e `npm run e2e` quando a infraestrutura estiver disponível.
- Registrar saída real; não declarar E2E aprovado sem execução.

## Decisões de implementação

- Tipos de falha: `POWER`, `HARDWARE`, `SEAL`, `SUPPLY`, `SOFTWARE`, `OTHER`.
- SLA a partir de `reportedAt`: `CRITICAL` 30 min, `HIGH` 60 min, `MEDIUM` 120 min, `LOW` 240 min.
- Pool de reservas por zona: urna do tipo `VOTING_MACHINE`, status `AVAILABLE`, condição `GOOD` ou `ATTENTION`, sem alocação ativa.
- A transferência de MR é declarada no swap; evidência binária obrigatória fica fora deste incremento.
- A ata usa aceite autenticado simples, sem assinatura digital nesta fase.
- Código do chamado: `CT-<ano>-<sequência>`.
- O fechamento libera as alocações ativas; a atualização do estado físico da urna permanece responsabilidade do inventário.
- A mesma urna não pode ter duas alocações ativas: regra de serviço em transação e índice único parcial no PostgreSQL.

## Evidência de implementação

- SPEC aprovada incorporada em `3279917`. Implementação e testes registrados em `3db6350`.
- `check:boundaries`, `typecheck`, `lint`, `build` e `db:validate` concluídos com sucesso. As 29 migrações e o seed foram aplicados em PostgreSQL 17 descartável.
- `npm test` aprovou 860 testes. O teste de integração da contingência, opt-in na execução padrão, também passou em execução separada com PostgreSQL.
- `npm run e2e` aprovou os 36 cenários, incluindo troca e restauração com ata, exclusividade da urna, saída de estoque insuficiente e navegação da fila ao cockpit.

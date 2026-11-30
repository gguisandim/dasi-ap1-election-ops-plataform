# Análise de impacto de indisponibilidades

## Status

`implemented`

## Objetivo

Permitir que um operador selecione um local de votação, veículo, equipe de campo ou ativo e veja quais rotas, tarefas e operações de campo seriam afetadas, com a origem explícita de cada relação.

A análise é consultiva e somente leitura. Ela não bloqueia operações, não altera disponibilidade, não cria eventos e não substitui as regras de negócio dos plugins de Rotas, Tarefas, Equipes de Campo ou Inventário.

## Escopo

A funcionalidade é uma extensão do plugin Central de Comando (`plugins/monitoring/command-center`) e usa o contrato compartilhado `@eops/shared/command-center`.

Entidades selecionáveis:

- `POLLING_PLACE` — local de votação;
- `VEHICLE` — veículo;
- `FIELD_TEAM` — equipe de campo;
- `ASSET` — ativo do inventário.

Seções de impacto:

- `routes` — `DistributionRoute`;
- `tasks` — `Task`;
- `operations` — `FieldDispatch` (operação de campo).

Não há migration, tabela, permissão ou evento novo. A leitura cruza dados persistidos pelos domínios existentes e respeita as permissões de leitura de cada domínio.

## Disponibilidade das entidades

O catálogo lista as entidades do escopo com uma marcação objetiva de indisponibilidade. A análise aceita qualquer entidade listada, inclusive disponível, mas o catálogo ordena primeiro as indisponíveis.

| Entidade | Indisponível quando |
| --- | --- |
| Local de votação | `status != ACTIVE` ou `monitoringStatus = OFFLINE` |
| Veículo | `status` em `MAINTENANCE`, `UNAVAILABLE` |
| Equipe de campo | `status = INACTIVE` ou nenhum integrante com estado operacional (`AVAILABLE`, `ASSIGNED`, `ON_DUTY`) |
| Ativo | `status` em `LOST`, `RETIRED`, `MAINTENANCE` ou `condition` em `DAMAGED`, `UNAVAILABLE` |

Cada item do catálogo expõe `unavailable` e, quando aplicável, `unavailableReason` em português do Brasil. O motivo é descritivo e não substitui o status original, que também é retornado.

Quando um pleito é informado, locais, equipes e ativos são limitados ao pleito. Veículos não possuem vínculo direto com pleito; o catálogo de veículos permanece global e a análise limita as rotas ao pleito informado.

## Relações e origem

Cada item afetado é único por identificador. Quando mais de uma relação aponta para o mesmo item, as origens são agregadas em `relations`, sem duplicar o item.

| Entidade | Seção | Relação | Origem |
| --- | --- | --- | --- |
| Local | Rotas | `RouteStop.pollingPlaceId` | `ROUTE_STOP` |
| Local | Rotas | `Delivery.pollingPlaceId` | `ROUTE_DELIVERY` |
| Local | Tarefas | `Task.pollingPlaceId` | `TASK_POLLING_PLACE` |
| Local | Operações | `FieldDispatch.pollingPlaceId` | `DISPATCH_POLLING_PLACE` |
| Veículo | Rotas | `DistributionRoute.vehicleId` | `ROUTE_VEHICLE` |
| Equipe | Rotas | `FieldAllocation.teamId` com `routeId` preenchido | `ROUTE_ALLOCATION` |
| Equipe | Tarefas | `FieldDispatch.teamId` com `taskId` preenchido | `TASK_DISPATCH` |
| Equipe | Operações | `FieldDispatch.teamId` | `DISPATCH_TEAM` |
| Ativo | Rotas | `DeliveryItem.assetId` → `Delivery.routeId` | `DELIVERY_ITEM_ASSET` |

Cada relação possui `origin`, `label` e `detail` opcional. O `detail` identifica a evidência concreta da relação, por exemplo ordem e ETA da parada, status da entrega, atividade da alocação, título do despacho ou descrição do item de entrega.

Somente itens abertos entram na análise:

- rotas com status diferente de `COMPLETED` e `CANCELLED`;
- tarefas com status diferente de `DONE` e `CANCELLED`;
- operações com status diferente de `COMPLETED`, `REJECTED` e `CANCELLED`;
- alocações de equipe com status `SCHEDULED` ou `ACTIVE`.

Itens encerrados permanecem no histórico dos domínios, mas não são apresentados como impacto futuro ou corrente.

## API

Ambos os endpoints exigem `command-center.read` no controller e nunca substituem as permissões de leitura dos domínios consultados.

### `GET /command-center/impact/catalog`

Parâmetros opcionais: `electionId`.

Resposta:

```ts
interface ImpactCatalog {
  generatedAt: string;
  scope: { electionId: string | null };
  sections: {
    pollingPlaces: ImpactCatalogSection;
    vehicles: ImpactCatalogSection;
    teams: ImpactCatalogSection;
    assets: ImpactCatalogSection;
  };
}

type ImpactCatalogSection =
  | { available: true; items: ImpactCatalogItem[] }
  | { available: false; reason: "FORBIDDEN"; items: [] };

interface ImpactCatalogItem {
  type: ImpactEntityType;
  id: string;
  label: string;
  detail: string | null;
  status: string;
  unavailable: boolean;
  unavailableReason: string | null;
  deepLink: string;
}
```

Permissões por seção do catálogo:

- locais: `elections.read`;
- veículos: `routes.read`;
- equipes: `field-teams.read`;
- ativos: `inventory.read`.

Seção sem permissão retorna `available: false`, `reason: "FORBIDDEN"` e lista vazia. Seções permitidas retornam `available: true` mesmo quando não há itens.

### `GET /command-center/impact`

Parâmetros obrigatórios: `entityType` e `entityId`. Parâmetro opcional: `electionId`.

`entityType` aceita exatamente `POLLING_PLACE`, `VEHICLE`, `FIELD_TEAM` e `ASSET`. Tipo desconhecido retorna HTTP 400. Entidade inexistente no escopo retorna HTTP 404.

Resposta:

```ts
interface ImpactAnalysis {
  generatedAt: string;
  scope: { electionId: string | null };
  entity: ImpactEntityRef;
  sections: {
    routes: ImpactSection<ImpactRoute>;
    tasks: ImpactSection<ImpactTask>;
    operations: ImpactSection<ImpactOperation>;
  };
  totals: { routes: number; tasks: number; operations: number };
}

interface ImpactEntityRef {
  type: ImpactEntityType;
  id: string;
  label: string;
  detail: string | null;
  status: string;
  unavailable: boolean;
  unavailableReason: string | null;
  deepLink: string;
}

interface ImpactRelation {
  origin: ImpactRelationOrigin;
  label: string;
  detail: string | null;
}

interface ImpactRoute {
  id: string;
  code: string;
  name: string;
  status: string;
  plannedDeparture: string | null;
  destinationName: string;
  relations: ImpactRelation[];
  deepLink: string;
}

interface ImpactTask {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueAt: string | null;
  relations: ImpactRelation[];
  deepLink: string;
}

interface ImpactOperation {
  id: string;
  title: string;
  status: string;
  priority: string;
  requestedAt: string;
  teamName: string;
  relations: ImpactRelation[];
  deepLink: string;
}

type ImpactSection<T> =
  | { available: true; items: T[] }
  | { available: false; reason: "FORBIDDEN"; items: [] };
```

Permissões por seção da análise:

- rotas: `routes.read`;
- tarefas: `tasks.read`;
- operações: `field-teams.read`.

`totals` conta apenas itens de seções disponíveis. Seção sem permissão não é consultada e não revela identificadores, contagens ou vínculos.

### Ordenação determinística

- catálogo: indisponíveis primeiro, depois `label` ascendente e `id` ascendente;
- rotas: `plannedDeparture` ascendente, nulos por último, depois `code` e `id`;
- tarefas: `dueAt` ascendente, nulos por último, depois `title` e `id`;
- operações: `requestedAt` ascendente, depois `title` e `id`;
- relações de um item: ordem fixa de `origin` definida no contrato, depois `detail` e `label`.

## Interface

A rota `/command-center/impact` apresenta:

1. breadcrumb para a Central de Comando;
2. filtro de pleito;
3. seletor de tipo de entidade e seletor de entidade, carregados pelo catálogo;
4. cartão da entidade com rótulo, detalhe, status, indisponibilidade e motivo;
5. resumo com total de rotas, tarefas e operações afetadas;
6. uma seção por domínio, com estado de carregamento, erro, vazio e sem permissão;
7. em cada item afetado, os dados principais e a origem de cada relação, com link para a tela existente do domínio quando houver rota pública.

A página deve ser acessível por teclado, usar tabelas ou listas semânticas, manter responsividade abaixo de 900 px e exibir loading, erro e estado vazio explícitos. A página não cria dados e não oferece ação de escrita.

A Central de Comando deve oferecer um link visível para a nova página.

## Critérios de aceite

1. A Central de Comando expõe a página de análise de impacto e a API responde com o contrato acima.
2. O catálogo lista locais, veículos, equipes e ativos, ordena indisponíveis primeiro e marca indisponibilidade conforme a tabela normativa.
3. A análise de um local retorna rotas por parada e por entrega, tarefas vinculadas e operações vinculadas, agregando origens repetidas no mesmo item.
4. A análise de um veículo retorna rotas vinculadas ao veículo.
5. A análise de uma equipe retorna rotas de alocações, tarefas de despachos e operações de despachos, com a origem correspondente.
6. A análise de um ativo retorna rotas de entregas que contenham o ativo.
7. Itens encerrados não aparecem; itens abertos aparecem mesmo quando a entidade está disponível.
8. Seções sem permissão retornam `FORBIDDEN` sem vazar dados; seções permitidas retornam lista vazia quando não há impacto.
9. Tipo de entidade inválido retorna HTTP 400 e entidade inexistente no escopo retorna HTTP 404.
10. A página exibe loading, erro, vazio e sem permissão, com links para rotas, tarefas e operações quando disponíveis.

## Validação

- Testes unitários do serviço no plugin para: regras de indisponibilidade, catálogo ordenado, agregação e deduplicação de origens, filtro de itens abertos, permissões por seção, 400 e 404.
- Testes de contrato para os tipos compartilhados e ordenação determinística.
- `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, `npm test` e `npm run build`.
- A execução E2E depende de aplicação e banco inicializados; registrar a pendência real se o ambiente não estiver disponível.

## Evidência da implementação

- Implementação e testes no commit `a5ae86e`.
- `npm run check:boundaries` passou com 38 workspaces sem imports internos cruzados.
- `npm run typecheck`, `npm run lint` e `npm run build` passaram.
- `npm test` passou com 81 arquivos e 862 testes, incluindo 9 testes do serviço de impacto e 3 testes do contrato compartilhado.
- E2E não executado: a API em `http://127.0.0.1:3001` não estava disponível no ambiente local. Pendência de execução com aplicação e banco inicializados.

## Fora de escopo

- alterar disponibilidade, status, alocação, rota, tarefa ou operação;
- sugerir ou executar realocação automática;
- simular cenários de indisponibilidade;
- notificar usuários ou emitir eventos;
- criar permissões, tabelas, migrations ou seeds;
- análise de impacto para entidades que não sejam local, veículo, equipe ou ativo;
- inclusão de incidentes, transmissão, preparação, turnos ou recursos como seções de impacto nesta versão.

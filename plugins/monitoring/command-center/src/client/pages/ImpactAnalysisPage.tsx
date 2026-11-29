import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  Badge,
  Breadcrumb,
  Card,
  EmptyState,
  ErrorState,
  LinkButton,
  Loading,
  Select,
  useAsync,
} from "@eops/ui";
import { formatDateTime } from "@eops/shared/format";
import {
  IMPACT_ENTITY_LABELS,
  type ImpactAnalysis,
  type ImpactCatalog,
  type ImpactEntityType,
  type ImpactOperation,
  type ImpactRelation,
  type ImpactRoute,
  type ImpactSection,
  type ImpactTask,
} from "@eops/shared/command-center";
import { commandCenterService } from "../services/commandCenterService";
import styles from "../styles/command-center.module.css";

const ENTITY_TYPES: ImpactEntityType[] = [
  "POLLING_PLACE",
  "VEHICLE",
  "FIELD_TEAM",
  "ASSET",
];

const SECTION_KEY: Record<
  ImpactEntityType,
  keyof ImpactCatalog["sections"]
> = {
  POLLING_PLACE: "pollingPlaces",
  VEHICLE: "vehicles",
  FIELD_TEAM: "teams",
  ASSET: "assets",
};

const ENTITY_EMPTY: Record<ImpactEntityType, string> = {
  POLLING_PLACE: "Nenhum local de votação disponível para o filtro.",
  VEHICLE: "Nenhum veículo cadastrado.",
  FIELD_TEAM: "Nenhuma equipe de campo disponível para o filtro.",
  ASSET: "Nenhum ativo disponível para o filtro.",
};

function statusTone(status: string): "neutral" | "success" | "warning" | "danger" {
  if (["CRITICAL", "FAILED", "LOST", "RETIRED", "UNAVAILABLE", "DAMAGED", "INACTIVE", "OFFLINE"].includes(status)) {
    return "danger";
  }
  if (["ATTENTION", "DELAYED", "MAINTENANCE", "BLOCKED", "REJECTED"].includes(status)) {
    return "warning";
  }
  if (["COMPLETED", "DELIVERED", "DONE", "AVAILABLE", "ACTIVE", "NORMAL", "SUCCESS"].includes(status)) {
    return "success";
  }
  return "neutral";
}

function RelationList({ relations }: { relations: ImpactRelation[] }) {
  return (
    <ul className={styles.impactRelations}>
      {relations.map((relation, index) => (
        <li key={`${relation.origin}-${index}`} className={styles.impactRelation}>
          <strong>{relation.label}</strong>
          {relation.detail && <span>{relation.detail}</span>}
        </li>
      ))}
    </ul>
  );
}

function RouteItem({ route }: { route: ImpactRoute }) {
  return (
    <li className={styles.impactItem}>
      <div className={styles.impactItemMain}>
        <div>
          <Link to={route.deepLink}>
            {route.code} · {route.name}
          </Link>
          <p>
            Destino: {route.destinationName}
            {route.plannedDeparture
              ? ` · Saída prevista: ${formatDateTime(route.plannedDeparture)}`
              : " · Saída prevista não definida"}
          </p>
        </div>
        <div className={styles.impactBadges}>
          <Badge tone={statusTone(route.status)}>{route.status}</Badge>
        </div>
      </div>
      <RelationList relations={route.relations} />
    </li>
  );
}

function TaskItem({ task }: { task: ImpactTask }) {
  return (
    <li className={styles.impactItem}>
      <div className={styles.impactItemMain}>
        <div>
          <Link to={task.deepLink}>{task.title}</Link>
          <p>
            Prazo: {task.dueAt ? formatDateTime(task.dueAt) : "não definido"}
          </p>
        </div>
        <div className={styles.impactBadges}>
          <Badge tone={statusTone(task.priority)}>{task.priority}</Badge>
          <Badge tone={statusTone(task.status)}>{task.status}</Badge>
        </div>
      </div>
      <RelationList relations={task.relations} />
    </li>
  );
}

function OperationItem({ operation }: { operation: ImpactOperation }) {
  return (
    <li className={styles.impactItem}>
      <div className={styles.impactItemMain}>
        <div>
          <Link to={operation.deepLink}>{operation.title}</Link>
          <p>
            Equipe: {operation.teamName} · Solicitada em{" "}
            {formatDateTime(operation.requestedAt)}
          </p>
        </div>
        <div className={styles.impactBadges}>
          <Badge tone={statusTone(operation.priority)}>
            {operation.priority}
          </Badge>
          <Badge tone={statusTone(operation.status)}>{operation.status}</Badge>
        </div>
      </div>
      <RelationList relations={operation.relations} />
    </li>
  );
}

function SectionShell<T>({
  title,
  description,
  section,
  emptyTitle,
  emptyDescription,
  renderItem,
}: {
  title: string;
  description: string;
  section: ImpactSection<T>;
  emptyTitle: string;
  emptyDescription: string;
  renderItem: (item: T) => ReactNode;
}) {
  return (
    <Card>
      <div className={styles.sectionTitle}>
        <div>
          <h2>{title}</h2>
          <p className={styles.muted}>{description}</p>
        </div>
        <span className={styles.muted}>
          {section.available ? `${section.items.length} item(ns)` : "sem permissão"}
        </span>
      </div>
      {!section.available ? (
        <p className={styles.unavailable}>
          Sua sessão não possui permissão de leitura para este domínio.
        </p>
      ) : section.items.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <ul className={styles.impactList}>
          {section.items.map((item) => renderItem(item))}
        </ul>
      )}
    </Card>
  );
}

export function ImpactAnalysisPage() {
  const [electionId, setElectionId] = useState("");
  const [entityType, setEntityType] = useState<ImpactEntityType>("POLLING_PLACE");
  const [entityId, setEntityId] = useState("");

  const elections = useAsync(commandCenterService.elections, []);
  const catalog = useAsync(
    () => commandCenterService.impactCatalog({ electionId: electionId || undefined }),
    [electionId],
  );

  const catalogSection = catalog.data?.sections[SECTION_KEY[entityType]];
  const entities = useMemo(
    () => (catalogSection?.available ? catalogSection.items : []),
    [catalogSection],
  );

  useEffect(() => {
    if (entities.length === 0) {
      if (entityId) setEntityId("");
      return;
    }
    if (!entities.some((entity) => entity.id === entityId)) {
      setEntityId(entities[0].id);
    }
  }, [entities, entityId]);

  const analysis = useAsync<ImpactAnalysis | undefined>(
    () =>
      entityId
        ? commandCenterService.impactAnalysis({
            entityType,
            entityId,
            electionId: electionId || undefined,
          })
        : Promise.resolve(undefined),
    [entityType, entityId, electionId],
  );

  const current = analysis.data?.entity.id === entityId ? analysis.data : undefined;
  const selectedEntity = entities.find((entity) => entity.id === entityId);

  return (
    <section className={styles.page}>
      <Breadcrumb
        items={[
          { label: "Central de Comando", to: "/command-center" },
          { label: "Análise de impacto" },
        ]}
      />
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>ANÁLISE DE IMPACTO</span>
          <h1>Indisponibilidades e dependências operacionais</h1>
          <p>
            Selecione um local, veículo, equipe ou ativo para ver rotas, tarefas
            e operações de campo que seriam afetadas, com a origem de cada
            relação.
          </p>
        </div>
        <div className={styles.headerActions}>
          <LinkButton secondary to="/command-center">
            Voltar ao painel
          </LinkButton>
        </div>
      </header>

      <Card>
        <div className={styles.filters}>
          <Select
            aria-label="Pleito"
            value={electionId}
            onChange={(event) => {
              setElectionId(event.target.value);
              setEntityId("");
            }}
          >
            <option value="">Todos os pleitos</option>
            {(elections.data ?? []).map((election) => (
              <option key={election.id} value={election.id}>
                {election.name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Tipo de entidade"
            value={entityType}
            onChange={(event) => {
              setEntityType(event.target.value as ImpactEntityType);
              setEntityId("");
            }}
          >
            {ENTITY_TYPES.map((type) => (
              <option key={type} value={type}>
                {IMPACT_ENTITY_LABELS[type]}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Entidade"
            value={entityId}
            disabled={!catalogSection?.available || entities.length === 0}
            onChange={(event) => setEntityId(event.target.value)}
          >
            {entities.length === 0 && <option value="">Sem entidades</option>}
            {entities.map((entity) => (
              <option key={entity.id} value={entity.id}>
                {entity.label}
                {entity.unavailable ? " · indisponível" : ""}
              </option>
            ))}
          </Select>
        </div>
        <p className={styles.muted}>
          A análise é somente leitura. Entidades indisponíveis aparecem
          primeiro; itens encerrados não são contados.
        </p>
      </Card>

      {catalog.loading && <Loading label="Carregando entidades…" />}
      {catalog.error && (
        <ErrorState error={catalog.error} onRetry={catalog.reload} />
      )}
      {catalog.data && !catalogSection?.available && (
        <Card>
          <EmptyState
            title="Domínio sem permissão"
            description={`Sua sessão não pode listar ${IMPACT_ENTITY_LABELS[
              entityType
            ].toLowerCase()} para análise de impacto.`}
          />
        </Card>
      )}
      {catalog.data && catalogSection?.available && entities.length === 0 && (
        <Card>
          <EmptyState
            title="Nenhuma entidade encontrada"
            description={ENTITY_EMPTY[entityType]}
          />
        </Card>
      )}

      {selectedEntity && (
        <Card className={styles.impactEntity}>
          <div className={styles.impactEntityHeader}>
            <div>
              <span className={styles.eyebrow}>
                {IMPACT_ENTITY_LABELS[selectedEntity.type]}
              </span>
              <h2>{selectedEntity.label}</h2>
              <p className={styles.muted}>{selectedEntity.detail ?? "—"}</p>
            </div>
            <div className={styles.impactBadges}>
              <Badge tone={statusTone(selectedEntity.status)}>
                {selectedEntity.status}
              </Badge>
              <Badge tone={selectedEntity.unavailable ? "danger" : "success"}>
                {selectedEntity.unavailable ? "Indisponível" : "Disponível"}
              </Badge>
            </div>
          </div>
          {selectedEntity.unavailableReason && (
            <p className={styles.impactReason}>
              {selectedEntity.unavailableReason}
            </p>
          )}
        </Card>
      )}

      {analysis.loading && <Loading label="Calculando impacto…" />}
      {analysis.error && (
        <ErrorState error={analysis.error} onRetry={analysis.reload} />
      )}

      {current && (
        <>
          <div className={styles.impactSummary}>
            <Card>
              <span className={styles.muted}>Rotas afetadas</span>
              <strong>{current.totals.routes}</strong>
            </Card>
            <Card>
              <span className={styles.muted}>Tarefas afetadas</span>
              <strong>{current.totals.tasks}</strong>
            </Card>
            <Card>
              <span className={styles.muted}>Operações afetadas</span>
              <strong>{current.totals.operations}</strong>
            </Card>
          </div>

          <SectionShell
            title="Rotas"
            description="Rotas abertas que usam a entidade ou passam pelo local."
            section={current.sections.routes}
            emptyTitle="Nenhuma rota afetada"
            emptyDescription="Não há rota aberta vinculada a esta entidade no escopo."
            renderItem={(route) => <RouteItem key={route.id} route={route} />}
          />
          <SectionShell
            title="Tarefas"
            description="Tarefas abertas vinculadas diretamente ou por despacho de campo."
            section={current.sections.tasks}
            emptyTitle="Nenhuma tarefa afetada"
            emptyDescription="Não há tarefa aberta vinculada a esta entidade no escopo."
            renderItem={(task) => <TaskItem key={task.id} task={task} />}
          />
          <SectionShell
            title="Operações"
            description="Despachos de campo abertos vinculados ao local ou à equipe."
            section={current.sections.operations}
            emptyTitle="Nenhuma operação afetada"
            emptyDescription="Não há operação de campo aberta vinculada a esta entidade no escopo."
            renderItem={(operation) => (
              <OperationItem key={operation.id} operation={operation} />
            )}
          />
        </>
      )}
    </section>
  );
}

import {
  CONTINGENCY_FAILURE_TYPES,
  CONTINGENCY_FAILURE_TYPE_LABELS,
  CONTINGENCY_SEVERITIES,
  CONTINGENCY_SEVERITY_LABELS,
  CONTINGENCY_SLA_MINUTES,
  CONTINGENCY_STATUSES,
  CONTINGENCY_STATUS_LABELS,
} from "@eops/shared/contingency";
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  LinkButton,
  useAsync,
} from "@eops/ui";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type {
  ContingencyCallListItem,
  ContingencyCallQuery,
  ContingencyFailureType,
  ContingencySeverity,
  ContingencyUrgency,
  ReferencesQuery,
} from "../types";
import {
  ActionForm,
  assetLabel,
  Choice,
  enumOptions,
  formatDate,
  Page,
  read,
  Resource,
  stockLabel,
} from "./components";
import { base, service } from "./service";
import styles from "./contingency.module.css";

const urgencyLabels: Record<ContingencyUrgency, string> = {
  ON_TRACK: "No prazo",
  DUE_SOON: "Prazo próximo",
  OVERDUE: "Prazo excedido",
  COMPLETED: "Concluído",
};

const urgencyTones = {
  ON_TRACK: "neutral",
  DUE_SOON: "warning",
  OVERDUE: "danger",
  COMPLETED: "success",
} as const;

const failureOptions = enumOptions(
  CONTINGENCY_FAILURE_TYPES,
  CONTINGENCY_FAILURE_TYPE_LABELS,
);
const severityOptions = enumOptions(
  CONTINGENCY_SEVERITIES,
  CONTINGENCY_SEVERITY_LABELS,
);
const statusOptions = enumOptions(
  CONTINGENCY_STATUSES,
  CONTINGENCY_STATUS_LABELS,
);

function CallTable({
  calls,
  caption,
}: {
  calls: ContingencyCallListItem[];
  caption: string;
}) {
  if (!calls.length)
    return (
      <EmptyState
        title="Nenhum chamado"
        description="Nenhum chamado encontrado para os filtros atuais."
      />
    );
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <caption className={styles.caption}>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Chamado</th>
            <th scope="col">Local e seção</th>
            <th scope="col">Falha</th>
            <th scope="col">Severidade</th>
            <th scope="col">Situação</th>
            <th scope="col">Abertura</th>
            <th scope="col">SLA</th>
          </tr>
        </thead>
        <tbody>
          {calls.map((item) => (
            <tr key={item.id}>
              <td>
                <Link to={`${base}/calls/${item.id}`}>{item.code}</Link>
              </td>
              <td>
                {item.pollingPlaceName ?? "—"} ·{" "}
                {item.pollingSectionNumber ?? "—"}
              </td>
              <td>{CONTINGENCY_FAILURE_TYPE_LABELS[item.failureType]}</td>
              <td>{CONTINGENCY_SEVERITY_LABELS[item.severity]}</td>
              <td>{CONTINGENCY_STATUS_LABELS[item.status]}</td>
              <td>{formatDate(item.reportedAt)}</td>
              <td>
                {formatDate(item.slaDeadline)}{" "}
                <Badge tone={urgencyTones[item.urgency]}>
                  {urgencyLabels[item.urgency]}
                </Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function NewCallButton() {
  const user = useAsync(service.currentUser, []);
  return user.data?.permissions.includes("contingency.create") ? (
    <LinkButton to={`${base}/calls/new`}>Abrir chamado</LinkButton>
  ) : null;
}

function LocationFields({
  query,
  change,
  includeSection = false,
  requireElection = false,
}: {
  query: ReferencesQuery & { pollingSectionId?: string };
  change: (query: ReferencesQuery & { pollingSectionId?: string }) => void;
  includeSection?: boolean;
  requireElection?: boolean;
}) {
  const elections = useAsync(service.references, []);
  const { electionId, electoralZoneId, pollingPlaceId } = query;
  const zones = useAsync(
    () =>
      electionId
        ? service.references({ electionId })
        : Promise.resolve(undefined),
    [electionId],
  );
  const places = useAsync(
    () =>
      electoralZoneId
        ? service.references({ electionId, electoralZoneId })
        : Promise.resolve(undefined),
    [electionId, electoralZoneId],
  );
  const sections = useAsync(
    () =>
      pollingPlaceId
        ? service.references({ electionId, electoralZoneId, pollingPlaceId })
        : Promise.resolve(undefined),
    [electionId, electoralZoneId, pollingPlaceId],
  );

  return (
    <>
      <Choice
        label="Pleito"
        required={requireElection}
        value={electionId ?? ""}
        placeholder={requireElection ? "Selecione" : "Todos os pleitos"}
        options={(elections.data?.elections ?? []).map(({ id, name }) => ({
          id,
          label: name,
        }))}
        onChange={(event) =>
          change({ electionId: event.target.value || undefined })
        }
      />
      <Choice
        label="Zona"
        required={requireElection}
        value={electoralZoneId ?? ""}
        disabled={!electionId || zones.loading}
        placeholder={requireElection ? "Selecione" : "Todas as zonas"}
        options={(zones.data?.zones ?? []).map(({ id, name, number }) => ({
          id,
          label: `Zona ${number} · ${name}`,
        }))}
        onChange={(event) =>
          change({
            electionId,
            electoralZoneId: event.target.value || undefined,
          })
        }
      />
      {includeSection && (
        <>
          <Choice
            label="Local de votação"
            required={requireElection}
            value={pollingPlaceId ?? ""}
            disabled={!electoralZoneId || places.loading}
            placeholder={requireElection ? "Selecione" : "Todos os locais"}
            options={(places.data?.pollingPlaces ?? []).map(({ id, name }) => ({
              id,
              label: name,
            }))}
            onChange={(event) =>
              change({
                electionId,
                electoralZoneId,
                pollingPlaceId: event.target.value || undefined,
              })
            }
          />
          <Choice
            label="Seção"
            required={requireElection}
            value={query.pollingSectionId ?? ""}
            disabled={!pollingPlaceId || sections.loading}
            placeholder={requireElection ? "Selecione" : "Todas as seções"}
            options={(sections.data?.pollingSections ?? []).map(
              ({ id, number }) => ({ id, label: String(number) }),
            )}
            onChange={(event) =>
              change({
                ...query,
                pollingSectionId: event.target.value || undefined,
              })
            }
          />
        </>
      )}
      {[elections, zones, places, sections].map((source, index) =>
        source.error ? (
          <Resource key={index} source={source}>
            {() => null}
          </Resource>
        ) : null,
      )}
    </>
  );
}

export function DashboardPage() {
  const [scope, setScope] = useState<ReferencesQuery>({});
  const dashboard = useAsync(() => service.dashboard(scope), [scope]);
  return (
    <Page title="Painel de contingência" action={<NewCallButton />}>
      <div className={styles.filters}>
        <LocationFields query={scope} change={setScope} />
      </div>
      <Resource source={dashboard}>
        {(data) => (
          <>
            <div className={styles.grid}>
              {[
                ["Seções interrompidas", data.totals.interruptedSections],
                [
                  "Tempo médio para restabelecer (MTTR)",
                  data.averageMttrMinutes === null
                    ? "—"
                    : `${data.averageMttrMinutes} min`,
                ],
                ["Urnas reservas disponíveis", data.reservesAvailable],
                ["Estoques em nível crítico", data.lowStock.length],
              ].map(([label, value]) => (
                <Card key={label} className={styles.metric}>
                  <span>{label}</span>
                  <strong>{value}</strong>
                </Card>
              ))}
            </div>
            <Card>
              <CallTable caption="Chamados recentes" calls={data.recentCalls} />
            </Card>
            {data.lowStock.length > 0 && (
              <Card className={styles.stack}>
                <h2>Suprimentos em nível crítico</h2>
                <ul>
                  {data.lowStock.map((stock) => (
                    <li key={stock.id}>
                      {stock.supply?.name ?? stock.supplyId} ·{" "}
                      {stockLabel(stock)} · {stock.quantity} em estoque (mínimo{" "}
                      {stock.minimumQuantity})
                    </li>
                  ))}
                </ul>
                <Link to={`${base}/supplies`}>Consultar suprimentos</Link>
              </Card>
            )}
          </>
        )}
      </Resource>
    </Page>
  );
}

export function CallsPage() {
  const [query, setQuery] = useState<ContingencyCallQuery>({ page: 1 });
  const calls = useAsync(() => service.calls(query), [query]);
  function filter(patch: ContingencyCallQuery) {
    setQuery((current) => ({ ...current, ...patch, page: 1 }));
  }
  return (
    <Page title="Fila de chamados" action={<NewCallButton />}>
      <div className={styles.filters}>
        <LocationFields
          query={query}
          includeSection
          change={(scope) =>
            filter({
              electionId: scope.electionId,
              electoralZoneId: scope.electoralZoneId,
              pollingPlaceId: scope.pollingPlaceId,
              pollingSectionId: scope.pollingSectionId,
            })
          }
        />
        <Field label="Buscar chamado">
          <Input
            value={query.search ?? ""}
            type="search"
            maxLength={120}
            onChange={(event) => filter({ search: event.target.value })}
          />
        </Field>
        <Choice
          label="Situação"
          placeholder="Todas"
          options={statusOptions}
          value={query.status ?? ""}
          onChange={(event) =>
            filter({
              status: (event.target.value ||
                undefined) as ContingencyCallQuery["status"],
            })
          }
        />
        <Choice
          label="Severidade"
          placeholder="Todas"
          options={severityOptions}
          value={query.severity ?? ""}
          onChange={(event) =>
            filter({
              severity: (event.target.value ||
                undefined) as ContingencyCallQuery["severity"],
            })
          }
        />
        <Choice
          label="Tipo de falha"
          placeholder="Todos"
          options={failureOptions}
          value={query.failureType ?? ""}
          onChange={(event) =>
            filter({
              failureType: (event.target.value ||
                undefined) as ContingencyCallQuery["failureType"],
            })
          }
        />
        <Field label="Abertura a partir de">
          <Input
            type="date"
            onChange={(event) =>
              filter({
                from: event.target.value
                  ? new Date(`${event.target.value}T00:00:00`).toISOString()
                  : undefined,
              })
            }
          />
        </Field>
        <Field label="Abertura até">
          <Input
            type="date"
            onChange={(event) =>
              filter({
                to: event.target.value
                  ? new Date(`${event.target.value}T23:59:59.999`).toISOString()
                  : undefined,
              })
            }
          />
        </Field>
      </div>
      <Resource source={calls}>
        {(data) => (
          <>
            <Card>
              <CallTable caption="Chamados por prioridade" calls={data.items} />
            </Card>
            {data.totalPages > 1 && (
              <nav
                className={styles.toolbar}
                aria-label="Paginação dos chamados"
              >
                <Button
                  secondary
                  type="button"
                  disabled={data.page <= 1}
                  onClick={() => setQuery({ ...query, page: data.page - 1 })}
                >
                  Anterior
                </Button>
                <span>
                  Página {data.page} de {data.totalPages} · {data.total}{" "}
                  chamados
                </span>
                <Button
                  secondary
                  type="button"
                  disabled={data.page >= data.totalPages}
                  onClick={() => setQuery({ ...query, page: data.page + 1 })}
                >
                  Próxima
                </Button>
              </nav>
            )}
          </>
        )}
      </Resource>
    </Page>
  );
}

export function NewCallPage() {
  const navigate = useNavigate();
  const user = useAsync(service.currentUser, []);
  const [location, setLocation] = useState<
    ReferencesQuery & { pollingSectionId?: string }
  >({});
  const [severity, setSeverity] = useState<ContingencySeverity | "">("");
  const { electionId, electoralZoneId, pollingPlaceId } = location;
  const incidents = useAsync(
    () =>
      pollingPlaceId
        ? service.references({ electionId, electoralZoneId, pollingPlaceId })
        : Promise.resolve(undefined),
    [electionId, electoralZoneId, pollingPlaceId],
  );

  return (
    <Page title="Abrir chamado">
      <Breadcrumb
        items={[
          { to: `${base}/calls`, label: "Chamados" },
          { label: "Novo chamado" },
        ]}
      />
      <Resource source={user}>
        {(current) =>
          current.permissions.includes("contingency.create") ? (
            <Card>
              <ActionForm
                action="Registrar chamado"
                save={async (form) => {
                  if (
                    !location.electionId ||
                    !location.pollingSectionId ||
                    !severity
                  ) {
                    throw new Error(
                      "Selecione o pleito, a seção e a severidade.",
                    );
                  }
                  const reportedAt = read(form, "reportedAt");
                  const created = await service.create({
                    electionId: location.electionId,
                    pollingSectionId: location.pollingSectionId,
                    failureType: read(
                      form,
                      "failureType",
                    ) as ContingencyFailureType,
                    severity,
                    description: read(form, "description"),
                    incidentId: read(form, "incidentId") || undefined,
                    reportedAt: reportedAt
                      ? new Date(reportedAt).toISOString()
                      : undefined,
                  });
                  navigate(`${base}/calls/${created.id}`);
                }}
              >
                <div className={styles.filters}>
                  <LocationFields
                    query={location}
                    change={setLocation}
                    includeSection
                    requireElection
                  />
                </div>
                <div className={styles.filters}>
                  <Choice
                    label="Tipo de falha"
                    name="failureType"
                    required
                    options={failureOptions}
                  />
                  <Choice
                    label="Severidade"
                    name="severity"
                    required
                    options={severityOptions}
                    value={severity}
                    onChange={(event) =>
                      setSeverity(
                        event.target.value as ContingencySeverity | "",
                      )
                    }
                  />
                  <Field label="Hora da ocorrência (opcional)">
                    <Input name="reportedAt" type="datetime-local" />
                  </Field>
                </div>
                {severity && (
                  <div role="status">
                    Prazo para restabelecer: {CONTINGENCY_SLA_MINUTES[severity]}{" "}
                    minutos a partir da ocorrência.
                  </div>
                )}
                <Choice
                  key={location.pollingPlaceId}
                  label="Incidente associado (opcional)"
                  name="incidentId"
                  disabled={!location.pollingPlaceId || incidents.loading}
                  placeholder="Sem incidente"
                  options={(incidents.data?.incidents ?? []).map(
                    ({ id, code, title }) => ({
                      id,
                      label: `${code} · ${title}`,
                    }),
                  )}
                />
                {incidents.error && (
                  <Resource source={incidents}>{() => null}</Resource>
                )}
                <Field label="Descrição">
                  <textarea
                    name="description"
                    required
                    minLength={5}
                    maxLength={4000}
                    rows={4}
                  />
                </Field>
              </ActionForm>
            </Card>
          ) : (
            <EmptyState
              title="Acesso negado"
              description="Seu perfil não pode abrir chamados de contingência."
            />
          )
        }
      </Resource>
    </Page>
  );
}

export function ReservesPage() {
  const [scope, setScope] = useState<ReferencesQuery>({});
  const reserves = useAsync(() => service.reserves(scope), [scope]);
  return (
    <Page title="Urnas de reserva">
      <div className={styles.filters}>
        <LocationFields query={scope} change={setScope} />
      </div>
      <Resource source={reserves}>
        {(items) =>
          items.length ? (
            <Card>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <caption className={styles.caption}>
                    Pool de urnas de reserva
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Urna</th>
                      <th scope="col">Zona</th>
                      <th scope="col">Local</th>
                      <th scope="col">Condição</th>
                      <th scope="col">Disponibilidade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((asset) => (
                      <tr key={asset.id}>
                        <td>{assetLabel(asset)}</td>
                        <td>{asset.electoralZone?.name ?? "—"}</td>
                        <td>{asset.pollingPlace?.name ?? "—"}</td>
                        <td>
                          {asset.condition === "GOOD"
                            ? "Boa"
                            : asset.condition === "ATTENTION"
                              ? "Atenção"
                              : asset.condition}
                        </td>
                        <td>
                          {asset.allocatedCallId ? (
                            <Link to={`${base}/calls/${asset.allocatedCallId}`}>
                              {asset.allocatedCallCode ?? "Alocada"}
                            </Link>
                          ) : (
                            <Badge tone="success">Disponível</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : (
            <EmptyState
              title="Nenhuma urna reserva"
              description="Nenhuma urna encontrada para os filtros atuais."
            />
          )
        }
      </Resource>
    </Page>
  );
}

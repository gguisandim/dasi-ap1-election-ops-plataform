import { Badge, Card, ErrorState, Loading, Select, useAsync } from "@eops/ui";
import { useState } from "react";
import { Link } from "react-router-dom";
import { InspectionsNav } from "../components/InspectionsNav";
import { pollingPlaceInspectionsService as service } from "../services/pollingPlaceInspectionsService";
import { DIMENSION, STATUS } from "../labels";
import styles from "../styles/inspections.module.css";
export function InspectionsDashboardPage() {
  const references = useAsync(service.references, []);
  const [electionId, setElectionId] = useState("");
  const [electoralZoneId, setElectoralZoneId] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const zones =
    references.data?.zones.filter(
      (zone) => !electionId || zone.electionId === electionId,
    ) ?? [];
  const state = useAsync(
    () =>
      service.dashboard({
        electionId: electionId || undefined,
        electoralZoneId: electoralZoneId || undefined,
        assigneeId: assigneeId || undefined,
      }),
    [electionId, electoralZoneId, assigneeId],
  );
  return (
    <section className={styles.page}>
      <InspectionsNav />
      <header className={styles.header}>
        <div>
          <span>OPERAÇÕES</span>
          <h1>Vistorias de locais</h1>
          <p>
            Condições de acesso, energia, conectividade, sinalização e
            infraestrutura.
          </p>
        </div>
        <Link className={styles.primary} to="/polling-place-inspections/new">
          Nova vistoria
        </Link>
      </header>
      <Card>
        {references.loading && <Loading />}
        {references.error && (
          <ErrorState error={references.error} onRetry={references.reload} />
        )}
        <div className={styles.filters}>
          <label>
            Pleito
            <Select
              value={electionId}
              onChange={(event) => {
                setElectionId(event.target.value);
                setElectoralZoneId("");
              }}
            >
              <option value="">Todos</option>
              {references.data?.elections.map((election) => (
                <option key={election.id} value={election.id}>
                  {election.name}
                </option>
              ))}
            </Select>
          </label>
          <label>
            Zona
            <Select
              value={electoralZoneId}
              onChange={(event) => setElectoralZoneId(event.target.value)}
            >
              <option value="">Todas</option>
              {zones.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  Zona {zone.number} · {zone.name}
                </option>
              ))}
            </Select>
          </label>
          <label>
            Responsável
            <Select
              value={assigneeId}
              onChange={(event) => setAssigneeId(event.target.value)}
            >
              <option value="">Todos</option>
              {references.data?.users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} · {user.email}
                </option>
              ))}
            </Select>
          </label>
        </div>
      </Card>
      {state.loading && <Loading />}
      {state.error && (
        <ErrorState error={state.error} onRetry={state.reload} />
      )}{" "}
      {state.data && (
        <>
          <div className={styles.metrics}>
            {[
              ["Vistorias", state.data.total],
              ["Agendadas", state.data.scheduled],
              ["Em execução", state.data.inProgress],
              ["Em revisão", state.data.submitted],
              ["Aprovadas", state.data.approved],
              ["Inaptas", state.data.unfit],
              ["Impedimentos", state.data.openBlocking],
              ["Progresso médio", `${state.data.averageProgress}%`],
              ["Vistorias aprovadas (%)", `${state.data.coverage}%`],
            ].map(([label, value]) => (
              <Card key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </Card>
            ))}
          </div>
          <Card>
            <h2>Dimensões críticas</h2>
            <p>Vistorias com achados abertos por dimensão.</p>
            <dl className={styles.metrics}>
              {Object.entries(state.data.criticalDimensions).map(
                ([dimension, count]) => (
                  <div key={dimension}>
                    <dt>{DIMENSION[dimension as keyof typeof DIMENSION]}</dt>
                    <dd>{count}</dd>
                  </div>
                ),
              )}
            </dl>
          </Card>
          <Card>
            <h2>Exigem atenção</h2>
            {state.data.attention.length ? (
              <div className={styles.table}>
                <table>
                  <thead>
                    <tr>
                      <th>Local</th>
                      <th>Zona</th>
                      <th>Status</th>
                      <th>Progresso</th>
                      <th>Impedimentos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.data.attention.map((i) => (
                      <tr key={i.id}>
                        <td>
                          <Link to={`/polling-place-inspections/${i.id}`}>
                            {i.pollingPlace.name}
                          </Link>
                        </td>
                        <td>{i.electoralZone.number}</td>
                        <td>
                          <Badge>{STATUS[i.status]}</Badge>
                        </td>
                        <td>{i.progress}%</td>
                        <td>{i.openBlockingFindings}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className={styles.empty}>Nenhuma vistoria exige atenção.</p>
            )}
          </Card>
        </>
      )}
    </section>
  );
}

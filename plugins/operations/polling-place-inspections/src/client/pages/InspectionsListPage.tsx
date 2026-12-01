import {
  Badge,
  Card,
  ErrorState,
  Input,
  Loading,
  Select,
  useAsync,
} from "@eops/ui";
import { useState } from "react";
import { Link } from "react-router-dom";
import type {
  InspectionDimension,
  InspectionFitness,
  InspectionStatus,
} from "../../types";
import { InspectionsNav } from "../components/InspectionsNav";
import { DIMENSION, FITNESS, STATUS } from "../labels";
import { pollingPlaceInspectionsService as service } from "../services/pollingPlaceInspectionsService";
import styles from "../styles/inspections.module.css";
export function InspectionsListPage() {
  const [status, setStatus] = useState("");
  const [fitness, setFitness] = useState("");
  const references = useAsync(service.references, []);
  const [electionId, setElectionId] = useState("");
  const [electoralZoneId, setElectoralZoneId] = useState("");
  const [pollingPlaceId, setPollingPlaceId] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [problemDimension, setProblemDimension] = useState("");
  const [openBlocking, setOpenBlocking] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const zones =
    references.data?.zones.filter(
      (zone) => !electionId || zone.electionId === electionId,
    ) ?? [];
  const places =
    references.data?.places.filter((place) =>
      electoralZoneId
        ? place.electoralZoneId === electoralZoneId
        : !electionId ||
          zones.some((zone) => zone.id === place.electoralZoneId),
    ) ?? [];
  const items = useAsync(
    () =>
      service.list({
        status: (status || undefined) as InspectionStatus | undefined,
        fitness: (fitness || undefined) as InspectionFitness | undefined,
        electionId: electionId || undefined,
        electoralZoneId: electoralZoneId || undefined,
        pollingPlaceId: pollingPlaceId || undefined,
        assigneeId: assigneeId || undefined,
        problemDimension: (problemDimension || undefined) as
          InspectionDimension | undefined,
        openBlocking: openBlocking || undefined,
        from: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
        to: to ? new Date(`${to}T23:59:59.999`).toISOString() : undefined,
      }),
    [
      status,
      fitness,
      electionId,
      electoralZoneId,
      pollingPlaceId,
      assigneeId,
      problemDimension,
      openBlocking,
      from,
      to,
    ],
  );
  return (
    <section className={styles.page}>
      <InspectionsNav />
      <header className={styles.header}>
        <div>
          <span>ACOMPANHAMENTO</span>
          <h1>Vistorias</h1>
          <p>Acompanhe execução, aptidão e pendências por local.</p>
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
                setPollingPlaceId("");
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
              onChange={(event) => {
                setElectoralZoneId(event.target.value);
                setPollingPlaceId("");
              }}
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
            Local
            <Select
              value={pollingPlaceId}
              onChange={(event) => setPollingPlaceId(event.target.value)}
            >
              <option value="">Todos</option>
              {places.map((place) => (
                <option key={place.id} value={place.id}>
                  {place.name}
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
          <label>
            Status
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Todos</option>
              {Object.entries(STATUS).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </label>
          <label>
            Aptidão
            <Select
              value={fitness}
              onChange={(e) => setFitness(e.target.value)}
            >
              <option value="">Todas</option>
              {Object.entries(FITNESS).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </label>
          <label>
            Dimensão com problema
            <Select
              value={problemDimension}
              onChange={(event) => setProblemDimension(event.target.value)}
            >
              <option value="">Todas</option>
              {Object.entries(DIMENSION).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </label>
          <label>
            Somente com impedimentos abertos
            <input
              type="checkbox"
              checked={openBlocking}
              onChange={(event) => setOpenBlocking(event.target.checked)}
            />
          </label>
          <label>
            Data planejada inicial
            <Input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(event) => setFrom(event.target.value)}
            />
          </label>
          <label>
            Data planejada final
            <Input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(event) => setTo(event.target.value)}
            />
          </label>
        </div>
      </Card>
      {items.loading && <Loading />}
      {items.error && (
        <ErrorState error={items.error} onRetry={items.reload} />
      )}{" "}
      {items.data &&
        (items.data.length ? (
          <Card>
            <div className={styles.table}>
              <table>
                <thead>
                  <tr>
                    <th>Local</th>
                    <th>Pleito / zona</th>
                    <th>Estado</th>
                    <th>Aptidão</th>
                    <th>Progresso</th>
                    <th>Responsáveis</th>
                    <th>Data planejada</th>
                    <th>Impedimentos</th>
                  </tr>
                </thead>
                <tbody>
                  {items.data.map((i) => (
                    <tr key={i.id}>
                      <td>
                        <Link to={`/polling-place-inspections/${i.id}`}>
                          {i.pollingPlace.name}
                        </Link>
                        <small>Rodada {i.round}</small>
                      </td>
                      <td>
                        {i.election.name}
                        <small>Zona {i.electoralZone.number}</small>
                      </td>
                      <td>
                        <Badge>{STATUS[i.status]}</Badge>
                      </td>
                      <td>{FITNESS[i.fitness]}</td>
                      <td>{i.progress}%</td>
                      <td>
                        {i.assignees
                          .filter((assignee) => assignee.active)
                          .map((assignee) => assignee.userNameSnapshot)
                          .join(", ") || "Não atribuídos"}
                      </td>
                      <td>
                        {i.plannedAt
                          ? new Date(i.plannedAt).toLocaleString("pt-BR")
                          : "Não agendada"}
                      </td>
                      <td>{i.openBlockingFindings}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          <Card>
            <p className={styles.empty}>Nenhuma vistoria encontrada.</p>
          </Card>
        ))}
    </section>
  );
}

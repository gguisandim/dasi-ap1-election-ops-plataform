import { EmptyState, Field, Input } from "@eops/ui";
import { useState } from "react";
import { Choice, Form, Page, Panel, Resource, Table, date, enumOptions, optional, options, useAccess, useResource, value } from "./common";
import { api, modules, origins, roles, statuses } from "./service";
import type { Origin, References, Worker } from "./service";

function History({ worker }: { worker: Worker }) {
  return (
    <details>
      <summary>Histórico de {worker.name}</summary>
      {worker.preferredPollingPlace && <p>Local de preferência: {worker.preferredPollingPlace.name}</p>}
      {worker.summons?.length ? <ul>{worker.summons.map((entry) => {
        const attended = entry.assignments.flatMap((assignment) => assignment.attendances);
        const absences = entry.assignments.flatMap((assignment) => assignment.absences);
        return (
          <li key={entry.id}>
            <strong>{entry.election.name}</strong> · {roles[entry.role]} · {statuses[entry.status]}
            {entry.reserve && " · Reserva"}
            <div>{attended.length} presença(s) · {absences.length} falta(s)</div>
            {entry.trainings.length > 0 && <ul>{entry.trainings.map((training) => (
              <li key={training.module}>{modules[training.module]} · {training.hours} h · {date(training.completedAt)}</li>
            ))}</ul>}
          </li>
        );
      })}</ul> : <p>Nenhuma convocação anterior.</p>}
    </details>
  );
}

function WorkerForm({ references, reload }: { references: References; reload: () => void }) {
  const [zone, setZone] = useState("");
  return (
    <Form action="Cadastrar mesário" execute={async (data) => {
      await api.worker({
        name: value(data, "name"),
        voterTitle: value(data, "voterTitle"),
        electoralZoneId: zone,
        origin: value(data, "origin") as Origin,
        email: optional(data, "email"),
        phone: optional(data, "phone"),
        preferredPollingPlaceId: optional(data, "preferredPollingPlaceId"),
        userId: optional(data, "userId"),
      });
      reload();
    }}>
      <Field label="Nome completo"><Input name="name" required minLength={2} maxLength={180} /></Field>
      <Field label="Título eleitoral"><Input name="voterTitle" inputMode="numeric" required maxLength={12} pattern="[0-9]{12}" /></Field>
      <Choice label="Origem" name="origin" options={enumOptions(origins)} required />
      <Choice label="Zona eleitoral" name="electoralZoneId" options={options(references.zones, (item) => {
        const election = references.elections.find(({ id }) => id === item.electionId);
        return [`Zona ${item.number}`, item.name, election?.name].filter(Boolean).join(" · ");
      })} required value={zone} onChange={(event) => setZone(event.target.value)} />
      <Choice key={zone} label="Local de preferência" name="preferredPollingPlaceId" disabled={!zone} placeholder="Sem preferência" options={options(references.places.filter((item) => item.electoralZoneId === zone), (item) => item.name)} />
      <Field label="E-mail"><Input type="email" name="email" maxLength={254} /></Field>
      <Field label="Telefone"><Input type="tel" name="phone" maxLength={32} /></Field>
      {references.users?.length ? <Choice label="Conta da plataforma" name="userId" placeholder="Sem conta associada" options={options(references.users, (user) => user.name)} /> : null}
    </Form>
  );
}

export function WorkersPage() {
  const access = useAccess();
  const references = useResource(api.references);
  const workers = useResource(api.workers);
  const [query, setQuery] = useState("");

  return (
    <Page title="Cadastro de mesários">
      <Resource value={access}>{() => access.manage && (
        <Resource value={references}>{(data) => (
          <Panel title="Novo cadastro"><WorkerForm references={data} reload={workers.reload} /></Panel>
        )}</Resource>
      )}</Resource>
      <Panel title="Mesários cadastrados">
        <Field label="Buscar pelo nome"><Input value={query} onChange={(event) => setQuery(event.target.value)} type="search" /></Field>
        <Resource value={workers}>{({ items }) => {
          const filtered = items.filter(({ name }) => name.toLocaleLowerCase("pt-BR").includes(query.trim().toLocaleLowerCase("pt-BR")));
          if (!filtered.length) return <EmptyState title="Nenhum mesário encontrado" description="Cadastre novos voluntários ou convocados utilizando o formulário acima." />;
          return <Table
            columns={access.manage ? ["Nome", "Zona", "Origem", "Título", "Contato", "Histórico"] : ["Nome", "Zona", "Origem", "Histórico"]}
            rows={filtered.map((worker) => {
              const zone = worker.electoralZone ?? references.data?.zones.find(({ id }) => id === worker.electoralZoneId);
              return {
                id: worker.id,
                cells: [
                  worker.name,
                  zone ? `Zona ${zone.number}` : "—",
                  origins[worker.origin],
                  ...(access.manage ? [worker.voterTitle ?? "—", [worker.email, worker.phone].filter(Boolean).join(" · ") || "—"] : []),
                  <History worker={worker} />,
                ],
              };
            })}
          />;
        }}</Resource>
      </Panel>
    </Page>
  );
}

import { EmptyState, Field, Input } from "@eops/ui";
import { useState } from "react";
import { Choice, Form, Page, Panel, Resource, Table, date, enumOptions, options, useAccess, useResource, value } from "./common";
import { DocumentPreview } from "./documents";
import { api, roles, statuses } from "./service";
import type { Printable, References, Role, Summons, Worker } from "./service";
import styles from "./poll-workers.module.css";

function SummonsForm({ references, workers, reload }: { references: References; workers: Worker[]; reload: () => void }) {
  const [election, setElection] = useState("");
  const [zone, setZone] = useState("");
  const [reserve, setReserve] = useState(false);
  const places = references.places.filter((place) => place.electoralZoneId === zone);
  const sections = references.sections.filter((section) => places.some((place) => place.id === section.pollingPlaceId));
  return (
    <Form action="Criar convocação" execute={async (data) => {
      await api.summon({
        pollWorkerId: value(data, "pollWorkerId"),
        electionId: election,
        electoralZoneId: zone,
        role: value(data, "role") as Role,
        reserve,
        pollingSectionId: reserve ? undefined : value(data, "pollingSectionId"),
      });
      reload();
    }}>
      <Choice label="Pleito" name="electionId" value={election} onChange={(event) => {
        setElection(event.target.value);
        setZone("");
      }} options={options(references.elections, (row) => row.name)} required />
      <Choice label="Zona eleitoral" name="electoralZoneId" value={zone} onChange={(event) => setZone(event.target.value)} disabled={!election} options={options(references.zones.filter((row) => row.electionId === election), (row) => `Zona ${row.number}`)} required />
      <Choice key={`worker-${zone}`} label="Mesário" name="pollWorkerId" disabled={!zone} options={options(workers.filter((row) => row.electoralZoneId === zone), (row) => row.name)} required />
      <Choice label="Papel na mesa" name="role" options={enumOptions(roles)} required />
      <label><input type="checkbox" checked={reserve} onChange={(event) => setReserve(event.target.checked)} /> Mesário de reserva</label>
      {!reserve && <Choice key={`section-${zone}`} label="Seção eleitoral" name="pollingSectionId" disabled={!zone} options={options(sections, (row) => `Seção ${row.number} · ${places.find((place) => place.id === row.pollingPlaceId)?.name ?? ""}`)} required />}
    </Form>
  );
}

function NoticeForm({ references, show }: { references: References; show: (document: Printable) => void }) {
  const [election, setElection] = useState("");
  return (
    <Form action="Abrir edital" execute={async (data) => {
      show(await api.notice(election, value(data, "electoralZoneId")));
    }}>
      <Choice label="Pleito do edital" name="electionId" value={election} onChange={(event) => setElection(event.target.value)} options={options(references.elections, (row) => row.name)} required />
      <Choice key={election} label="Zona do edital" name="electoralZoneId" disabled={!election} options={options(references.zones.filter((row) => row.electionId === election), (row) => `Zona ${row.number}`)} required />
    </Form>
  );
}

function SummonsActions({ item, manage, decide, reload, show }: {
  item: Summons;
  manage: boolean;
  decide: boolean;
  reload: () => void;
  show: (document: Printable) => void;
}) {
  const active = item.status === "SUMMONED" || item.status === "CONFIRMED";
  return (
    <details>
      <summary>Ações de {item.pollWorker.name}</summary>
      <div className={styles.mutations}>
        {manage && <Form action="Abrir carta" execute={async () => show(await api.letter(item.id))} />}
        {manage && active && !item.sentAt && (
          <Form action={item.pollWorker.userId ? "Enviar ao inbox" : "Registrar entrega externa"} execute={async (data) => {
            await api.send(item.id, data.has("externalDelivered"));
            reload();
          }}>
            {!item.pollWorker.userId && <label><input name="externalDelivered" type="checkbox" required /> Carta já entregue fora da plataforma</label>}
          </Form>
        )}
        {manage && item.status === "SUMMONED" && <Form action="Confirmar convocação" execute={async () => {
          await api.confirm(item.id);
          reload();
        }} />}
        {decide && active && (
          <Form action="Decidir dispensa" execute={async (data) => {
            await api.dispense(item.id, {
              reason: value(data, "reason"),
              documentRef: value(data, "documentRef"),
              decision: value(data, "decision"),
            });
            reload();
          }}>
            <Field label="Motivo legal"><textarea className={styles.textarea} name="reason" required minLength={3} maxLength={2_000} /></Field>
            <Field label="Referência documental"><Input name="documentRef" required minLength={3} maxLength={400} /></Field>
            <Field label="Parecer"><textarea className={styles.textarea} name="decision" required minLength={3} maxLength={2_000} /></Field>
          </Form>
        )}
        {decide && item.status === "DISPENSED" && item.dispenseDecision && (
          <dl className={styles.decision}>
            <dt>Data da decisão</dt><dd>{date(item.dispensedAt)}</dd>
            <dt>Motivo legal</dt><dd>{item.dispenseReason}</dd>
            <dt>Referência documental</dt><dd>{item.dispenseDocumentRef}</dd>
            <dt>Parecer registrado</dt><dd>{item.dispenseDecision}</dd>
          </dl>
        )}
      </div>
    </details>
  );
}

export function SummonsPage() {
  const access = useAccess();
  const references = useResource(api.references);
  const workers = useResource(access.manage ? api.workers : null);
  const summons = useResource(api.summons);
  const [document, setDocument] = useState<Printable>();
  return (
    <Page title="Convocações de mesários">
      <Resource value={access}>{() => access.manage && (
        <Resource value={references}>{(data) => (
          <>
            <Resource value={workers}>{({ items }) => (
              <Panel title="Nova convocação"><SummonsForm references={data} workers={items} reload={summons.reload} /></Panel>
            )}</Resource>
            <Panel title="Edital de convocação"><NoticeForm references={data} show={setDocument} /></Panel>
          </>
        )}</Resource>
      )}</Resource>
      {document && <DocumentPreview document={document} close={() => setDocument(undefined)} />}
      <Panel title="Convocações registradas">
        <Resource value={summons}>{({ items }) => items.length ? <Table
          columns={["Mesário", "Pleito e zona", "Papel", "Situação", "Envio", ...(access.manage || access.decide ? ["Ações"] : [])]}
          rows={items.map((item) => ({
            id: item.id,
            cells: [
              item.pollWorker.name,
              `${item.election.name} · Zona ${item.electoralZone.number}`,
              item.reserve ? `${roles[item.role]} (reserva)` : roles[item.role],
              statuses[item.status],
              item.sentAt ? date(item.sentAt) : "Pendente",
              ...(access.manage || access.decide ? [<SummonsActions item={item} manage={access.manage} decide={access.decide} reload={summons.reload} show={setDocument} />] : []),
            ],
          }))}
        /> : <EmptyState title="Nenhuma convocação registrada" description="Utilize o formulário para convocar mesários para este pleito." />}</Resource>
      </Panel>
    </Page>
  );
}

import { Button, EmptyState, Field, Input } from "@eops/ui";
import { useMemo, useState } from "react";
import { Choice, Form, Page, Panel, Resource, Table, date, options, useAccess, useResource, value } from "./common";
import { api, roles } from "./service";
import type { Composition, References } from "./service";
import styles from "./poll-workers.module.css";

function SectionSelect({ references, section, round, selectSection, selectRound }: {
  references: References;
  section: string;
  round: string;
  selectSection: (id: string) => void;
  selectRound: (id: string) => void;
}) {
  const [election, setElection] = useState("");
  const [place, setPlace] = useState("");
  const zones = references.zones.filter((item) => item.electionId === election);
  const places = references.places.filter((item) => zones.some((zone) => zone.id === item.electoralZoneId));
  return (
    <div className={styles.filters}>
      <Choice label="Pleito" value={election} options={options(references.elections, (item) => item.name)} onChange={(event) => {
        setElection(event.target.value);
        setPlace("");
        selectRound("");
        selectSection("");
      }} />
      <Choice label="Turno" value={round} disabled={!election} options={options(references.rounds.filter((item) => item.electionId === election), (item) => `${item.number}º turno · ${date(item.electionDate)}`)} onChange={(event) => selectRound(event.target.value)} />
      <Choice label="Local de votação" value={place} disabled={!election} options={options(places, (item) => item.name)} onChange={(event) => {
        setPlace(event.target.value);
        selectSection("");
      }} />
      <Choice label="Seção eleitoral" value={section} disabled={!place} options={options(references.sections.filter((item) => item.pollingPlaceId === place), (item) => `Seção ${item.number}`)} onChange={(event) => selectSection(event.target.value)} />
    </div>
  );
}

function SlotActions({ slot, section, round, reload }: {
  slot: Composition["slots"][number];
  section: string;
  round: string;
  reload: () => void;
}) {
  const assignment = slot.assignment;
  if (!assignment || assignment.status === "DISPENSED" || slot.attendance || slot.absence) return null;
  return (
    <details>
      <summary>Presença de {assignment.pollWorker.name}</summary>
      <div className={styles.mutations}>
        <Form action="Registrar presença" execute={async (data) => {
          await api.checkin(section, round, assignment.id, value(data, "signature"));
          reload();
        }}>
          <Field label="Assinatura textual"><Input name="signature" minLength={2} maxLength={180} required /></Field>
        </Form>
        <Form action="Registrar falta" execute={async () => {
          await api.absence(section, round, assignment.id);
          reload();
        }}>
          <label><input type="checkbox" required /> Confirmo a ausência deste mesário</label>
        </Form>
      </div>
    </details>
  );
}

export function CompositionPage() {
  const access = useAccess();
  const references = useResource(api.references);
  const [section, selectSection] = useState("");
  const [round, selectRound] = useState("");
  const load = useMemo(() => section && round ? () => api.composition(section, round) : null, [section, round]);
  const result = useResource(load);
  return (
    <Page title="Composição da mesa e presença">
      <Resource value={access}>{() => null}</Resource>
      <Panel title="Seção e turno">
        <Resource value={references}>{(data) => (
          <SectionSelect references={data} section={section} round={round} selectSection={selectSection} selectRound={selectRound} />
        )}</Resource>
      </Panel>
      {load ? <Resource value={result}>{(composition) => {
        const actions = access.attendance && composition.windowOpen;
        const assigned = composition.slots.some((slot) => slot.assignment);
        const selectable = composition.reserves.filter((reserve) => composition.slots.some((slot) =>
          slot.role === reserve.role && (!slot.assignment || slot.assignment.status === "DISPENSED" || !!slot.absence),
        ));
        return (
          <>
            <Panel title="Composição e quórum">
              <div className={styles.metrics}>
                <dl className={styles.metric}><dt>Presenças</dt><dd>{composition.quorum}</dd></dl>
                <dl className={styles.metric}><dt>Abertura da seção</dt><dd>{composition.canOpen ? "Quórum atingido" : "Quórum insuficiente"}</dd></dl>
              </div>
              <div><Button type="button" secondary onClick={result.reload}>Atualizar mesa</Button></div>
              {!composition.windowOpen && <p role="status">Janela de presença fechada. A abertura ocorre às 07:00 no horário de Brasília, na data do turno.</p>}
              {!assigned && <EmptyState title="Nenhuma vaga desta mesa está preenchida" description="Designe mesários para as vagas desta seção eleitoral." />}
              <Table columns={["Papel", "Mesário", "Presença", ...(actions ? ["Ações"] : [])]} rows={composition.slots.map((slot) => ({
                id: slot.role,
                cells: [
                  roles[slot.role],
                  slot.assignment?.pollWorker.name ?? "Vaga livre",
                  slot.attendance ? "Presente" : slot.absence ? "Falta registrada" : slot.assignment?.status === "DISPENSED" ? "Dispensado" : slot.assignment ? "Pendente" : "—",
                  ...(actions ? [<SlotActions slot={slot} section={section} round={round} reload={result.reload} />] : []),
                ],
              }))} />
            </Panel>
            <Panel title="Mesários de reserva">
              {composition.reserves.length ? <Table columns={["Nome", "Papel"]} rows={composition.reserves.map((reserve) => ({
                id: reserve.id,
                cells: [reserve.pollWorker.name, roles[reserve.role]],
              }))} /> : <EmptyState title="Nenhum mesário de reserva disponível" description="Convocações marcadas como reserva aparecerão aqui." />}
              {actions && selectable.length > 0 && (
                <Form action="Ativar reserva" execute={async (data) => {
                  await api.activate(section, round, value(data, "summonsId"));
                  result.reload();
                }}>
                  <Choice label="Reserva para vaga disponível" name="summonsId" options={options(selectable, (item) => `${item.pollWorker.name} · ${roles[item.role]}`)} required />
                </Form>
              )}
            </Panel>
          </>
        );
      }}</Resource> : <EmptyState title="Selecione turno e seção para consultar a mesa" description="Escolha os filtros acima para carregar a composição." />}
    </Page>
  );
}

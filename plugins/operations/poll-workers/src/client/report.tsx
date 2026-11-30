import { EmptyState } from "@eops/ui";
import { useMemo, useState } from "react";
import { Choice, Form, Page, Panel, Resource, Table, date, enumOptions, options, useAccess, useResource, value } from "./common";
import { DocumentPreview } from "./documents";
import { api, kinds } from "./service";
import type { Kind, Printable, Summons } from "./service";
import styles from "./poll-workers.module.css";

function IssueForm({ summons, round, show, reload }: {
  summons: Summons[];
  round: string;
  show: (document: Printable) => void;
  reload: () => void;
}) {
  return (
    <Form action="Emitir documento" execute={async (data) => {
      const kind = value(data, "kind") as Kind;
      show(await api.issue(value(data, "summonsId"), kind, kind === "WORKED_DAY" ? round : undefined));
      reload();
    }}>
      <Choice label="Convocação" name="summonsId" options={options(summons, (item) => item.pollWorker.name)} required />
      <Choice label="Tipo de documento" name="kind" options={enumOptions(kinds)} required />
    </Form>
  );
}

const percent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });

export function ReportPage() {
  const access = useAccess();
  const references = useResource(api.references);
  const summons = useResource(access.manage ? api.summons : null);
  const [election, setElection] = useState("");
  const [round, setRound] = useState("");
  const [document, setDocument] = useState<Printable>();
  const load = useMemo(() => election && round ? () => api.report(election, round) : null, [election, round]);
  const report = useResource(load);

  return (
    <Page title="Relatório de comparecimento e certificados">
      <Resource value={access}>{() => null}</Resource>
      <Panel title="Pleito e turno">
        <Resource value={references}>{(data) => (
          <div className={styles.filters}>
            <Choice label="Pleito" value={election} options={options(data.elections, (item) => item.name)} onChange={(event) => {
              setElection(event.target.value);
              setRound("");
              setDocument(undefined);
            }} />
            <Choice label="Turno" value={round} disabled={!election} options={options(data.rounds.filter((item) => item.electionId === election), (item) => `${item.number}º turno · ${date(item.electionDate)}`)} onChange={(event) => {
              setRound(event.target.value);
              setDocument(undefined);
            }} />
          </div>
        )}</Resource>
      </Panel>
      {document && <DocumentPreview document={document} close={() => setDocument(undefined)} />}
      {load ? <Resource value={report}>{(data) => (
        <>
          <Panel title="Comparecimento">
            <div className={styles.metrics}>
              <dl className={styles.metric}><dt>Convocados esperados</dt><dd>{data.expectedCount}</dd></dl>
              <dl className={styles.metric}><dt>Presenças registradas</dt><dd>{data.attendanceCount}</dd></dl>
              <dl className={styles.metric}><dt>Taxa de presença</dt><dd>{data.attendanceRate === null ? "—" : percent.format(data.attendanceRate / 100)}</dd></dl>
              <dl className={styles.metric}><dt>Faltas registradas</dt><dd>{data.absences.length}</dd></dl>
            </div>
          </Panel>
          <Panel title="Faltas registradas">
            {data.absences.length ? <Table columns={["Mesário", "Seção", "Registro"]} rows={data.absences.map((item) => ({
              id: item.id,
              cells: [item.pollWorker.name, item.pollingSection.number, date(item.markedAt)],
            }))} /> : <EmptyState title="Nenhuma falta registrada no turno" description="As faltas registradas durante o turno serão listadas aqui." />}
          </Panel>
          {access.manage && <Resource value={summons}>{({ items }) => {
            const eligible = items.filter((item) => item.electionId === election);
            return (
              <Panel title="Emissão de documentos">
                {eligible.length ? <IssueForm key={round} summons={eligible} round={round} show={setDocument} reload={report.reload} /> : <EmptyState title="Nenhuma convocação neste pleito" description="Não há mesários elegíveis para emissão de certidão neste pleito." />}
              </Panel>
            );
          }}</Resource>}
          <Panel title="Documentos emitidos">
            {data.certificates.length ? <Table
              columns={["Documento", "Mesário", "Emissão", ...(access.manage ? ["Ações"] : [])]}
              rows={data.certificates.map((item) => ({
                id: item.id,
                cells: [
                  kinds[item.kind],
                  item.pollWorker.name,
                  date(item.issuedAt),
                  ...(access.manage ? [<Form action="Abrir documento" execute={async () => setDocument(await api.certificate(item.id))} />] : []),
                ],
              }))}
            /> : <EmptyState title="Nenhum documento emitido" description="Certidões e declarações emitidas aparecerão neste histórico." />}
          </Panel>
        </>
      )}</Resource> : <EmptyState title="Selecione pleito e turno para consultar o relatório" description="Escolha os filtros acima para visualizar os indicadores." />}
    </Page>
  );
}

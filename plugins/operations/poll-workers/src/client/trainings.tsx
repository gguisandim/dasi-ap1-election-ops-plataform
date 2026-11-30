import { EmptyState, Field, Input } from "@eops/ui";
import { Choice, Form, Page, Panel, Resource, Table, date, enumOptions, options, useAccess, useResource, value } from "./common";
import { api, modules } from "./service";
import type { Module } from "./service";

export function TrainingsPage() {
  const access = useAccess();
  const summons = useResource(access.manage ? api.summons : null);
  const trainings = useResource(api.trainings);
  return (
    <Page title="Treinamentos eleitorais">
      <Resource value={access}>{() => access.manage && (
        <Resource value={summons}>{({ items }) => (
          <Panel title="Registrar conclusão">
            {items.length ? (
              <Form action="Registrar treinamento" execute={async (data) => {
                await api.training({
                  summonsId: value(data, "summonsId"),
                  module: value(data, "module") as Module,
                  score: Number(value(data, "score")),
                  hours: Number(value(data, "hours")),
                  completedAt: `${value(data, "completedAt")}T00:00:00-03:00`,
                });
                trainings.reload();
              }}>
                <Choice label="Convocação" name="summonsId" options={options(items, (item) => `${item.pollWorker.name} · ${item.election.name}`)} required />
                <Choice label="Módulo" name="module" options={enumOptions(modules)} required />
                <Field label="Nota"><Input name="score" type="number" min={0} max={100} step={1} required /></Field>
                <Field label="Carga horária"><Input name="hours" type="number" min={0.01} max={1_000} step={0.01} required /></Field>
                <Field label="Data de conclusão"><Input name="completedAt" type="date" required /></Field>
              </Form>
            ) : <EmptyState title="Cadastre uma convocação para registrar o treinamento" description="Apenas mesários convocados podem ter treinamentos lançados." />}
          </Panel>
        )}</Resource>
      )}</Resource>
      <Panel title="Treinamentos concluídos">
        <Resource value={trainings}>{({ items }) => items.length ? <Table
          columns={["Mesário", "Pleito", "Módulo", "Nota", "Carga horária", "Conclusão"]}
          rows={items.map((item) => ({
            id: item.id,
            cells: [
              item.summons?.pollWorker.name ?? "—",
              item.summons?.election?.name ?? "—",
              modules[item.module],
              item.score,
              `${item.hours} h`,
              date(item.completedAt),
            ],
          }))}
        /> : <EmptyState title="Nenhum treinamento concluído" description="Os registros de capacitação concluídos aparecerão aqui." />}</Resource>
      </Panel>
    </Page>
  );
}

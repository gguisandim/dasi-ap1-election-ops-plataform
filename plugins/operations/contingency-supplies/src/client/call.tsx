import {
  CONTINGENCY_DECISIONS,
  CONTINGENCY_DECISION_LABELS,
  CONTINGENCY_FAILURE_TYPES,
  CONTINGENCY_FAILURE_TYPE_LABELS,
  CONTINGENCY_SEVERITIES,
  CONTINGENCY_SEVERITY_LABELS,
  CONTINGENCY_STATUS_LABELS,
  CRITICAL_SUPPLY_MOVEMENT_LABELS,
  validateSealNumbers,
  validateSwapAssets,
} from "@eops/shared/contingency";
import {
  Breadcrumb,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  useAsync,
} from "@eops/ui";
import { useRef, useState } from "react";
import { useParams } from "react-router-dom";
import type {
  ContingencyAction,
  ContingencyCallDetail,
  ContingencyDecision,
  ContingencyFailureType,
  ContingencySeverity,
  DispatchSupplyInput,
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

const actionLabels: Record<ContingencyAction, string> = {
  edit: "Editar chamado",
  triage: "Registrar triagem",
  dispatch: "Registrar despacho",
  swap: "Registrar troca de urna",
  restore: "Confirmar restabelecimento",
  close: "Encerrar com ata",
  cancel: "Cancelar chamado",
};

type CallFormProps = {
  call: ContingencyCallDetail;
  onSaved: (data: ContingencyCallDetail) => void;
};

function DispatchForm({ call, onSaved }: CallFormProps) {
  const query = {
    electionId: call.electionId,
    electoralZoneId: call.electoralZoneId,
  };
  const reserves = useAsync(
    () => service.reserves(query),
    [call.electionId, call.electoralZoneId],
  );
  const inventory = useAsync(() => service.supplies({ active: true }), []);
  const [rows, setRows] = useState<number[]>([]);
  const next = useRef(0);

  return (
    <ActionForm
      action={actionLabels.dispatch}
      save={async (form) => {
        const assetId = read(form, "assetId");
        const supplies = rows.map((row): DispatchSupplyInput => {
          const stock = inventory.data
            ?.flatMap((item) => item.stocks)
            .find(({ id }) => id === read(form, `stock-${row}`));
          if (!stock)
            throw new Error("Selecione o estoque de cada suprimento.");
          return {
            supplyId: stock.supplyId,
            quantity: Number(read(form, `quantity-${row}`)),
            scopeKey: stock.scopeKey,
          };
        });
        if (!assetId && !supplies.length)
          throw new Error(
            "Selecione uma urna reserva ou adicione suprimentos.",
          );
        onSaved(
          await service.action(call.id, "dispatch", {
            assetId: assetId || undefined,
            supplies,
            notes: read(form, "notes") || undefined,
          }),
        );
      }}
    >
      <Resource source={reserves}>
        {(items) => (
          <Choice
            label="Urna reserva"
            name="assetId"
            placeholder="Sem urna"
            options={items
              .filter((item) => !item.allocatedCallId)
              .map((item) => ({ id: item.id, label: assetLabel(item) }))}
          />
        )}
      </Resource>
      <Resource source={inventory}>
        {(items) => {
          const stocks = items.flatMap((item) =>
            item.stocks
              .filter(
                (stock) =>
                  stock.quantity > 0 &&
                  (stock.scopeKey === "GLOBAL" ||
                    stock.scopeKey === `ZONE:${call.electoralZoneId}` ||
                    stock.scopeKey === `PLACE:${call.pollingPlaceId}`),
              )
              .map((stock) => ({
                id: stock.id,
                label: `${item.name} · ${stockLabel(stock)} · ${stock.quantity} ${item.unit}`,
              })),
          );
          return (
            <>
              {rows.map((row, index) => (
                <fieldset className={styles.group} key={row}>
                  <legend>Suprimento {index + 1}</legend>
                  <div className={styles.filters}>
                    <Choice
                      label="Suprimento e estoque"
                      name={`stock-${row}`}
                      required
                      options={stocks}
                    />
                    <Field label="Quantidade">
                      <Input
                        name={`quantity-${row}`}
                        type="number"
                        required
                        min={1}
                        max={1000000}
                      />
                    </Field>
                  </div>
                  <Button
                    secondary
                    type="button"
                    onClick={() => setRows(rows.filter((id) => id !== row))}
                  >
                    Remover suprimento {index + 1}
                  </Button>
                </fieldset>
              ))}
              <div>
                <Button
                  secondary
                  type="button"
                  disabled={!stocks.length || rows.length >= 30}
                  onClick={() => {
                    const id = next.current++;
                    setRows([...rows, id]);
                  }}
                >
                  Adicionar suprimento
                </Button>
                {!stocks.length && (
                  <p>Nenhum suprimento com saldo disponível para esta seção.</p>
                )}
              </div>
            </>
          );
        }}
      </Resource>
      <Field label="Observação do despacho">
        <textarea name="notes" maxLength={2000} rows={3} />
      </Field>
    </ActionForm>
  );
}

function SwapForm({ call, onSaved }: CallFormProps) {
  const refs = useAsync(
    () =>
      service.references({
        electionId: call.electionId,
        electoralZoneId: call.electoralZoneId,
      }),
    [call.electionId, call.electoralZoneId],
  );
  const replacement = call.allocations.filter(
    (allocation) => !allocation.releasedAt,
  );
  const [toAssetId, setToAssetId] = useState(replacement[0]?.assetId ?? "");
  if (!replacement.length) {
    return (
      <EmptyState
        title="Sem urna alocada"
        description="A troca exige uma urna reserva alocada no despacho."
      />
    );
  }
  return (
    <Resource source={refs}>
      {(data) => (
        <ActionForm
          action={actionLabels.swap}
          save={async (form) => {
            const input = {
              fromAssetId: read(form, "fromAssetId"),
              toAssetId: read(form, "toAssetId"),
              brokenSealNumber: read(form, "brokenSealNumber"),
              newSealNumber: read(form, "newSealNumber"),
              mrTransferred: form.has("mrTransferred"),
              mrTransferNotes: read(form, "mrTransferNotes") || undefined,
            };
            const error =
              validateSwapAssets(input) ?? validateSealNumbers(input);
            if (error) throw new Error(error);
            onSaved(await service.action(call.id, "swap", input));
          }}
        >
          <div className={styles.filters}>
            <Choice
              key={toAssetId}
              label="Urna titular"
              name="fromAssetId"
              required
              options={data.urns
                .filter((item) => item.id !== toAssetId)
                .map((item) => ({ id: item.id, label: assetLabel(item) }))}
            />
            <Choice
              label="Urna substituta"
              name="toAssetId"
              required
              value={toAssetId}
              onChange={(event) => setToAssetId(event.target.value)}
              options={replacement.map(({ assetId, asset }) => ({
                id: assetId,
                label: asset ? assetLabel(asset) : assetId,
              }))}
            />
            <Field label="Lacre rompido">
              <Input name="brokenSealNumber" required maxLength={80} />
            </Field>
            <Field label="Novo lacre">
              <Input name="newSealNumber" required maxLength={80} />
            </Field>
          </div>
          <label className={styles.check}>
            <input name="mrTransferred" type="checkbox" /> Memória de resultado
            transferida
          </label>
          <Field label="Observação da transferência">
            <textarea name="mrTransferNotes" maxLength={2000} rows={3} />
          </Field>
        </ActionForm>
      )}
    </Resource>
  );
}

function CloseForm({ call, onSaved }: CallFormProps) {
  const [signers, setSigners] = useState([0]);
  const next = useRef(1);
  return (
    <ActionForm
      action={actionLabels.close}
      save={async (form) => {
        onSaved(
          await service.action(call.id, "close", {
            summary: read(form, "summary"),
            decisions: read(form, "decisions"),
            signers: signers.map((id) => ({
              name: read(form, `name-${id}`),
              role: read(form, `role-${id}`),
            })),
          }),
        );
      }}
    >
      <Field label="Resumo da ata">
        <textarea
          name="summary"
          required
          minLength={10}
          maxLength={4000}
          rows={4}
        />
      </Field>
      <Field label="Decisões registradas">
        <textarea
          name="decisions"
          required
          minLength={5}
          maxLength={4000}
          rows={4}
        />
      </Field>
      {signers.map((id, index) => (
        <fieldset className={styles.group} key={id}>
          <legend>Signatário {index + 1}</legend>
          <div className={styles.filters}>
            <Field label="Nome">
              <Input
                name={`name-${id}`}
                required
                minLength={2}
                maxLength={160}
              />
            </Field>
            <Field label="Função">
              <Input
                name={`role-${id}`}
                required
                minLength={2}
                maxLength={120}
              />
            </Field>
          </div>
          {signers.length > 1 && (
            <Button
              secondary
              type="button"
              onClick={() => setSigners(signers.filter((item) => item !== id))}
            >
              Remover signatário {index + 1}
            </Button>
          )}
        </fieldset>
      ))}
      <div>
        <Button
          secondary
          type="button"
          disabled={signers.length >= 20}
          onClick={() => {
            const id = next.current++;
            setSigners([...signers, id]);
          }}
        >
          Adicionar signatário
        </Button>
      </div>
      <label className={styles.check}>
        <input type="checkbox" required /> Confirmo o registro da ata e dos
        aceites informados.
      </label>
    </ActionForm>
  );
}

function EditForm({ call, onSaved }: CallFormProps) {
  const refs = useAsync(
    () =>
      service.references({
        electionId: call.electionId,
        electoralZoneId: call.electoralZoneId,
        pollingPlaceId: call.pollingPlaceId,
      }),
    [call.electionId, call.electoralZoneId, call.pollingPlaceId],
  );
  return (
    <ActionForm
      action="Salvar alterações"
      save={async (form) => {
        onSaved(
          await service.edit(call.id, {
            description: read(form, "description"),
            failureType: read(form, "failureType") as ContingencyFailureType,
            severity: read(form, "severity") as ContingencySeverity,
            incidentId: form.has("incidentId")
              ? read(form, "incidentId") || null
              : undefined,
          }),
        );
      }}
    >
      <Field label="Descrição">
        <textarea
          name="description"
          required
          minLength={5}
          maxLength={4000}
          rows={4}
          defaultValue={call.description}
        />
      </Field>
      <div className={styles.filters}>
        <Choice
          label="Tipo de falha"
          name="failureType"
          required
          defaultValue={call.failureType}
          options={enumOptions(
            CONTINGENCY_FAILURE_TYPES,
            CONTINGENCY_FAILURE_TYPE_LABELS,
          )}
        />
        <Choice
          label="Severidade"
          name="severity"
          required
          defaultValue={call.severity}
          options={enumOptions(
            CONTINGENCY_SEVERITIES,
            CONTINGENCY_SEVERITY_LABELS,
          )}
        />
        <Resource source={refs}>
          {(data) => {
            const incidents =
              data.incidents.some((item) => item.id === call.incidentId) ||
              !call.incident
                ? data.incidents
                : [...data.incidents, call.incident];
            return (
              <Choice
                label="Incidente associado"
                name="incidentId"
                defaultValue={call.incidentId ?? ""}
                placeholder="Sem incidente"
                options={incidents.map(({ id, code, title }) => ({
                  id,
                  label: `${code} · ${title}`,
                }))}
              />
            );
          }}
        </Resource>
      </div>
    </ActionForm>
  );
}

function CallAction({
  call,
  onSaved,
  action,
}: CallFormProps & { action: ContingencyAction }) {
  const props = { call, onSaved };
  switch (action) {
    case "edit":
      return <EditForm {...props} />;
    case "dispatch":
      return <DispatchForm {...props} />;
    case "swap":
      return <SwapForm {...props} />;
    case "close":
      return <CloseForm {...props} />;
    case "triage":
      return (
        <ActionForm
          action={actionLabels[action]}
          save={async (form) => {
            onSaved(
              await service.action(call.id, action, {
                decision: read(form, "decision") as ContingencyDecision,
                notes: read(form, "notes") || undefined,
              }),
            );
          }}
        >
          <Choice
            label="Decisão técnica"
            name="decision"
            required
            options={enumOptions(
              CONTINGENCY_DECISIONS,
              CONTINGENCY_DECISION_LABELS,
            )}
          />
          <Field label="Observação da triagem">
            <textarea name="notes" maxLength={2000} rows={3} />
          </Field>
        </ActionForm>
      );
    case "restore":
      return (
        <ActionForm
          action={actionLabels[action]}
          save={async (form) => {
            onSaved(
              await service.action(call.id, action, {
                confirmed: true,
                notes: read(form, "notes"),
              }),
            );
          }}
        >
          <Field label="Observação do restabelecimento">
            <textarea
              name="notes"
              required
              minLength={5}
              maxLength={2000}
              rows={3}
            />
          </Field>
          <label className={styles.check}>
            <input type="checkbox" required /> Confirmo que a votação foi
            restabelecida.
          </label>
        </ActionForm>
      );
    case "cancel":
      return (
        <ActionForm
          secondary
          action={actionLabels[action]}
          save={async (form) => {
            onSaved(
              await service.action(call.id, action, {
                reason: read(form, "reason"),
              }),
            );
          }}
        >
          <Field label="Motivo do cancelamento">
            <textarea
              name="reason"
              required
              minLength={5}
              maxLength={2000}
              rows={3}
            />
          </Field>
        </ActionForm>
      );
  }
}

function Timeline({ call }: { call: ContingencyCallDetail }) {
  const entries = [
    {
      id: "open",
      title: "Chamado aberto",
      date: call.reportedAt,
      actor: call.reportedBy?.name,
      note: call.description,
    },
    {
      id: "triage",
      title: "Triagem registrada",
      date: call.triagedAt,
      actor: call.triagedBy?.name,
      note: call.triageNotes,
    },
    {
      id: "dispatch",
      title: "Despacho registrado",
      date: call.dispatchedAt,
      note: call.dispatchNotes,
    },
    {
      id: "restore",
      title: "Votação restabelecida",
      date: call.restoredAt,
      actor: call.restoredBy?.name,
      note: call.restorationNotes,
    },
    {
      id: "closed",
      title: "Chamado encerrado",
      date: call.closedAt,
      actor: call.closedBy?.name,
    },
    {
      id: "cancel",
      title: "Chamado cancelado",
      date: call.cancelledAt,
      actor: call.cancelledBy?.name,
      note: call.cancellationReason,
    },
    ...call.allocations.flatMap((item) => [
      {
        id: item.id,
        title: "Reserva alocada",
        date: item.allocatedAt,
        actor: item.reservedBy?.name,
        note: item.asset ? assetLabel(item.asset) : item.assetId,
      },
      {
        id: `${item.id}-release`,
        title: "Alocação liberada",
        date: item.releasedAt,
        note: item.releaseReason,
      },
    ]),
    ...call.swaps.map((item) => ({
      id: item.id,
      title: "Troca de urna registrada",
      date: item.performedAt,
      actor: item.performedBy?.name,
      note: [
        `Titular: ${item.fromAsset ? assetLabel(item.fromAsset) : item.fromAssetId}`,
        `Substituta: ${item.toAsset ? assetLabel(item.toAsset) : item.toAssetId}`,
        `Lacre rompido: ${item.brokenSealNumber}. Novo lacre: ${item.newSealNumber}.`,
        item.mrTransferred
          ? "Transferência de MR confirmada."
          : "Sem transferência de MR.",
        item.mrTransferNotes,
      ]
        .filter(Boolean)
        .join("\n"),
    })),
    ...call.supplyMovements.map((item) => ({
      id: item.id,
      title: CRITICAL_SUPPLY_MOVEMENT_LABELS[item.kind] + " de suprimento",
      date: item.createdAt,
      actor: item.actor?.name,
      note: `${item.supply?.name ?? item.supplyId} · ${item.quantity} · saldo após movimento: ${item.balanceAfter} · ${item.reason}`,
    })),
  ];
  return (
    <Card className={styles.stack}>
      <h2>Linha do tempo</h2>
      <ol className={styles.timeline}>
        {entries
          .filter(({ date }) => date)
          .sort((left, right) =>
            String(left.date).localeCompare(String(right.date)),
          )
          .map((entry) => (
            <li key={entry.id}>
              <strong>{entry.title}</strong> · {formatDate(entry.date)}
              {entry.actor ? ` · ${entry.actor}` : ""}
              {entry.note && (
                <div className={styles.preserve}>{entry.note}</div>
              )}
            </li>
          ))}
      </ol>
    </Card>
  );
}

export function CallPage() {
  const { id } = useParams();
  const lookup = useAsync(() => service.call(id ?? ""), [id]);
  return (
    <Page
      title={
        lookup.data?.id === id ? (lookup.data?.code ?? "Chamado") : "Chamado"
      }
    >
      <Breadcrumb
        items={[
          { to: `${base}/calls`, label: "Chamados" },
          { label: "Detalhes" },
        ]}
      />
      <Resource source={lookup}>
        {(call) =>
          call.id === id && (
            <>
              <Card className={styles.stack}>
                <h2>{CONTINGENCY_STATUS_LABELS[call.status]}</h2>
                <p className={styles.preserve}>{call.description}</p>
                <dl className={styles.details}>
                  {[
                    ["Pleito", call.election?.name],
                    ["Zona", call.electoralZone?.name],
                    ["Local", call.pollingPlace?.name],
                    ["Seção", call.pollingSection?.number],
                    [
                      "Tipo de falha",
                      CONTINGENCY_FAILURE_TYPE_LABELS[call.failureType],
                    ],
                    ["Severidade", CONTINGENCY_SEVERITY_LABELS[call.severity]],
                    ["Abertura", formatDate(call.reportedAt)],
                    ["Prazo (SLA)", formatDate(call.slaDeadline)],
                    [
                      "Triagem",
                      call.decision
                        ? CONTINGENCY_DECISION_LABELS[call.decision]
                        : null,
                    ],
                    ["Incidente", call.incident?.code],
                    [
                      "Tempo de interrupção",
                      call.mttrMinutes === null
                        ? null
                        : `${call.mttrMinutes} min`,
                    ],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value ?? "—"}</dd>
                    </div>
                  ))}
                </dl>
              </Card>
              {call.availableActions.length > 0 && (
                <Card className={styles.actions}>
                  <h2>Ações do chamado</h2>
                  {call.availableActions.map((action) => (
                    <details
                      className={styles.group}
                      key={`${call.id}-${call.updatedAt}-${action}`}
                    >
                      <summary>{actionLabels[action]}</summary>
                      <CallAction
                        call={call}
                        action={action}
                        onSaved={lookup.setData}
                      />
                    </details>
                  ))}
                </Card>
              )}
              {call.act && (
                <Card className={styles.stack}>
                  <h2>Ata de contingência</h2>
                  <p className={styles.preserve}>{call.act.summary}</p>
                  <div>
                    <h3>Decisões</h3>
                    <p className={styles.preserve}>{call.act.decisions}</p>
                  </div>
                  <div>
                    <h3>Aceites</h3>
                    <ul>
                      {call.act.signers.map((item, index) => (
                        <li key={index}>
                          {item.name} · {item.role} ·{" "}
                          {formatDate(item.acceptedAt)}
                        </li>
                      ))}
                    </ul>
                  </div>
                </Card>
              )}
              <Timeline call={call} />
            </>
          )
        }
      </Resource>
    </Page>
  );
}

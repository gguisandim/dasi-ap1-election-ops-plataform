import { ApiError } from "@eops/api-client";
import type { QualificationCheck } from "../../types";
import { useRef, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Field,
  Input,
  Select,
  useAsync,
} from "@eops/ui";
import { FieldNav } from "../components/FieldNav";
import { fieldTeamsService } from "../services/fieldTeamsService";
import styles from "../styles/fieldTeams.module.css";

export function AllocationsPage() {
  const specialties = useAsync(fieldTeamsService.specialties, []);
  const [requiredQualificationIds, setRequiredQualificationIds] = useState<
    string[]
  >([]);
  const [check, setCheck] = useState<QualificationCheck>();
  const [busy, setBusy] = useState(false);
  const formVersion = useRef(0);
  const allocations = useAsync(fieldTeamsService.allocations, []);
  const teams = useAsync(fieldTeamsService.teams, []);
  const members = useAsync(fieldTeamsService.members, []);
  const references = useAsync(fieldTeamsService.references, []);
  const [form, setForm] = useState({
    electionId: "",
    teamId: "",
    memberId: "",
    electoralZoneId: "",
    pollingPlaceId: "",
    routeId: "",
    activity: "",
    startsAt: "",
    endsAt: "",
    status: "SCHEDULED" as "SCHEDULED" | "ACTIVE",
  });
  const [error, setError] = useState<Error>();
  const filteredTeams =
    teams.data?.filter(
      (item) => !form.electionId || item.electionId === form.electionId,
    ) ?? [];
  const filteredMembers =
    members.data?.filter(
      (item) => !form.teamId || item.teamId === form.teamId,
    ) ?? [];
  const zones =
    references.data?.zones.filter(
      (item) => !form.electionId || item.electionId === form.electionId,
    ) ?? [];
  const places =
    references.data?.places.filter(
      (item) =>
        !form.electoralZoneId || item.electoralZoneId === form.electoralZoneId,
    ) ?? [];
  const routes =
    references.data?.routes.filter(
      (item) =>
        (!form.electionId || item.electionId === form.electionId) &&
        (!form.electoralZoneId ||
          item.electoralZoneId === form.electoralZoneId),
    ) ?? [];
  function input() {
    return {
      electionId: form.electionId,
      teamId: form.teamId || undefined,
      memberId: form.memberId || undefined,
      electoralZoneId: form.electoralZoneId || undefined,
      pollingPlaceId: form.pollingPlaceId || undefined,
      routeId: form.routeId || undefined,
      activity: form.activity || undefined,
      startsAt: new Date(form.startsAt).toISOString(),
      endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : undefined,
      status: form.status,
      requiredQualificationIds,
    };
  }
  function handleError(reason: unknown) {
    setError(
      reason instanceof Error ? reason : new Error("Falha ao criar alocação."),
    );
    const details =
      reason instanceof ApiError ? reason.payload?.details : undefined;
    if (
      details &&
      typeof details === "object" &&
      "incompatibilities" in details &&
      Array.isArray(details.incompatibilities)
    )
      setCheck(details as QualificationCheck);
  }
  async function consult() {
    setBusy(true);
    setError(undefined);
    setCheck(undefined);
    const version = formVersion.current;
    try {
      const result = await fieldTeamsService.qualificationCheck(input());
      if (version === formVersion.current) setCheck(result);
    } catch (reason) {
      if (version === formVersion.current) handleError(reason);
    } finally {
      setBusy(false);
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    setCheck(undefined);
    const version = formVersion.current;
    try {
      await fieldTeamsService.createAllocation(input());
      if (version === formVersion.current) {
        setForm((value) => ({
          ...value,
          memberId: "",
          routeId: "",
          activity: "",
          startsAt: "",
          endsAt: "",
        }));
        setRequiredQualificationIds([]);
      }
      allocations.reload();
      members.reload();
    } catch (reason) {
      if (version === formVersion.current) handleError(reason);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={styles.page}>
      <FieldNav />
      <header className={styles.header}>
        <div>
          <span>COBERTURA</span>
          <h1>Alocações</h1>
          <p>
            Vincule equipes ou pessoas a zonas, locais, rotas e atividades sem
            acoplamento entre plugins.
          </p>
        </div>
      </header>
      {error && <ErrorState error={error} />}
      <div className={styles.columns}>
        <Card>
          <h2>Nova alocação</h2>
          <form
            className={styles.form}
            onChange={() => {
              formVersion.current += 1;
              setCheck(undefined);
            }}
            onSubmit={submit}
          >
            <Field label="Pleito">
              <Select
                required
                value={form.electionId}
                onChange={(event) =>
                  setForm((value) => ({
                    ...value,
                    electionId: event.target.value,
                  }))
                }
              >
                <option value="">Selecione</option>
                {references.data?.elections.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Equipe">
              <Select
                value={form.teamId}
                onChange={(event) =>
                  setForm((value) => ({
                    ...value,
                    teamId: event.target.value,
                    memberId: "",
                  }))
                }
              >
                <option value="">Sem equipe</option>
                {filteredTeams.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Membro">
              <Select
                value={form.memberId}
                onChange={(event) =>
                  setForm((value) => ({
                    ...value,
                    memberId: event.target.value,
                  }))
                }
              >
                <option value="">Equipe inteira</option>
                {filteredMembers.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Zona">
              <Select
                value={form.electoralZoneId}
                onChange={(event) =>
                  setForm((value) => ({
                    ...value,
                    electoralZoneId: event.target.value,
                    pollingPlaceId: "",
                  }))
                }
              >
                <option value="">Sem zona</option>
                {zones.map((item) => (
                  <option key={item.id} value={item.id}>
                    Zona {item.number}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Local">
              <Select
                value={form.pollingPlaceId}
                onChange={(event) =>
                  setForm((value) => ({
                    ...value,
                    pollingPlaceId: event.target.value,
                  }))
                }
              >
                <option value="">Sem local</option>
                {places.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Rota">
              <Select
                value={form.routeId}
                onChange={(event) =>
                  setForm((value) => ({
                    ...value,
                    routeId: event.target.value,
                  }))
                }
              >
                <option value="">Sem rota</option>
                {routes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.code} · {item.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Atividade">
              <Input
                value={form.activity}
                onChange={(event) =>
                  setForm((value) => ({
                    ...value,
                    activity: event.target.value,
                  }))
                }
              />
            </Field>
            <Field label="Início">
              <Input
                required
                type="datetime-local"
                value={form.startsAt}
                onChange={(event) =>
                  setForm((value) => ({
                    ...value,
                    startsAt: event.target.value,
                  }))
                }
              />
            </Field>
            <Field label="Fim">
              <Input
                type="datetime-local"
                value={form.endsAt}
                onChange={(event) =>
                  setForm((value) => ({ ...value, endsAt: event.target.value }))
                }
              />
            </Field>
            <Field label="Status">
              <Select
                value={form.status}
                onChange={(event) =>
                  setForm((value) => ({
                    ...value,
                    status: event.target.value as "SCHEDULED" | "ACTIVE",
                  }))
                }
              >
                <option value="SCHEDULED">Agendada</option>
                <option value="ACTIVE">Ativa</option>
              </Select>
            </Field>
            <fieldset>
              <legend>Capacitações exigidas</legend>
              {specialties.loading && <p>Carregando capacitações…</p>}
              {specialties.error && (
                <ErrorState
                  error={specialties.error}
                  onRetry={specialties.reload}
                />
              )}
              {specialties.data &&
                !specialties.data.some((item) => item.active) && (
                  <p>Nenhuma capacitação ativa disponível.</p>
                )}
              {specialties.data
                ?.filter((item) => item.active)
                .map((item) => (
                  <label key={item.id}>
                    <input
                      type="checkbox"
                      checked={requiredQualificationIds.includes(item.id)}
                      onChange={(event) =>
                        setRequiredQualificationIds((ids) =>
                          event.target.checked
                            ? [...ids, item.id]
                            : ids.filter((id) => id !== item.id),
                        )
                      }
                    />
                    {item.name}
                  </label>
                ))}
            </fieldset>
            <Button
              type="button"
              disabled={busy || !form.startsAt || !form.electionId}
              onClick={() => void consult()}
            >
              Consultar compatibilidade
            </Button>
            {check && (
              <div role="status">
                {check.eligible ? (
                  <p>Habilitação compatível com os requisitos informados.</p>
                ) : (
                  <ul>
                    {check.incompatibilities.map((item, index) => (
                      <li key={index}>
                        {item.code === "NO_ELIGIBLE_MEMBERS"
                          ? "A equipe não possui integrantes disponíveis para esta alocação."
                          : item.code === "MISSING_QUALIFICATION"
                            ? `${item.memberName}: capacitação ${item.specialtyName} ausente.`
                            : `${item.memberName}: capacitação ${item.specialtyName} vencida (validade: ${item.validUntil?.split("-").reverse().join("/")}).`}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <Button disabled={busy} type="submit">
              Alocar
            </Button>
          </form>
        </Card>
        <Card>
          <h2>Alocações registradas</h2>
          <div className={styles.list}>
            {allocations.data?.map((item) => (
              <article key={item.id}>
                <div>
                  <strong>{item.team?.name ?? item.member?.name}</strong>
                  <span>
                    {item.pollingPlace?.name ??
                      (item.electoralZone
                        ? `Zona ${item.electoralZone.number}`
                        : item.routeId
                          ? `Rota ${item.routeId}`
                          : item.activity)}
                  </span>
                  <small>
                    {new Date(item.startsAt).toLocaleString("pt-BR")}
                  </small>
                </div>
                <Badge
                  tone={
                    item.status === "ACTIVE"
                      ? "success"
                      : item.status === "CANCELLED"
                        ? "danger"
                        : "neutral"
                  }
                >
                  {item.status}
                </Badge>
              </article>
            ))}
          </div>
        </Card>
      </div>
    </section>
  );
}

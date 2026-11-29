import { useState, type FormEvent } from "react";
import { apiClient } from "@eops/api-client";
import type { CurrentUser } from "@eops/shared/auth";
import {
  Button,
  Card,
  ErrorState,
  Field,
  Input,
  Select,
  useAsync,
} from "@eops/ui";
import type { FieldMember } from "../../types";
import { fieldTeamsService } from "../services/fieldTeamsService";
import styles from "../styles/fieldTeams.module.css";

export function MemberQualifications({
  member,
  onSaved,
}: {
  member: FieldMember;
  onSaved: () => void;
}) {
  const catalog = useAsync(fieldTeamsService.specialties, []);
  const currentUser = useAsync(
    () => apiClient.get<CurrentUser>("/auth/me"),
    [],
  );
  const canManage =
    currentUser.data?.permissions.includes("field-teams.manage");
  const [specialtyId, setSpecialtyId] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [error, setError] = useState<Error>();
  const [busy, setBusy] = useState(false);
  const qualifications = member.qualifications ?? [];
  async function save(
    items: Array<{ specialtyId: string; validUntil: string }>,
  ) {
    setBusy(true);
    setError(undefined);
    try {
      await fieldTeamsService.updateMember(member.id, {
        qualifications: items,
      });
      setSpecialtyId("");
      setValidUntil("");
      onSaved();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause
          : new Error("Falha ao salvar capacitações."),
      );
    } finally {
      setBusy(false);
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    void save([
      ...qualifications
        .filter((item) => item.specialtyId !== specialtyId)
        .map((item) => ({
          specialtyId: item.specialtyId,
          validUntil: item.validUntil.slice(0, 10),
        })),
      { specialtyId, validUntil },
    ]);
  }
  return (
    <Card>
      <h2>Capacitações operacionais</h2>
      <p>Validade até o fim do dia informado, em UTC.</p>
      {error && <ErrorState error={error} />}
      {catalog.error && (
        <ErrorState error={catalog.error} onRetry={catalog.reload} />
      )}
      {!qualifications.length && <p>Nenhuma capacitação registrada.</p>}
      <div className={styles.list}>
        {qualifications.map((item) => {
          const date = item.validUntil.slice(0, 10);
          return (
            <article key={item.id}>
              <div>
                <strong>{item.specialty.name}</strong>
                <span>
                  Validade: {date.split("-").reverse().join("/")}
                  {date < new Date().toISOString().slice(0, 10)
                    ? " · Vencida"
                    : ""}
                  {!item.specialty.active ? " · Especialidade inativa" : ""}
                </span>
              </div>
              {canManage && (
                <div>
                  {item.specialty.active && (
                    <Button
                      disabled={busy}
                      onClick={() => {
                        setSpecialtyId(item.specialtyId);
                        setValidUntil(date);
                      }}
                    >
                      Renovar
                    </Button>
                  )}{" "}
                  <Button
                    disabled={busy}
                    onClick={() =>
                      void save(
                        qualifications
                          .filter((entry) => entry.id !== item.id)
                          .map((entry) => ({
                            specialtyId: entry.specialtyId,
                            validUntil: entry.validUntil.slice(0, 10),
                          })),
                      )
                    }
                  >
                    Remover capacitação
                  </Button>
                </div>
              )}
            </article>
          );
        })}
      </div>
      {canManage && (
        <form className={styles.form} onSubmit={submit}>
          <Field label="Capacitação">
            <Select
              required
              value={specialtyId}
              onChange={(event) => setSpecialtyId(event.target.value)}
            >
              <option value="">Selecione</option>
              {catalog.data
                ?.filter((item) => item.active)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Validade">
            <Input
              required
              type="date"
              value={validUntil}
              onChange={(event) => setValidUntil(event.target.value)}
            />
          </Field>
          <Button disabled={busy || catalog.loading} type="submit">
            Salvar capacitação
          </Button>
        </form>
      )}
    </Card>
  );
}

import { ApiError, apiClient } from "@eops/api-client";
import type { CurrentUser } from "@eops/shared/auth";
import { Button, EmptyState, ErrorState, Field, Loading, Select } from "@eops/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode, SelectHTMLAttributes } from "react";
import { NavLink } from "react-router-dom";
import { manifest } from "../manifest";
import styles from "./poll-workers.module.css";

export const base = manifest.route;

const routes = [
  [base, "Cadastro"],
  [`${base}/summons`, "Convocações"],
  [`${base}/trainings`, "Treinamentos"],
  [`${base}/composition`, "Mesas e presença"],
  [`${base}/report`, "Relatório e certificados"],
];

export function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.page}>
      <nav className={styles.navigation} aria-label="Gestão de mesários">
        {routes.map(([path, label]) => <NavLink key={path} to={path} end>{label}</NavLink>)}
      </nav>
      <header className={styles.header}><h1>{title}</h1></header>
      {children}
    </section>
  );
}

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <section className={styles.panel}><h2>{title}</h2>{children}</section>;
}

export function useResource<T>(load: (() => Promise<T>) | null) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ load: typeof load; revision: number; data?: T; error?: unknown }>();
  const reload = useCallback(() => setRevision((current) => current + 1), []);
  useEffect(() => {
    if (!load) return;
    let active = true;
    void load().then(
      (data) => { if (active) setResult({ load, revision, data }); },
      (error: unknown) => { if (active) setResult({ load, revision, error }); },
    );
    return () => { active = false; };
  }, [load, revision]);
  const current = result?.load === load && result.revision === revision ? result : undefined;
  return { data: current?.data, error: current?.error, loading: !!load && !current, reload };
}

const currentUser = () => apiClient.get<CurrentUser>("/auth/me");

export function useAccess() {
  const user = useResource(currentUser);
  return {
    ...user,
    manage: user.data?.permissions.includes("poll-workers.manage") ?? false,
    decide: user.data?.permissions.includes("poll-workers.decide") ?? false,
    attendance: user.data?.permissions.includes("poll-workers.attendance") ?? false,
  };
}

function Failure({ error, retry }: { error: unknown; retry?: () => void }) {
  return error instanceof ApiError && error.status === 403
    ? <EmptyState title="Acesso negado" description={error.message} />
    : <ErrorState error={error} onRetry={retry} />;
}

export function Resource<T>({
  value, children,
}: {
  value: ReturnType<typeof useResource<T>>;
  children: (data: T) => ReactNode;
}) {
  if (value.loading) return <Loading />;
  if (value.error) return <Failure error={value.error} retry={value.reload} />;
  return value.data === undefined ? null : children(value.data);
}

export function Form({
  action, execute, children,
}: {
  action: string;
  execute: (data: FormData) => Promise<unknown>;
  children?: ReactNode;
}) {
  const busy = useRef(false);
  const [state, setState] = useState<{ saving?: boolean; done?: boolean; error?: unknown }>({});

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    busy.current = true;
    const form = event.currentTarget;
    const data = new FormData(form);
    setState({ saving: true });
    try {
      await execute(data);
      setState({ done: true });
    } catch (error) {
      setState({ error });
    } finally {
      busy.current = false;
    }
  }

  return (
    <form onSubmit={submit}>
      {state.error != null && <Failure error={state.error} />}
      {state.done && <p role="status">Operação concluída.</p>}
      <fieldset className={styles.form} disabled={state.saving}>
        {children}
        <div><Button type="submit">{state.saving ? "Salvando…" : action}</Button></div>
      </fieldset>
    </form>
  );
}

export interface Option {
  id: string;
  label: string;
}

export function Choice({
  label, options, placeholder = "Selecione", ...select
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; options: Option[]; placeholder?: string }) {
  return (
    <Field label={label}>
      <Select {...select}>
        <option value="">{placeholder}</option>
        {options.map(({ id, label: title }) => <option key={id} value={id}>{title}</option>)}
      </Select>
    </Field>
  );
}

export function Table({ columns, rows }: { columns: string[]; rows: { id: string; cells: ReactNode[] }[] }) {
  return (
    <div className={styles.scroll} tabIndex={0} role="region" aria-label="Resultados">
      <table className={styles.table}>
        <thead><tr>{columns.map((name) => <th scope="col" key={name}>{name}</th>)}</tr></thead>
        <tbody>{rows.map(({ id, cells }) => <tr key={id}>{cells.map((cell, index) => <td key={columns[index]}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export function value(data: FormData, name: string) {
  return String(data.get(name) ?? "").trim();
}

export function optional(data: FormData, name: string) {
  return value(data, name) || undefined;
}

export function date(value: string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(value));
}

export function options<T extends { id: string }>(records: T[], label: (record: T) => string): Option[] {
  return records.map((record) => ({ id: record.id, label: label(record) }));
}

export function enumOptions(labels: Record<string, string>): Option[] {
  return Object.entries(labels).map(([id, label]) => ({ id, label }));
}

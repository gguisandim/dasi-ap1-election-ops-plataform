import { ApiError } from "@eops/api-client";
import {
  Button,
  EmptyState,
  ErrorState,
  Field,
  Loading,
  Select,
} from "@eops/ui";
import { useRef, useState } from "react";
import type { FormEvent, ReactNode, SelectHTMLAttributes } from "react";
import { NavLink } from "react-router-dom";
import type { CriticalSupplyStockRecord, ReserveUrnaSummary } from "../types";
import { base } from "./service";
import styles from "./contingency.module.css";

const links = [
  ["Painel", base],
  ["Chamados", `${base}/calls`],
  ["Suprimentos", `${base}/supplies`],
  ["Urnas de reserva", `${base}/reserves`],
];

export function Page({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={styles.page}>
      <nav
        className={styles.navigation}
        aria-label="Contingência e suprimentos"
      >
        {links.map(([label, path]) => (
          <NavLink key={path} to={path} end={path === base}>
            {label}
          </NavLink>
        ))}
      </nav>
      <header className={styles.header}>
        <h1>{title}</h1>
        {action}
      </header>
      {children}
    </section>
  );
}

export function Resource<T>({
  source,
  children,
}: {
  source: { data?: T; error?: Error; loading: boolean; reload: () => void };
  children: (data: T) => ReactNode;
}) {
  if (source.loading) return <Loading />;
  if (source.error)
    return <RequestError error={source.error} retry={source.reload} />;
  return source.data === undefined ? null : children(source.data);
}

function RequestError({
  error,
  retry,
}: {
  error: unknown;
  retry?: () => void;
}) {
  if (error instanceof ApiError && error.status === 403) {
    return <EmptyState title="Acesso negado" description={error.message} />;
  }
  return <ErrorState error={error} onRetry={retry} />;
}

export function ActionForm({
  action,
  save,
  children,
  secondary = false,
  resetOnSuccess = false,
}: {
  action: string;
  save: (form: FormData) => Promise<unknown>;
  children: ReactNode;
  secondary?: boolean;
  resetOnSuccess?: boolean;
}) {
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    busy.current = true;
    const form = event.currentTarget;
    const data = new FormData(form);
    setError(undefined);
    setSaving(true);
    try {
      await save(data);
      if (resetOnSuccess) form.reset();
    } catch (cause) {
      setError(cause);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  return (
    <form onSubmit={onSubmit}>
      {error != null && <RequestError error={error} />}
      <fieldset className={styles.form} disabled={saving}>
        {children}
        <div>
          <Button type="submit" secondary={secondary}>
            {saving ? "Salvando…" : action}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}

export interface Option {
  id: string;
  label: string;
}

export function Choice({
  label,
  options,
  placeholder = "Selecione",
  ...props
}: {
  label: string;
  options: readonly Option[];
  placeholder?: string;
} & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Field label={label}>
      <Select {...props}>
        <option value="">{placeholder}</option>
        {options.map(({ id, label: name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </Select>
    </Field>
  );
}

export function enumOptions<T extends string>(
  values: readonly T[],
  labels: Record<T, string>,
): Option[] {
  return values.map((id) => ({ id, label: labels[id] }));
}

export function read(form: FormData, key: string) {
  return String(form.get(key) ?? "").trim();
}

export function assetLabel(asset: ReserveUrnaSummary) {
  return [asset.assetTag, asset.name, asset.serialNumber]
    .filter(Boolean)
    .join(" · ");
}

export function stockLabel(stock: CriticalSupplyStockRecord) {
  return (
    stock.pollingPlace?.name ??
    stock.electoralZone?.name ??
    (stock.scopeKey === "GLOBAL" ? "Global" : stock.scopeKey)
  );
}

const dateTime = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
});

export function formatDate(value?: string | null) {
  return value ? dateTime.format(new Date(value)) : "—";
}

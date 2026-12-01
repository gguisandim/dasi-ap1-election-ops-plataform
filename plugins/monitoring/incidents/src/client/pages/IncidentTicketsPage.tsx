import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Breadcrumb, Button, EmptyState, ErrorState, Input, LinkButton, Loading, Pagination, Select, useAsync } from "@eops/ui";
import { formatDateTime } from "@eops/shared/format";
import { incidentTicketService as service, TICKET_PRIORITY, TICKET_STATUS, type TicketFilters, type TicketPriority, type TicketStatus } from "../services/incidentTicketService";
import { incidentService } from "../services/incidentService";
import styles from "../styles/incidents.module.css";

export function IncidentTicketsPage() {
  const [filters, setFilters] = useState<TicketFilters>({ page: 1, pageSize: 20 });
  const state = useAsync(() => service.list(filters), [JSON.stringify(filters)]);
  return <section className={styles.page}>
    <Breadcrumb items={[{ label: "Incidentes", to: "/incidents" }, { label: "Tickets" }]} />
    <header className={styles.header}><div><h1>Tickets de resposta</h1><p>Triagem, escalonamento e comunicação dos incidentes.</p></div><LinkButton to="/incidents/tickets/new">Novo ticket</LinkButton></header>
    <div className={styles.filters}>
      <Select aria-label="Status do ticket" value={filters.status ?? ""} onChange={(event) => setFilters({ ...filters, page: 1, status: event.target.value as TicketStatus || undefined })}><option value="">Todos os status</option>{Object.entries(TICKET_STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
      <Select aria-label="Prioridade do ticket" value={filters.priority ?? ""} onChange={(event) => setFilters({ ...filters, page: 1, priority: event.target.value as TicketPriority || undefined })}><option value="">Todas as prioridades</option>{Object.entries(TICKET_PRIORITY).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
    </div>
    {state.loading && <Loading label="Carregando tickets…" />}
    {state.error && <ErrorState error={state.error} onRetry={state.reload} />}
    {!state.loading && !state.error && state.data && (state.data.items.length ? <>
      <div className={styles.tableWrap}><table><thead><tr><th>Ticket</th><th>Status</th><th>Prioridade</th><th>Responsável</th><th>Atualização</th></tr></thead><tbody>{state.data.items.map((ticket) => <tr key={ticket.id}><td><Link to={`/incidents/tickets/${ticket.id}`}>{ticket.title}</Link></td><td>{TICKET_STATUS[ticket.status]}</td><td>{TICKET_PRIORITY[ticket.priority]}</td><td>{ticket.assignedToName ?? "Não atribuído"}</td><td>{formatDateTime(ticket.updatedAt)}</td></tr>)}</tbody></table></div>
      <Pagination page={state.data.page} totalPages={state.data.totalPages} onChange={(page) => setFilters({ ...filters, page })} />
    </> : <EmptyState title="Nenhum ticket encontrado" description="Ajuste os filtros ou crie um ticket para um incidente." />)}
  </section>;
}

export function NewIncidentTicketPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [incidentId, setIncidentId] = useState(params.get("incidentId") ?? "");
  const [search, setSearch] = useState("");
  const incidents = useAsync(() => incidentService.list({ search, pageSize: 100 }), [search]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TicketPriority>("MEDIUM");
  const [error, setError] = useState<unknown>();
  const [saving, setSaving] = useState(false);
  return <section className={styles.page}>
    <Breadcrumb items={[{ label: "Tickets", to: "/incidents/tickets" }, { label: "Novo ticket" }]} />
    <header className={styles.header}><h1>Novo ticket de resposta</h1></header>
    {error !== undefined && <ErrorState error={error} />}
    <form className={styles.form} onSubmit={async (event) => { event.preventDefault(); setSaving(true); setError(undefined); try { const ticket = await service.create({ incidentId, title: title.trim(), description: description.trim(), priority }); navigate(`/incidents/tickets/${ticket.id}`); } catch (cause) { setError(cause); } finally { setSaving(false); } }}>
      <Input aria-label="Buscar incidente" placeholder="Buscar incidente" value={search} onChange={(event) => setSearch(event.target.value)} />
      {incidents.loading && <Loading label="Buscando incidentes…" />}
      {incidents.error && <ErrorState error={incidents.error} onRetry={incidents.reload} />}
      <Select required aria-label="Incidente vinculado" value={incidentId} onChange={(event) => setIncidentId(event.target.value)}><option value="">Selecione o incidente</option>{incidentId && !incidents.data?.items.some((item) => item.id === incidentId) && <option value={incidentId}>Incidente selecionado: {incidentId}</option>}{incidents.data?.items.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.title}</option>)}</Select>
      <Input required aria-label="Título do ticket" placeholder="Título" value={title} onChange={(event) => setTitle(event.target.value)} />
      <textarea required aria-label="Descrição do ticket" placeholder="Descrição" value={description} onChange={(event) => setDescription(event.target.value)} />
      <Select aria-label="Prioridade" value={priority} onChange={(event) => setPriority(event.target.value as TicketPriority)}>{Object.entries(TICKET_PRIORITY).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
      <Button disabled={saving || !incidentId || !title.trim() || !description.trim()} type="submit">{saving ? "Criando…" : "Criar ticket"}</Button>
    </form>
  </section>;
}

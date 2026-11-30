import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Breadcrumb, Button, Card, EmptyState, ErrorState, Input, Loading, Select, useAsync } from "@eops/ui";
import { formatDateTime } from "@eops/shared/format";
import { incidentTicketService as service, TICKET_PRIORITY, TICKET_STATUS, type IncidentTicket, type TicketPriority, type TicketStatus, type UpdateTicketInput } from "../services/incidentTicketService";
import styles from "../styles/incidents.module.css";

export function IncidentTicketDetailPage() {
  const { id = "" } = useParams();
  const state = useAsync(() => service.get(id), [id]);
  const [error, setError] = useState<unknown>();
  const [saving, setSaving] = useState(false);
  async function act(operation: () => Promise<unknown>) {
    setSaving(true); setError(undefined);
    try { await operation(); state.setData(await service.get(id)); } catch (cause) { setError(cause); } finally { setSaving(false); }
  }
  if (state.loading) return <Loading />;
  if (state.error || !state.data) return <ErrorState error={state.error ?? new Error("Ticket não encontrado.")} onRetry={state.reload} />;
  const ticket = state.data;
  return <section className={styles.page}>
    <Breadcrumb items={[{ label: "Incidentes", to: "/incidents" }, { label: "Tickets", to: "/incidents/tickets" }, { label: ticket.title }]} />
    <header className={styles.header}><div><h1>{ticket.title}</h1><p>{ticket.description}</p></div><Link to={`/incidents/${ticket.incidentId}`}>Abrir incidente vinculado</Link></header>
    {error !== undefined && <ErrorState error={error} />}
    <div className={styles.detailGrid}>
      <Card><h2>Estado do atendimento</h2><dl><dt>Status</dt><dd>{TICKET_STATUS[ticket.status]}</dd><dt>Prioridade</dt><dd>{TICKET_PRIORITY[ticket.priority]}</dd><dt>Responsável</dt><dd>{ticket.assignedToName ?? "Não atribuído"}</dd><dt>Escalonamento</dt><dd>Nível {ticket.escalationLevel}</dd><dt>Criação</dt><dd>{formatDateTime(ticket.createdAt)}</dd><dt>Atualização</dt><dd>{formatDateTime(ticket.updatedAt)}</dd>{ticket.closedAt && <><dt>Fechamento</dt><dd>{formatDateTime(ticket.closedAt)}</dd><dt>Motivo</dt><dd>{ticket.closureReason}</dd></>}</dl></Card>
      <Card><h2>Ações do ticket</h2><TicketActions key={ticket.updatedAt} ticket={ticket} saving={saving} onUpdate={(input) => void act(() => service.update(id, input))} onClose={(reason) => void act(() => service.close(id, reason))} /></Card>
    </div>
    <div className={styles.detailGrid}>
      <Card><h2>Histórico de escalonamento</h2>{ticket.escalationSteps.length ? <ol className={styles.assignmentList}>{ticket.escalationSteps.map((step) => <li key={step.id}><strong>Nível {step.level}</strong><span>{formatDateTime(step.createdAt)}</span><p>{step.reason}</p></li>)}</ol> : <EmptyState title="Sem escalonamentos" description="O ticket ainda não foi escalado." />}</Card>
      <Card><h2>Comunicações</h2>{ticket.communications.length ? <ol className={styles.assignmentList}>{ticket.communications.map((log) => <li key={log.id}><strong>{log.eventType}</strong><span>{log.channel} · {log.status} · {log.attempts} tentativa(s)</span><span>{formatDateTime(log.createdAt)}</span>{log.sentAt && <span>Enviada em {formatDateTime(log.sentAt)}</span>}{log.lastError && <p role="status">{log.lastError}</p>}</li>)}</ol> : <EmptyState title="Sem comunicações" description="Nenhum envio registrado para este ticket." />}</Card>
    </div>
  </section>;
}

function TicketActions({ ticket, saving, onUpdate, onClose }: { ticket: IncidentTicket; saving: boolean; onUpdate: (input: UpdateTicketInput) => void; onClose: (reason: string) => void }) {
  const [priority, setPriority] = useState(ticket.priority);
  const [assignee, setAssignee] = useState(ticket.assignedToName ?? "");
  const [status, setStatus] = useState<Exclude<TicketStatus, "CLOSED">>(ticket.status === "CLOSED" ? "OPEN" : ticket.status);
  const [reason, setReason] = useState("");
  const actions = new Set(ticket.availableActions);
  const statuses = ticket.status === "OPEN" ? ["OPEN", "TRIAGED", "ESCALATED"] : ticket.status === "TRIAGED" ? ["TRIAGED", "ESCALATED"] : ["ESCALATED"];
  if (!actions.size) return <EmptyState title="Sem ações disponíveis" description="O estado atual e suas permissões não permitem alterar o ticket." />;
  return <div className={styles.actions}>
    {actions.has("UPDATE") && <>
      <Select aria-label="Status do atendimento" value={status} onChange={(event) => setStatus(event.target.value as Exclude<TicketStatus, "CLOSED">)}>{Object.entries(TICKET_STATUS).filter(([value]) => statuses.includes(value)).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
      <Select aria-label="Prioridade do atendimento" value={priority} onChange={(event) => setPriority(event.target.value as TicketPriority)}>{Object.entries(TICKET_PRIORITY).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
      <Input aria-label="Responsável pelo ticket" placeholder="Responsável" value={assignee} onChange={(event) => setAssignee(event.target.value)} />
    </>}
    <Input aria-label="Motivo do escalonamento ou fechamento" placeholder="Motivo do escalonamento ou fechamento" value={reason} onChange={(event) => setReason(event.target.value)} />
    <div className={styles.formActions}>
      {actions.has("UPDATE") && <Button disabled={saving || (status === "ESCALATED" && ticket.status !== "ESCALATED" && reason.trim().length < 3)} onClick={() => onUpdate({ priority, assignedToName: assignee.trim() || undefined, status, reason: reason.trim() || undefined })}>Salvar atendimento</Button>}
      {actions.has("CLOSE") && <Button secondary disabled={saving || reason.trim().length < 3} onClick={() => onClose(reason.trim())}>Fechar ticket</Button>}
    </div>
  </div>;
}

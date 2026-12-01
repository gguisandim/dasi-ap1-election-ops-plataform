import { apiClient } from "@eops/api-client";
import type { Paginated } from "@eops/shared/common";

export type TicketStatus = "OPEN" | "TRIAGED" | "ESCALATED" | "CLOSED";
export type TicketPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export interface IncidentTicketSummary {
  id: string;
  incidentId: string;
  title: string;
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  assignedToName: string | null;
  escalationLevel: number;
  closureReason: string | null;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
}
export interface IncidentTicket extends IncidentTicketSummary {
  availableActions: Array<"UPDATE" | "CLOSE">;
  escalationSteps: Array<{ id: string; level: number; reason: string; actorId: string; createdAt: string }>;
  communications: Array<{ id: string; eventType: string; channel: string; status: string; attempts: number; lastError: string | null; createdAt: string; sentAt: string | null }>;
}
export interface TicketFilters {
  status?: TicketStatus;
  priority?: TicketPriority;
  page?: number;
  pageSize?: number;
}
export type CreateTicketInput = Pick<IncidentTicket, "incidentId" | "title" | "description" | "priority">;
export interface UpdateTicketInput {
  title?: string;
  description?: string;
  priority?: TicketPriority;
  assignedToName?: string;
  status?: Exclude<TicketStatus, "CLOSED">;
  reason?: string;
}
const base = "/incidents/tickets";
export const incidentTicketService = {
  list: (query: TicketFilters) => apiClient.get<Paginated<IncidentTicketSummary>>(base, { query }),
  get: (id: string) => apiClient.get<IncidentTicket>(`${base}/${id}`),
  create: (input: CreateTicketInput) => apiClient.post<IncidentTicketSummary>(base, input),
  update: (id: string, input: UpdateTicketInput) => apiClient.patch<IncidentTicketSummary>(`${base}/${id}`, input),
  close: (id: string, reason: string) => apiClient.post<IncidentTicketSummary>(`${base}/${id}/close`, { reason }),
};
export const TICKET_STATUS: Record<TicketStatus, string> = { OPEN: "Aberto", TRIAGED: "Triado", ESCALATED: "Escalado", CLOSED: "Fechado" };
export const TICKET_PRIORITY: Record<TicketPriority, string> = { LOW: "Baixa", MEDIUM: "Média", HIGH: "Alta", CRITICAL: "Crítica" };

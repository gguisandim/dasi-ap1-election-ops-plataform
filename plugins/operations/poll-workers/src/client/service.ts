import { apiClient } from "@eops/api-client";
import { manifest } from "../manifest";

export const roles = {
  PRESIDENT: "Presidente de mesa",
  FIRST_WORKER: "1º Mesário",
  SECOND_WORKER: "2º Mesário",
  SECRETARY: "1º Secretário",
};

export const modules = {
  APP: "Aplicativo Mesário",
  IN_PERSON: "Treinamento presencial",
  MACHINE_SIMULATION: "Simulado de urna",
};

export const kinds = {
  WORKED_DAY: "Certidão de dia trabalhado",
  TRAINING_HOURS: "Certificado de horas complementares",
};

export const statuses = {
  SUMMONED: "Convocado",
  CONFIRMED: "Confirmado",
  DISPENSED: "Dispensado",
  NO_SHOW: "Faltoso",
};

export const origins = {
  VOLUNTEER: "Voluntário",
  SUMMONED: "Convocado",
};

export type Role = keyof typeof roles;
export type Module = keyof typeof modules;
export type Kind = keyof typeof kinds;
export type Status = keyof typeof statuses;
export type Origin = keyof typeof origins;

interface Named {
  id: string;
  name: string;
}

interface Zone {
  id: string;
  number: number;
  name?: string;
}

export interface References {
  elections: (Named & { year: number })[];
  rounds: { id: string; electionId: string; number: number; electionDate: string }[];
  zones: (Zone & { electionId: string })[];
  places: (Named & { electoralZoneId: string })[];
  sections: { id: string; pollingPlaceId: string; number: number }[];
  users?: Named[];
}

export interface Worker extends Named {
  electoralZoneId: string;
  origin: Origin;
  voterTitle?: string | null;
  email?: string | null;
  phone?: string | null;
  preferredPollingPlaceId?: string | null;
  userId?: string | null;
  electoralZone?: Zone;
  preferredPollingPlace?: Named | null;
  summons?: {
    id: string;
    status: Status;
    role: Role;
    reserve: boolean;
    election: Named;
    trainings: { module: Module; hours: number; completedAt: string }[];
    assignments: {
      pollingSectionId: string;
      active: boolean;
      attendances: { roundId: string; checkedInAt: string }[];
      absences: { roundId: string; markedAt: string }[];
    }[];
  }[];
}

interface WorkerDraft {
  name: string;
  voterTitle: string;
  electoralZoneId: string;
  origin: Origin;
  email?: string;
  phone?: string;
  preferredPollingPlaceId?: string;
  userId?: string;
}

export interface Summons {
  id: string;
  electionId: string;
  electoralZoneId: string;
  status: Status;
  role: Role;
  reserve: boolean;
  sentAt?: string | null;
  dispensedAt?: string | null;
  dispenseReason?: string | null;
  dispenseDocumentRef?: string | null;
  dispenseDecision?: string | null;
  deliveryChannel?: string | null;
  pollWorker: Named & { userId?: string | null };
  election: Named;
  electoralZone: Zone;
}

interface SummonsDraft {
  pollWorkerId: string;
  electionId: string;
  electoralZoneId: string;
  role: Role;
  reserve: boolean;
  pollingSectionId?: string;
}

interface Decision {
  reason: string;
  documentRef: string;
  decision: string;
}

interface TrainingDraft {
  summonsId: string;
  module: Module;
  score: number;
  hours: number;
  completedAt: string;
}

export interface Training extends TrainingDraft {
  id: string;
  summons?: { pollWorker: Named; election?: Named };
}

export interface Composition {
  roundId: string;
  quorum: number;
  canOpen: boolean;
  windowOpen: boolean;
  slots: {
    role: Role;
    assignment: { id: string; summonsId: string; pollWorker: Named; status: Status } | null;
    attendance: unknown;
    absence: unknown;
  }[];
  reserves: { id: string; pollWorker: Named; role: Role }[];
}

export interface Certificate {
  id: string;
  kind: Kind;
  issuedAt: string;
  pollWorker: Named;
}

export interface Report {
  attendanceCount: number;
  expectedCount: number;
  attendanceRate: number | null;
  absences: {
    id: string;
    pollWorker: Named;
    pollingSection: { number: number };
    markedAt: string;
  }[];
  certificates: Certificate[];
}

export interface Printable {
  title: string;
  body: string;
}

const base = manifest.route;
const summons = (id: string) => `${base}/summons/${encodeURIComponent(id)}`;
const section = (id: string) => `${base}/sections/${encodeURIComponent(id)}`;

export const api = {
  references: () => apiClient.get<References>(`${base}/references`),
  workers: () => apiClient.get<{ items: Worker[] }>(base),
  worker: (input: WorkerDraft) => apiClient.post<Worker>(base, input),
  summons: () => apiClient.get<{ items: Summons[] }>(`${base}/summons`),
  summon: (input: SummonsDraft) => apiClient.post<Summons>(`${base}/summons`, input),
  confirm: (id: string) => apiClient.post<Summons>(`${summons(id)}/confirm`, {}),
  send: (id: string, externalDelivered: boolean) =>
    apiClient.post<Summons>(`${summons(id)}/send`, { externalDelivered }),
  dispense: (id: string, input: Decision) => apiClient.post<Summons>(`${summons(id)}/dispense`, input),
  letter: (id: string) => apiClient.get<Printable>(`${summons(id)}/letter`),
  notice: (electionId: string, electoralZoneId: string) =>
    apiClient.get<Printable>(`${base}/summons/notice`, { query: { electionId, electoralZoneId } }),
  trainings: () => apiClient.get<{ items: Training[] }>(`${base}/trainings`),
  training: (input: TrainingDraft) => apiClient.post<Training>(`${base}/trainings/record`, input),
  composition: (id: string, roundId: string) =>
    apiClient.get<Composition>(`${section(id)}/composition`, { query: { roundId } }),
  checkin: (id: string, roundId: string, assignmentId: string, signature: string) =>
    apiClient.post(`${section(id)}/checkin`, { roundId, assignmentId, signature }),
  absence: (id: string, roundId: string, assignmentId: string) =>
    apiClient.post(`${section(id)}/absence`, { roundId, assignmentId }),
  activate: (id: string, roundId: string, summonsId: string) =>
    apiClient.post(`${section(id)}/reserve`, { roundId, summonsId }),
  report: (electionId: string, roundId: string) =>
    apiClient.get<Report>(`${base}/report`, { query: { electionId, roundId } }),
  issue: (summonsId: string, kind: Kind, roundId?: string) =>
    apiClient.post<Printable & { id: string }>(`${base}/certificates`, { summonsId, kind, roundId }),
  certificate: (id: string) => apiClient.get<Printable>(`${base}/certificates/${encodeURIComponent(id)}`),
};

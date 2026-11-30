/**
 * Contratos e regras puras do domínio de contingência, suprimentos críticos e
 * urnas de reserva.
 *
 * O lifecycle, o SLA, o cálculo de saldo e a derivação de ações são funções
 * puras: o servidor aplica, o cliente exibe e os testes verificam a mesma
 * regra. Nenhuma função aqui acessa banco ou depende de relógio implícito.
 */

export type ContingencyFailureType =
  | "POWER"
  | "HARDWARE"
  | "SEAL"
  | "SUPPLY"
  | "SOFTWARE"
  | "OTHER";

export type ContingencySeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type ContingencyStatus =
  | "OPEN"
  | "TRIAGED"
  | "DISPATCHED"
  | "SWAPPED"
  | "RESTORED"
  | "CLOSED"
  | "CANCELLED";

export type ContingencyDecision =
  | "REPLACE_URNA"
  | "RESUPPLY"
  | "REPAIR_IN_PLACE"
  | "OTHER";

export type CriticalSupplyMovementKind = "IN" | "OUT" | "ADJUSTMENT";

export type ContingencyUrgency = "ON_TRACK" | "DUE_SOON" | "OVERDUE" | "COMPLETED";

export type ContingencyAction =
  | "edit"
  | "triage"
  | "dispatch"
  | "swap"
  | "restore"
  | "close"
  | "cancel";

export const CONTINGENCY_FAILURE_TYPES: readonly ContingencyFailureType[] = [
  "POWER",
  "HARDWARE",
  "SEAL",
  "SUPPLY",
  "SOFTWARE",
  "OTHER",
];

export const CONTINGENCY_SEVERITIES: readonly ContingencySeverity[] = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
];

export const CONTINGENCY_STATUSES: readonly ContingencyStatus[] = [
  "OPEN",
  "TRIAGED",
  "DISPATCHED",
  "SWAPPED",
  "RESTORED",
  "CLOSED",
  "CANCELLED",
];

export const CONTINGENCY_DECISIONS: readonly ContingencyDecision[] = [
  "REPLACE_URNA",
  "RESUPPLY",
  "REPAIR_IN_PLACE",
  "OTHER",
];

export const CRITICAL_SUPPLY_MOVEMENT_KINDS: readonly CriticalSupplyMovementKind[] = [
  "IN",
  "OUT",
  "ADJUSTMENT",
];

export const CONTINGENCY_FAILURE_TYPE_LABELS: Record<ContingencyFailureType, string> = {
  POWER: "Energia",
  HARDWARE: "Hardware",
  SEAL: "Lacre",
  SUPPLY: "Suprimento",
  SOFTWARE: "Software",
  OTHER: "Outro",
};

export const CONTINGENCY_SEVERITY_LABELS: Record<ContingencySeverity, string> = {
  LOW: "Baixa",
  MEDIUM: "Média",
  HIGH: "Alta",
  CRITICAL: "Crítica",
};

export const CONTINGENCY_STATUS_LABELS: Record<ContingencyStatus, string> = {
  OPEN: "Aberto",
  TRIAGED: "Triado",
  DISPATCHED: "Despachado",
  SWAPPED: "Urna trocada",
  RESTORED: "Votação restabelecida",
  CLOSED: "Encerrado",
  CANCELLED: "Cancelado",
};

export const CONTINGENCY_DECISION_LABELS: Record<ContingencyDecision, string> = {
  REPLACE_URNA: "Substituir urna",
  RESUPPLY: "Repor suprimento",
  REPAIR_IN_PLACE: "Reparo local",
  OTHER: "Outra decisão",
};

export const CRITICAL_SUPPLY_MOVEMENT_LABELS: Record<CriticalSupplyMovementKind, string> = {
  IN: "Entrada",
  OUT: "Saída",
  ADJUSTMENT: "Ajuste",
};

/** SLA em minutos contado a partir de `reportedAt`. */
export const CONTINGENCY_SLA_MINUTES: Record<ContingencySeverity, number> = {
  CRITICAL: 30,
  HIGH: 60,
  MEDIUM: 120,
  LOW: 240,
};

/** Status terminais: nenhuma transição parte deles. */
export const CONTINGENCY_TERMINAL_STATUSES: readonly ContingencyStatus[] = [
  "CLOSED",
  "CANCELLED",
];

/** Status que ainda consomem atenção operacional. */
export const CONTINGENCY_OPEN_STATUSES: readonly ContingencyStatus[] = [
  "OPEN",
  "TRIAGED",
  "DISPATCHED",
  "SWAPPED",
  "RESTORED",
];

/** Tabela normativa de transições. */
export const CONTINGENCY_TRANSITIONS: Record<
  ContingencyStatus,
  readonly ContingencyStatus[]
> = {
  OPEN: ["TRIAGED", "CANCELLED"],
  TRIAGED: ["DISPATCHED", "CANCELLED"],
  DISPATCHED: ["SWAPPED", "RESTORED", "CANCELLED"],
  SWAPPED: ["RESTORED", "CANCELLED"],
  RESTORED: ["CLOSED", "CANCELLED"],
  CLOSED: [],
  CANCELLED: [],
};

export function canTransitionContingency(
  from: ContingencyStatus,
  to: ContingencyStatus,
): boolean {
  return CONTINGENCY_TRANSITIONS[from].includes(to);
}

export function isTerminalContingencyStatus(status: ContingencyStatus): boolean {
  return CONTINGENCY_TERMINAL_STATUSES.includes(status);
}

export function isOpenContingencyStatus(status: ContingencyStatus): boolean {
  return CONTINGENCY_OPEN_STATUSES.includes(status);
}

export function contingencySlaMinutes(severity: ContingencySeverity): number {
  return CONTINGENCY_SLA_MINUTES[severity];
}

export function contingencySlaDeadline(
  reportedAt: Date,
  severity: ContingencySeverity,
): Date {
  return new Date(reportedAt.getTime() + contingencySlaMinutes(severity) * 60_000);
}

export function contingencyCode(year: number, sequence: number): string {
  return `CT-${year}-${String(sequence).padStart(4, "0")}`;
}

export interface ContingencyUrgencyInput {
  status: ContingencyStatus;
  slaDeadline: Date | string | null;
  now: Date;
}

/**
 * Urgência exibida na fila. Status terminal sempre vira `COMPLETED`; sem
 * deadline, a urgência é `ON_TRACK` e a ausência não é mascarada como atraso.
 */
export function deriveContingencyUrgency({
  status,
  slaDeadline,
  now,
}: ContingencyUrgencyInput): ContingencyUrgency {
  if (isTerminalContingencyStatus(status)) return "COMPLETED";
  if (!slaDeadline) return "ON_TRACK";
  const deadline =
    slaDeadline instanceof Date ? slaDeadline : new Date(slaDeadline);
  if (Number.isNaN(deadline.getTime())) return "ON_TRACK";
  const remainingMinutes = (deadline.getTime() - now.getTime()) / 60_000;
  if (remainingMinutes <= 0) return "OVERDUE";
  if (remainingMinutes <= 30) return "DUE_SOON";
  return "ON_TRACK";
}

/** MTTR em minutos entre abertura e restabelecimento; `null` se incompleto. */
export function contingencyMttrMinutes(input: {
  reportedAt: Date | string;
  restoredAt: Date | string | null;
}): number | null {
  if (!input.restoredAt) return null;
  const reported =
    input.reportedAt instanceof Date
      ? input.reportedAt
      : new Date(input.reportedAt);
  const restored =
    input.restoredAt instanceof Date
      ? input.restoredAt
      : new Date(input.restoredAt);
  if (Number.isNaN(reported.getTime()) || Number.isNaN(restored.getTime())) {
    return null;
  }
  return Math.max(0, Math.round((restored.getTime() - reported.getTime()) / 60_000));
}

/**
 * Chave canônica de escopo de estoque. Evita `NULL` distinto em índice único do
 * PostgreSQL e mantém a mesma regra no servidor e no cliente.
 */
export function supplyScopeKey(input: {
  electoralZoneId?: string | null;
  pollingPlaceId?: string | null;
}): string {
  if (input.pollingPlaceId) return `PLACE:${input.pollingPlaceId}`;
  if (input.electoralZoneId) return `ZONE:${input.electoralZoneId}`;
  return "GLOBAL";
}

/**
 * Calcula o saldo após um movimento.
 *
 * `IN` soma, `OUT` subtrai e `ADJUSTMENT` define o saldo absoluto. A função não
 * lança: o chamador decide como reportar saldo negativo, mas o valor retornado
 * permite validar antes de persistir.
 */
export function supplyBalanceAfter(input: {
  kind: CriticalSupplyMovementKind;
  quantity: number;
  currentQuantity: number;
}): number {
  const quantity = Math.trunc(input.quantity);
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new RangeError("A quantidade do movimento não pode ser negativa.");
  }
  if (input.kind === "IN") return input.currentQuantity + quantity;
  if (input.kind === "OUT") return input.currentQuantity - quantity;
  return quantity;
}

export interface ContingencyActionInput {
  status: ContingencyStatus;
  permissions: readonly string[];
}

const ACTION_PERMISSIONS: Record<ContingencyAction, string> = {
  edit: "contingency.create",
  triage: "contingency.triage",
  dispatch: "contingency.dispatch",
  swap: "contingency.dispatch",
  restore: "contingency.close",
  close: "contingency.close",
  cancel: "contingency.close",
};

const ACTION_TRANSITIONS: Record<ContingencyAction, readonly ContingencyStatus[]> = {
  edit: ["OPEN", "TRIAGED"],
  triage: ["OPEN"],
  dispatch: ["TRIAGED"],
  swap: ["DISPATCHED"],
  restore: ["DISPATCHED", "SWAPPED"],
  close: ["RESTORED"],
  cancel: ["OPEN", "TRIAGED", "DISPATCHED", "SWAPPED", "RESTORED"],
};

/**
 * Ações disponíveis para o ator. O servidor usa a mesma função para validar a
 * intenção, mas a autorização final continua sendo verificada no backend.
 */
export function availableContingencyActions({
  status,
  permissions,
}: ContingencyActionInput): ContingencyAction[] {
  return (Object.keys(ACTION_PERMISSIONS) as ContingencyAction[]).filter(
    (action) =>
      ACTION_TRANSITIONS[action].includes(status) &&
      permissions.includes(ACTION_PERMISSIONS[action]),
  );
}

export function canPerformContingencyAction(
  action: ContingencyAction,
  status: ContingencyStatus,
  permissions: readonly string[],
): boolean {
  return (
    ACTION_TRANSITIONS[action].includes(status) &&
    permissions.includes(ACTION_PERMISSIONS[action])
  );
}

/** Soma movimentos de suprimento por tipo, sem inferir saldo. */
export function summarizeSupplyMovements(
  movements: ReadonlyArray<{ kind: CriticalSupplyMovementKind; quantity: number }>,
): { inbound: number; outbound: number; adjustments: number } {
  return movements.reduce(
    (totals, movement) => {
      if (movement.kind === "IN") totals.inbound += movement.quantity;
      if (movement.kind === "OUT") totals.outbound += movement.quantity;
      if (movement.kind === "ADJUSTMENT") totals.adjustments += 1;
      return totals;
    },
    { inbound: 0, outbound: 0, adjustments: 0 },
  );
}

export function isCriticalStockLow(input: {
  quantity: number;
  minimumQuantity: number;
}): boolean {
  return input.minimumQuantity > 0 && input.quantity <= input.minimumQuantity;
}

export function validateSwapAssets(input: {
  fromAssetId: string;
  toAssetId: string;
}): string | null {
  if (!input.fromAssetId.trim() || !input.toAssetId.trim()) {
    return "Informe a urna titular e a urna substituta.";
  }
  if (input.fromAssetId === input.toAssetId) {
    return "A urna titular e a urna substituta devem ser diferentes.";
  }
  return null;
}

export function validateSealNumbers(input: {
  brokenSealNumber: string;
  newSealNumber: string;
}): string | null {
  const broken = input.brokenSealNumber.trim();
  const next = input.newSealNumber.trim();
  if (!broken || !next) return "Informe o lacre rompido e o novo lacre.";
  if (broken === next) return "O novo lacre deve ser diferente do lacre rompido.";
  return null;
}

import type {
  ContingencyAction,
  ContingencyDecision,
  ContingencyFailureType,
  ContingencySeverity,
  ContingencyStatus,
  ContingencyUrgency,
  CriticalSupplyMovementKind,
} from "@eops/shared/contingency";

export type {
  ContingencyAction,
  ContingencyDecision,
  ContingencyFailureType,
  ContingencySeverity,
  ContingencyStatus,
  ContingencyUrgency,
  CriticalSupplyMovementKind,
};

export interface ContingencyUserSummary {
  id: string;
  name: string;
  email: string;
}

export interface ContingencyElectionSummary {
  id: string;
  name: string;
  year: number;
}

export interface ContingencyZoneSummary {
  id: string;
  number: number;
  name: string;
  municipality: string;
  state: string;
}

export interface ContingencyPlaceSummary {
  id: string;
  name: string;
  district: string;
  city: string;
  state: string;
}

export interface ContingencySectionSummary {
  id: string;
  number: number;
  registeredVoters: number;
}

export interface ContingencyIncidentSummary {
  id: string;
  code: string;
  title: string;
  severity: string;
  status: string;
}

export interface ReserveUrnaSummary {
  id: string;
  assetTag: string;
  name: string;
  serialNumber?: string | null;
  condition: string;
  status: string;
  electoralZoneId?: string | null;
  pollingPlaceId?: string | null;
}

export interface ReserveUrnaAllocationRecord {
  id: string;
  assetId: string;
  reservedById: string;
  reservedBy?: ContingencyUserSummary | null;
  allocatedAt: string;
  releasedAt?: string | null;
  releaseReason?: string | null;
  asset?: ReserveUrnaSummary | null;
}

export interface UrnaSwapRecord {
  id: string;
  fromAssetId: string;
  toAssetId: string;
  fromSerialNumber?: string | null;
  toSerialNumber?: string | null;
  fromAsset?: ReserveUrnaSummary | null;
  toAsset?: ReserveUrnaSummary | null;
  brokenSealNumber: string;
  newSealNumber: string;
  mrTransferred: boolean;
  mrTransferNotes?: string | null;
  performedById: string;
  performedBy?: ContingencyUserSummary | null;
  performedAt: string;
}

export interface ContingencyActSigner {
  name: string;
  role: string;
  acceptedAt: string;
}

export interface ContingencyActRecord {
  id: string;
  summary: string;
  decisions: string;
  signers: ContingencyActSigner[];
  closedById: string;
  closedBy?: ContingencyUserSummary | null;
  closedAt: string;
  createdAt: string;
}

export interface CriticalSupplySummary {
  id: string;
  key: string;
  name: string;
  unit: string;
  active: boolean;
}

export interface CriticalSupplyMovementRecord {
  id: string;
  supplyId: string;
  supply?: CriticalSupplySummary | null;
  stockId?: string | null;
  callId?: string | null;
  kind: CriticalSupplyMovementKind;
  quantity: number;
  balanceAfter: number;
  reason: string;
  actorId: string;
  actor?: ContingencyUserSummary | null;
  createdAt: string;
}

export interface ContingencyCallRecord {
  id: string;
  code: string;
  electionId: string;
  electoralZoneId: string;
  pollingPlaceId: string;
  pollingSectionId: string;
  incidentId?: string | null;
  failureType: ContingencyFailureType;
  severity: ContingencySeverity;
  status: ContingencyStatus;
  decision?: ContingencyDecision | null;
  description: string;
  triageNotes?: string | null;
  dispatchNotes?: string | null;
  reportedById?: string | null;
  reportedBy?: ContingencyUserSummary | null;
  reportedAt: string;
  triagedById?: string | null;
  triagedBy?: ContingencyUserSummary | null;
  triagedAt?: string | null;
  dispatchedAt?: string | null;
  swappedAt?: string | null;
  restoredById?: string | null;
  restoredBy?: ContingencyUserSummary | null;
  restoredAt?: string | null;
  restorationNotes?: string | null;
  closedById?: string | null;
  closedBy?: ContingencyUserSummary | null;
  closedAt?: string | null;
  cancelledById?: string | null;
  cancelledBy?: ContingencyUserSummary | null;
  cancelledAt?: string | null;
  cancellationReason?: string | null;
  slaDeadline?: string | null;
  createdAt: string;
  updatedAt: string;
  urgency: ContingencyUrgency;
  mttrMinutes: number | null;
  election?: ContingencyElectionSummary | null;
  electoralZone?: ContingencyZoneSummary | null;
  pollingPlace?: ContingencyPlaceSummary | null;
  pollingSection?: ContingencySectionSummary | null;
  incident?: ContingencyIncidentSummary | null;
  allocations: ReserveUrnaAllocationRecord[];
  swaps: UrnaSwapRecord[];
  supplyMovements: CriticalSupplyMovementRecord[];
  act?: ContingencyActRecord | null;
  availableActions: ContingencyAction[];
}

export interface ContingencyCallListItem {
  id: string;
  code: string;
  failureType: ContingencyFailureType;
  severity: ContingencySeverity;
  status: ContingencyStatus;
  decision?: ContingencyDecision | null;
  reportedAt: string;
  slaDeadline?: string | null;
  urgency: ContingencyUrgency;
  pollingSectionNumber?: number | null;
  pollingPlaceName?: string | null;
  electoralZoneName?: string | null;
  electionName?: string | null;
  reserveAssetTag?: string | null;
  availableActions: ContingencyAction[];
}

export interface PagedContingencyCalls {
  items: ContingencyCallListItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export type ContingencyCallDetail = ContingencyCallRecord;

export interface ContingencyCountByKey {
  key: string;
  label: string;
  count: number;
}

export interface ContingencyDashboard {
  generatedAt: string;
  totals: {
    open: number;
    triaged: number;
    dispatched: number;
    swapped: number;
    restored: number;
    closed: number;
    cancelled: number;
    overdueSla: number;
    criticalOpen: number;
    interruptedSections: number;
    closedToday: number;
  };
  averageMttrMinutes: number | null;
  bySeverity: ContingencyCountByKey[];
  byFailureType: ContingencyCountByKey[];
  byZone: ContingencyCountByKey[];
  lowStock: CriticalSupplyStockRecord[];
  reservesAvailable: number;
  recentCalls: ContingencyCallListItem[];
}

export interface CriticalSupplyStockRecord {
  id: string;
  supplyId: string;
  supply?: CriticalSupplySummary | null;
  scopeKey: string;
  electoralZoneId?: string | null;
  pollingPlaceId?: string | null;
  electoralZone?: ContingencyZoneSummary | null;
  pollingPlace?: ContingencyPlaceSummary | null;
  quantity: number;
  minimumQuantity: number;
  low: boolean;
  updatedAt: string;
}

export interface CriticalSupplyRecord extends CriticalSupplySummary {
  stocks: CriticalSupplyStockRecord[];
  movements: CriticalSupplyMovementRecord[];
  totalQuantity: number;
  lowStockCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ReserveUrnaRecord extends ReserveUrnaSummary {
  electoralZone?: ContingencyZoneSummary | null;
  pollingPlace?: ContingencyPlaceSummary | null;
  allocatedCallId?: string | null;
  allocatedCallCode?: string | null;
}

export interface ContingencyReferences {
  elections: ContingencyElectionSummary[];
  zones: ContingencyZoneSummary[];
  pollingPlaces: ContingencyPlaceSummary[];
  pollingSections: Array<
    ContingencySectionSummary & {
      pollingPlaceId: string;
      pollingPlaceName: string;
      electoralZoneId: string;
      electoralZoneName: string;
      electionId: string;
    }
  >;
  incidents: ContingencyIncidentSummary[];
  urns: ReserveUrnaSummary[];
  supplies: CriticalSupplySummary[];
}

export interface CreateContingencyCallInput {
  electionId: string;
  pollingSectionId: string;
  failureType: ContingencyFailureType;
  severity: ContingencySeverity;
  description: string;
  incidentId?: string;
  reportedAt?: string;
}

export interface UpdateContingencyCallInput {
  description?: string;
  failureType?: ContingencyFailureType;
  severity?: ContingencySeverity;
  incidentId?: string | null;
}

export interface TriageContingencyCallInput {
  decision: ContingencyDecision;
  notes?: string;
}

export interface DispatchSupplyInput {
  supplyId: string;
  quantity: number;
  scopeKey?: string;
  electoralZoneId?: string;
  pollingPlaceId?: string;
}

export interface DispatchContingencyCallInput {
  assetId?: string;
  supplies?: DispatchSupplyInput[];
  notes?: string;
}

export interface SwapUrnaInput {
  fromAssetId: string;
  toAssetId: string;
  brokenSealNumber: string;
  newSealNumber: string;
  mrTransferred: boolean;
  mrTransferNotes?: string;
}

export interface RestoreContingencyCallInput {
  confirmed: boolean;
  notes: string;
}

export interface CloseContingencyCallInput {
  summary: string;
  decisions: string;
  signers: Array<{
    name: string;
    role: string;
  }>;
}

export interface CancelContingencyCallInput {
  reason: string;
}

export interface CreateCriticalSupplyInput {
  key: string;
  name: string;
  unit: string;
}

export interface UpdateCriticalSupplyInput {
  name?: string;
  unit?: string;
  active?: boolean;
}

export interface UpsertCriticalSupplyStockInput {
  quantity: number;
  minimumQuantity: number;
  electoralZoneId?: string;
  pollingPlaceId?: string;
}

export interface RecordCriticalSupplyMovementInput {
  kind: CriticalSupplyMovementKind;
  quantity: number;
  reason: string;
  electoralZoneId?: string;
  pollingPlaceId?: string;
  callId?: string;
}

export interface ContingencyCallQuery {
  search?: string;
  electionId?: string;
  electoralZoneId?: string;
  pollingPlaceId?: string;
  pollingSectionId?: string;
  status?: ContingencyStatus;
  severity?: ContingencySeverity;
  failureType?: ContingencyFailureType;
  overdue?: boolean;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export interface SupplyQuery {
  search?: string;
  active?: boolean;
}

export interface ReserveQuery {
  electionId?: string;
  electoralZoneId?: string;
  pollingPlaceId?: string;
}

export interface ReferencesQuery {
  electionId?: string;
  electoralZoneId?: string;
  pollingPlaceId?: string;
}

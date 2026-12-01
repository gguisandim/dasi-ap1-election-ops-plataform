import { apiClient } from "@eops/api-client";
import type { CurrentUser } from "@eops/shared/auth";
import type {
  CancelContingencyCallInput,
  CloseContingencyCallInput,
  ContingencyCallDetail,
  ContingencyCallQuery,
  ContingencyDashboard,
  ContingencyReferences,
  CreateContingencyCallInput,
  CreateCriticalSupplyInput,
  CriticalSupplyMovementRecord,
  CriticalSupplyRecord,
  CriticalSupplyStockRecord,
  DispatchContingencyCallInput,
  PagedContingencyCalls,
  RecordCriticalSupplyMovementInput,
  ReferencesQuery,
  ReserveQuery,
  ReserveUrnaRecord,
  RestoreContingencyCallInput,
  SupplyQuery,
  SwapUrnaInput,
  TriageContingencyCallInput,
  UpdateContingencyCallInput,
  UpdateCriticalSupplyInput,
  UpsertCriticalSupplyStockInput,
} from "../types";

export const base = "/contingency-supplies";

const call = (id: string) => `${base}/calls/${encodeURIComponent(id)}`;
const supply = (id: string) => `${base}/supplies/${encodeURIComponent(id)}`;

interface CallActionInputs {
  triage: TriageContingencyCallInput;
  dispatch: DispatchContingencyCallInput;
  swap: SwapUrnaInput;
  restore: RestoreContingencyCallInput & { confirmed: true };
  close: CloseContingencyCallInput;
  cancel: CancelContingencyCallInput;
}

export const service = {
  currentUser: () => apiClient.get<CurrentUser>("/auth/me"),
  dashboard: (
    query: Pick<ContingencyCallQuery, "electionId" | "electoralZoneId"> = {},
  ) => apiClient.get<ContingencyDashboard>(`${base}/dashboard`, { query }),
  references: (query: ReferencesQuery = {}) =>
    apiClient.get<ContingencyReferences>(`${base}/references`, { query }),
  calls: (query: ContingencyCallQuery) =>
    apiClient.get<PagedContingencyCalls>(`${base}/calls`, { query }),
  call: (id: string) => apiClient.get<ContingencyCallDetail>(call(id)),
  create: (input: CreateContingencyCallInput) =>
    apiClient.post<ContingencyCallDetail, CreateContingencyCallInput>(
      `${base}/calls`,
      input,
    ),
  edit: (id: string, input: UpdateContingencyCallInput) =>
    apiClient.patch<ContingencyCallDetail, UpdateContingencyCallInput>(
      call(id),
      input,
    ),
  action: <Action extends keyof CallActionInputs>(
    id: string,
    action: Action,
    input: CallActionInputs[Action],
  ) =>
    apiClient.post<ContingencyCallDetail, CallActionInputs[Action]>(
      `${call(id)}/${action}`,
      input,
    ),
  supplies: (query: SupplyQuery = {}) =>
    apiClient.get<CriticalSupplyRecord[]>(`${base}/supplies`, { query }),
  createSupply: (input: CreateCriticalSupplyInput) =>
    apiClient.post<CriticalSupplyRecord, CreateCriticalSupplyInput>(
      `${base}/supplies`,
      input,
    ),
  editSupply: (id: string, input: UpdateCriticalSupplyInput) =>
    apiClient.patch<CriticalSupplyRecord, UpdateCriticalSupplyInput>(
      supply(id),
      input,
    ),
  stock: (id: string, input: UpsertCriticalSupplyStockInput) =>
    apiClient.post<CriticalSupplyStockRecord, UpsertCriticalSupplyStockInput>(
      `${supply(id)}/stock`,
      input,
    ),
  movement: (id: string, input: RecordCriticalSupplyMovementInput) =>
    apiClient.post<
      CriticalSupplyMovementRecord,
      RecordCriticalSupplyMovementInput
    >(`${supply(id)}/movements`, input),
  reserves: (query: ReserveQuery = {}) =>
    apiClient.get<ReserveUrnaRecord[]>(`${base}/reserves`, { query }),
};

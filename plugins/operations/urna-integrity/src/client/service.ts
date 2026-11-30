import { apiClient } from "@eops/api-client";
import type {
  MockBallotBatchItem,
  UrnaHashVerificationItem,
  UrnaIntegrityDashboardStats,
  UrnaIntegritySessionItem,
  UrnaSealingDigestItem,
} from "../types";

export interface DashboardResponse {
  stats: UrnaIntegrityDashboardStats;
  recentSessions: UrnaIntegritySessionItem[];
}

export interface SessionDetailsResponse extends UrnaIntegritySessionItem {
  ballotBatches: MockBallotBatchItem[];
  hashVerifications: UrnaHashVerificationItem[];
  findings: Array<{
    id: string;
    severity: "INFO" | "WARNING" | "CRITICAL";
    title: string;
    description: string;
    loggedAt: string;
    loggedBy: string;
    resolved: boolean;
  }>;
}

export const urnaIntegrityApi = {
  async getDashboard(electionId?: string): Promise<DashboardResponse> {
    const q = electionId ? `?electionId=${encodeURIComponent(electionId)}` : "";
    const res = await apiClient.get<DashboardResponse>(`/urna-integrity/dashboard${q}`);
    return res.data;
  },

  async listSessions(params: {
    electionId?: string;
    electoralZoneId?: string;
    status?: string;
    modality?: string;
  } = {}): Promise<UrnaIntegritySessionItem[]> {
    const query = new URLSearchParams();
    if (params.electionId) query.set("electionId", params.electionId);
    if (params.electoralZoneId) query.set("electoralZoneId", params.electoralZoneId);
    if (params.status) query.set("status", params.status);
    if (params.modality) query.set("modality", params.modality);

    const suffix = query.toString() ? `?${query.toString()}` : "";
    const res = await apiClient.get<UrnaIntegritySessionItem[]>(`/urna-integrity/sessions${suffix}`);
    return res.data;
  },

  async getSession(id: string): Promise<SessionDetailsResponse> {
    const res = await apiClient.get<SessionDetailsResponse>(`/urna-integrity/sessions/${encodeURIComponent(id)}`);
    return res.data;
  },

  async createSession(data: {
    electionId: string;
    electoralZoneId: string;
    pollingSectionId: string;
    urnaSerialNumber: string;
    modality?: "PARALLEL_VOTING" | "SECTION_BIOMETRIC";
    scheduledDate: string;
    operatorName: string;
    auditorName: string;
    auditorEntity?: string;
  }): Promise<UrnaIntegritySessionItem> {
    const res = await apiClient.post<UrnaIntegritySessionItem>("/urna-integrity/sessions", data);
    return res.data;
  },

  async updateSession(
    id: string,
    data: {
      status?: string;
      zeresimaVerified?: boolean;
      concludingRemarks?: string;
    },
  ): Promise<UrnaIntegritySessionItem> {
    const res = await apiClient.patch<UrnaIntegritySessionItem>(
      `/urna-integrity/sessions/${encodeURIComponent(id)}`,
      data,
    );
    return res.data;
  },

  async addBatch(
    sessionId: string,
    data: {
      batchNumber: number;
      originParty?: string;
      totalBallots: number;
      votesByOption: Record<string, number>;
    },
  ): Promise<MockBallotBatchItem> {
    const res = await apiClient.post<MockBallotBatchItem>(
      `/urna-integrity/sessions/${encodeURIComponent(sessionId)}/batches`,
      data,
    );
    return res.data;
  },

  async typeBatch(
    sessionId: string,
    batchId: string,
    typedBy: string,
  ): Promise<MockBallotBatchItem> {
    const res = await apiClient.post<MockBallotBatchItem>(
      `/urna-integrity/sessions/${encodeURIComponent(sessionId)}/batches/${encodeURIComponent(batchId)}/type`,
      { typedBy },
    );
    return res.data;
  },

  async verifyHash(
    sessionId: string,
    data: {
      softwareComponent: string;
      computedHash: string;
      digestId?: string;
      verifiedBy: string;
      notes?: string;
    },
  ): Promise<UrnaHashVerificationItem> {
    const res = await apiClient.post<UrnaHashVerificationItem>(
      `/urna-integrity/sessions/${encodeURIComponent(sessionId)}/verify-hash`,
      data,
    );
    return res.data;
  },

  async reconcileVotes(
    sessionId: string,
    computedVotes: Record<string, number>,
  ): Promise<any> {
    const res = await apiClient.post(
      `/urna-integrity/sessions/${encodeURIComponent(sessionId)}/reconcile`,
      { computedVotes },
    );
    return res.data;
  },

  async concludeSession(
    sessionId: string,
    data: {
      status: "CONCLUDED" | "INVALIDATED";
      concludingRemarks: string;
    },
  ): Promise<UrnaIntegritySessionItem> {
    const res = await apiClient.post<UrnaIntegritySessionItem>(
      `/urna-integrity/sessions/${encodeURIComponent(sessionId)}/conclude`,
      data,
    );
    return res.data;
  },

  async listSealingDigests(): Promise<UrnaSealingDigestItem[]> {
    const res = await apiClient.get<UrnaSealingDigestItem[]>("/urna-integrity/sealing-digests");
    return res.data;
  },

  async createSealingDigest(data: {
    packageVersion: string;
    softwareName: string;
    expectedHash: string;
    ceremonyDate: string;
    sealedBy: string;
    certificateInfo?: string;
  }): Promise<UrnaSealingDigestItem> {
    const res = await apiClient.post<UrnaSealingDigestItem>("/urna-integrity/sealing-digests", data);
    return res.data;
  },
};

export interface UrnaIntegritySessionItem {
  id: string;
  code: string;
  electionId: string;
  electoralZoneId: string;
  pollingSectionId: string;
  urnaSerialNumber: string;
  modality: "PARALLEL_VOTING" | "SECTION_BIOMETRIC";
  status: "SCHEDULED" | "PREPARATION" | "VOTING" | "RECONCILING" | "CONCLUDED" | "INVALIDATED";
  scheduledDate: string;
  zeresimaVerified: boolean;
  operatorName: string;
  auditorName: string;
  auditorEntity?: string | null;
  startedAt?: string | null;
  concludedAt?: string | null;
  totalExpectedVotes: number;
  totalComputedVotes: number;
  discrepancyCount: number;
  concludingRemarks?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MockBallotBatchItem {
  id: string;
  sessionId: string;
  batchNumber: number;
  originParty?: string | null;
  totalBallots: number;
  votesByOption: Record<string, number>;
  isTyped: boolean;
  typedAt?: string | null;
  typedBy?: string | null;
  createdAt: string;
}

export interface UrnaHashVerificationItem {
  id: string;
  sessionId: string;
  digestId?: string | null;
  softwareComponent: string;
  computedHash: string;
  expectedHash: string;
  status: "MATCH" | "MISMATCH";
  verifiedAt: string;
  verifiedBy: string;
  notes?: string | null;
}

export interface UrnaIntegrityFindingItem {
  id: string;
  sessionId: string;
  severity: "INFO" | "WARNING" | "CRITICAL";
  title: string;
  description: string;
  loggedAt: string;
  loggedBy: string;
  resolved: boolean;
  resolution?: string | null;
}

export interface UrnaSealingDigestItem {
  id: string;
  packageVersion: string;
  softwareName: string;
  expectedHash: string;
  ceremonyDate: string;
  sealedBy: string;
  certificateInfo?: string | null;
  createdAt: string;
}

export interface UrnaIntegrityDashboardStats {
  totalSessions: number;
  parallelVotingCount: number;
  sectionBiometricCount: number;
  concludedCount: number;
  discrepancyCount: number;
  verifiedHashesCount: number;
  hashMismatchCount: number;
}

export type UrnaIntegrityModality = "PARALLEL_VOTING" | "SECTION_BIOMETRIC";

export type UrnaIntegrityStatus =
  | "SCHEDULED"
  | "PREPARATION"
  | "VOTING"
  | "RECONCILING"
  | "CONCLUDED"
  | "INVALIDATED";

export type UrnaHashVerificationStatus = "MATCH" | "MISMATCH";

export type UrnaFindingSeverity = "INFO" | "WARNING" | "CRITICAL";

export interface VotesByOption {
  [candidateOrOption: string]: number;
}

export interface ReconciliationDiscrepancy {
  candidateOrOption: string;
  expectedVotes: number;
  computedVotes: number;
  difference: number;
}

export interface ReconciliationResult {
  isConsistent: boolean;
  totalExpectedVotes: number;
  totalComputedVotes: number;
  discrepancyCount: number;
  discrepancies: ReconciliationDiscrepancy[];
}

/**
 * Reconcilia os votos esperados das cédulas de teste contra os votos computados pelo Boletim de Urna (BU).
 */
export function reconcileUrnaVotes(
  expectedBatches: Array<{ votesByOption: Record<string, number> }>,
  computedVotes: Record<string, number>,
): ReconciliationResult {
  const aggregatedExpected: Record<string, number> = {};

  for (const batch of expectedBatches) {
    for (const [option, count] of Object.entries(batch.votesByOption || {})) {
      aggregatedExpected[option] = (aggregatedExpected[option] || 0) + (Number(count) || 0);
    }
  }

  const allOptions = new Set([
    ...Object.keys(aggregatedExpected),
    ...Object.keys(computedVotes || {}),
  ]);

  const discrepancies: ReconciliationDiscrepancy[] = [];
  let totalExpectedVotes = 0;
  let totalComputedVotes = 0;
  let discrepancyCount = 0;

  for (const option of allOptions) {
    const exp = aggregatedExpected[option] || 0;
    const comp = Number(computedVotes[option]) || 0;
    totalExpectedVotes += exp;
    totalComputedVotes += comp;

    const diff = Math.abs(exp - comp);
    if (diff !== 0) {
      discrepancyCount += diff;
      discrepancies.push({
        candidateOrOption: option,
        expectedVotes: exp,
        computedVotes: comp,
        difference: comp - exp,
      });
    }
  }

  return {
    isConsistent: discrepancyCount === 0,
    totalExpectedVotes,
    totalComputedVotes,
    discrepancyCount,
    discrepancies,
  };
}

/**
 * Valida a integridade do hash SHA-512 comparando o digest calculado na urna com o hash oficial da cerimônia.
 */
export function verifySha512Hash(computedHash: string, officialExpectedHash: string): UrnaHashVerificationStatus {
  if (!computedHash || !officialExpectedHash) return "MISMATCH";
  return computedHash.trim().toLowerCase() === officialExpectedHash.trim().toLowerCase()
    ? "MATCH"
    : "MISMATCH";
}

/**
 * Gera código formal da sessão de auditoria. Ex: AUD-2026-0012
 */
export function generateAuditSessionCode(year: number, sequenceNumber: number): string {
  return `AUD-${year}-${String(sequenceNumber).padStart(4, "0")}`;
}

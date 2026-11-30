import { describe, expect, it } from "vitest";
import {
  availableContingencyActions,
  canTransitionContingency,
  contingencyMttrMinutes,
  contingencySlaDeadline,
  deriveContingencyUrgency,
  supplyBalanceAfter,
  supplyScopeKey,
  validateSealNumbers,
  validateSwapAssets,
  type ContingencyStatus,
} from "./contingency";

describe("regras de contingência", () => {
  const transitions: Array<[ContingencyStatus, ContingencyStatus[]]> = [
    ["OPEN", ["TRIAGED", "CANCELLED"]],
    ["TRIAGED", ["DISPATCHED", "CANCELLED"]],
    ["DISPATCHED", ["SWAPPED", "RESTORED", "CANCELLED"]],
    ["SWAPPED", ["RESTORED", "CANCELLED"]],
    ["RESTORED", ["CLOSED", "CANCELLED"]],
    ["CLOSED", []],
    ["CANCELLED", []],
  ];

  it.each(transitions)("aplica a matriz de transição a partir de %s", (from, allowed) => {
    for (const [to] of transitions) {
      expect(canTransitionContingency(from, to), `${from} → ${to}`).toBe(
        allowed.includes(to),
      );
    }
  });

  const reportedAt = new Date("2026-11-30T10:00:00Z");

  it.each([
    ["CRITICAL", "2026-11-30T10:30:00.000Z"],
    ["HIGH", "2026-11-30T11:00:00.000Z"],
    ["MEDIUM", "2026-11-30T12:00:00.000Z"],
    ["LOW", "2026-11-30T14:00:00.000Z"],
  ] as const)("calcula o prazo para severidade %s", (severity, expected) => {
    expect(contingencySlaDeadline(reportedAt, severity).toISOString()).toBe(expected);
  });

  it("distingue vencimento, proximidade do prazo e encerramento", () => {
    const now = new Date("2026-11-30T10:30:00Z");
    const slaDeadline = contingencySlaDeadline(reportedAt, "CRITICAL");
    expect(deriveContingencyUrgency({ status: "OPEN", slaDeadline, now })).toBe("OVERDUE");
    expect(deriveContingencyUrgency({ status: "TRIAGED", slaDeadline, now: reportedAt })).toBe("DUE_SOON");
    expect(deriveContingencyUrgency({ status: "CANCELLED", slaDeadline, now })).toBe("COMPLETED");
    expect(contingencyMttrMinutes({ reportedAt, restoredAt: now })).toBe(30);
    expect(contingencyMttrMinutes({ reportedAt, restoredAt: null })).toBeNull();
  });

  it("combina estado e permissão nas ações do chamado", () => {
    expect(availableContingencyActions({
      status: "DISPATCHED",
      permissions: ["contingency.read", "contingency.dispatch"],
    })).toEqual(["swap"]);
    expect(availableContingencyActions({
      status: "RESTORED",
      permissions: ["contingency.close"],
    })).toEqual(["close", "cancel"]);
    expect(availableContingencyActions({
      status: "CANCELLED",
      permissions: ["contingency.close"],
    })).toEqual([]);
  });

  it("exige urnas distintas e lacres distintos preenchidos", () => {
    expect(validateSwapAssets({ fromAssetId: "urna-1", toAssetId: "urna-1" })).toBeTruthy();
    expect(validateSwapAssets({ fromAssetId: "urna-1", toAssetId: "urna-2" })).toBeNull();
    expect(validateSealNumbers({ brokenSealNumber: " ", newSealNumber: "L2" })).toBeTruthy();
    expect(validateSealNumbers({ brokenSealNumber: " L1", newSealNumber: "L1 " })).toBeTruthy();
    expect(validateSealNumbers({ brokenSealNumber: "L1", newSealNumber: "L2" })).toBeNull();
  });

  it("deriva um escopo canônico e calcula o efeito de cada movimento", () => {
    expect(supplyScopeKey({})).toBe("GLOBAL");
    expect(supplyScopeKey({ electoralZoneId: "1" })).toBe("ZONE:1");
    expect(supplyScopeKey({ electoralZoneId: "1", pollingPlaceId: "2" })).toBe("PLACE:2");
    expect(supplyBalanceAfter({ kind: "IN", currentQuantity: 5, quantity: 2 })).toBe(7);
    expect(supplyBalanceAfter({ kind: "OUT", currentQuantity: 5, quantity: 5 })).toBe(0);
    expect(supplyBalanceAfter({ kind: "OUT", currentQuantity: 5, quantity: 6 })).toBe(-1);
    expect(supplyBalanceAfter({ kind: "ADJUSTMENT", currentQuantity: 5, quantity: 2 })).toBe(2);
    expect(() => supplyBalanceAfter({ kind: "IN", currentQuantity: 5, quantity: -1 })).toThrow(RangeError);
  });
});

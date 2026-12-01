import { describe, expect, it } from "vitest";
import {
  generateAuditSessionCode,
  reconcileUrnaVotes,
  verifySha512Hash,
} from "./urna-integrity";

describe("urna-integrity shared rules", () => {
  describe("generateAuditSessionCode", () => {
    it("deve gerar código formatado com ano e zeros à esquerda", () => {
      expect(generateAuditSessionCode(2026, 1)).toBe("AUD-2026-0001");
      expect(generateAuditSessionCode(2026, 42)).toBe("AUD-2026-0042");
    });
  });

  describe("verifySha512Hash", () => {
    it("deve retornar MATCH quando os hashes forem idênticos (case-insensitive)", () => {
      const hash = "ABCDEF1234567890";
      expect(verifySha512Hash(hash, "abcdef1234567890")).toBe("MATCH");
    });

    it("deve retornar MISMATCH quando os hashes divergirem", () => {
      expect(verifySha512Hash("abc", "abd")).toBe("MISMATCH");
      expect(verifySha512Hash("", "abd")).toBe("MISMATCH");
    });
  });

  describe("reconcileUrnaVotes", () => {
    it("deve retornar consistente com zero discrepâncias quando votos batem perfeitamente", () => {
      const batches = [
        { votesByOption: { "13": 10, "22": 15, "BRANCO": 2, "NULO": 1 } },
        { votesByOption: { "13": 5, "22": 10, "BRANCO": 1, "NULO": 0 } },
      ];
      const computed = {
        "13": 15,
        "22": 25,
        "BRANCO": 3,
        "NULO": 1,
      };

      const result = reconcileUrnaVotes(batches, computed);
      expect(result.isConsistent).toBe(true);
      expect(result.discrepancyCount).toBe(0);
      expect(result.totalExpectedVotes).toBe(44);
      expect(result.totalComputedVotes).toBe(44);
      expect(result.discrepancies).toHaveLength(0);
    });

    it("deve acusar inconsistência e detalhar discrepâncias quando houver desvio", () => {
      const batches = [
        { votesByOption: { "13": 10, "22": 20 } },
      ];
      const computed = {
        "13": 9, // -1
        "22": 21, // +1
      };

      const result = reconcileUrnaVotes(batches, computed);
      expect(result.isConsistent).toBe(false);
      expect(result.discrepancyCount).toBe(2);
      expect(result.discrepancies).toHaveLength(2);
      const disc13 = result.discrepancies.find(d => d.candidateOrOption === "13");
      expect(disc13?.difference).toBe(-1);
    });
  });
});

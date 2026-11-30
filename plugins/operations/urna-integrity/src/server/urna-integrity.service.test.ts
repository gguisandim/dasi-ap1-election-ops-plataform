import { describe, expect, it, vi, beforeEach } from "vitest";
import { UrnaIntegrityService } from "./urna-integrity.service";

describe("UrnaIntegrityService", () => {
  let service: UrnaIntegrityService;
  let prismaMock: any;
  let eventBusMock: any;

  beforeEach(() => {
    prismaMock = {
      urnaIntegritySession: {
        count: vi.fn().mockResolvedValue(1),
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn(),
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn(),
        update: vi.fn(),
      },
      mockBallotBatch: {
        create: vi.fn(),
        findUnique: vi.fn(),
        findMany: vi.fn(),
        update: vi.fn(),
      },
      urnaHashVerification: {
        count: vi.fn().mockResolvedValue(0),
        create: vi.fn(),
      },
      urnaIntegrityFinding: {
        create: vi.fn(),
      },
      urnaSealingDigest: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn(),
        create: vi.fn(),
      },
    };

    eventBusMock = {
      publish: vi.fn().mockResolvedValue(undefined),
    };

    service = new UrnaIntegrityService(prismaMock, eventBusMock);
  });

  it("deve criar uma nova sessão de auditoria com código formatado e emitir evento", async () => {
    const sessionData = {
      id: "session-123",
      code: "AUD-2026-0002",
      electionId: "elec-1",
      electoralZoneId: "zone-1",
      pollingSectionId: "sec-1",
      urnaSerialNumber: "UE-12345",
      modality: "PARALLEL_VOTING" as const,
      status: "SCHEDULED" as const,
      scheduledDate: new Date("2026-11-29"),
      operatorName: "Carlos Operador",
      auditorName: "Dra. Maria Auditora",
    };

    prismaMock.urnaIntegritySession.create.mockResolvedValue(sessionData);

    const result = await service.createSession({
      electionId: "elec-1",
      electoralZoneId: "zone-1",
      pollingSectionId: "sec-1",
      urnaSerialNumber: "UE-12345",
      scheduledDate: "2026-11-29",
      operatorName: "Carlos Operador",
      auditorName: "Dra. Maria Auditora",
    }, "user-admin");

    expect(result.code).toBe("AUD-2026-0002");
    expect(prismaMock.urnaIntegritySession.create).toHaveBeenCalled();
    expect(eventBusMock.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "urna_integrity.session_scheduled",
      }),
    );
  });

  it("não deve permitir criar sessão se já houver uma ativa para a mesma urna", async () => {
    prismaMock.urnaIntegritySession.findFirst.mockResolvedValue({
      id: "sess-existente",
      code: "AUD-2026-0001",
    });

    await expect(
      service.createSession({
        electionId: "elec-1",
        electoralZoneId: "zone-1",
        pollingSectionId: "sec-1",
        urnaSerialNumber: "UE-12345",
        scheduledDate: "2026-11-29",
        operatorName: "Carlos Operador",
        auditorName: "Dra. Maria Auditora",
      }),
    ).rejects.toThrow("Já existe uma sessão ativa");
  });

  it("deve reconciliar votos digitados contra o Boletim de Urna", async () => {
    prismaMock.urnaIntegritySession.findUnique.mockResolvedValue({
      id: "sess-1",
      status: "VOTING",
      auditorName: "Dra. Maria",
    });

    prismaMock.mockBallotBatch.findMany.mockResolvedValue([
      {
        id: "batch-1",
        isTyped: true,
        votesByOption: { "13": 10, "22": 20 },
      },
    ]);

    prismaMock.urnaIntegritySession.update.mockResolvedValue({
      id: "sess-1",
      status: "RECONCILING",
      discrepancyCount: 0,
    });

    const res = await service.reconcileVotes("sess-1", {
      computedVotes: { "13": 10, "22": 20 },
    });

    expect(res.reconciliation.isConsistent).toBe(true);
    expect(res.reconciliation.discrepancyCount).toBe(0);
    expect(eventBusMock.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "urna_integrity.reconciled",
        payload: expect.objectContaining({ discrepancyCount: 0 }),
      }),
    );
  });

  it("deve registrar finding e emitir evento caso haja divergência no hash do software", async () => {
    prismaMock.urnaIntegritySession.findUnique.mockResolvedValue({ id: "sess-1" });
    prismaMock.urnaSealingDigest.findUnique.mockResolvedValue({
      id: "digest-1",
      expectedHash: "hash-oficial-correto",
    });

    prismaMock.urnaHashVerification.create.mockResolvedValue({
      id: "v-1",
      status: "MISMATCH",
      computedHash: "hash-adulterado",
    });

    await service.verifyHash("sess-1", {
      softwareComponent: "VOTA",
      computedHash: "hash-adulterado",
      digestId: "digest-1",
      verifiedBy: "Perito Eleitoral",
    });

    expect(prismaMock.urnaIntegrityFinding.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          severity: "CRITICAL",
          title: expect.stringContaining("Divergência de Hash"),
        }),
      }),
    );
  });
});

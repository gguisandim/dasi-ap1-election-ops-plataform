import { BadRequestException, ConflictException } from "@nestjs/common";
import { MemberAvailability, Prisma } from "@prisma/client";
import type { PrismaService } from "@eops/database";
import type { EventBus } from "@eops/event-bus";
import { describe, expect, it, vi } from "vitest";
import { FieldTeamsService } from "./field-teams.service";
import { evaluateQualifications, parseQualificationDate } from "./member-qualification";

describe("validade de capacitação", () => {
  it("aceita um dia válido de ano bissexto e interpreta a data em UTC", () => {
    expect(parseQualificationDate("2028-02-29").toISOString()).toBe(
      "2028-02-29T00:00:00.000Z",
    );
  });

  it.each(["0000-01-01", "2027-02-29", "2028-02-30", "2028-13-01", "2028-02-29T00:00:00Z"])(
    "rejeita %s como dia de validade",
    (value) => expect(() => parseQualificationDate(value)).toThrow(BadRequestException),
  );
});

describe("FieldTeamsService: verificação de alocação", () => {
  const request = {
    electionId: "election",
    activity: "Vistoria",
    teamId: "team",
    startsAt: "2028-02-28T23:00:00Z",
    endsAt: "2028-02-29T01:00:00Z",
    requiredQualificationIds: ["inspection"],
  };

  function setup() {
    const trained = {
      id: "trained",
      name: "Ana",
      team: { electionId: request.electionId },
      qualifications: [
        { specialtyId: "inspection", validUntil: new Date("2028-02-29") },
      ],
    };
    const tx = {
      fieldTeam: {
        findUnique: vi.fn().mockResolvedValue({ id: request.teamId, electionId: request.electionId }),
      },
      fieldMember: {
        findUnique: vi.fn().mockResolvedValue(trained),
        findMany: vi.fn().mockResolvedValue([trained]),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
      fieldSpecialty: {
        findMany: vi.fn().mockResolvedValue([{ id: "inspection", name: "Vistoria" }]),
      },
      fieldAllocation: { create: vi.fn().mockResolvedValue({ id: "allocation" }) },
    };
    const transaction = vi.fn((callback: (client: typeof tx) => unknown) => callback(tx));
    const emit = vi.fn();
    const service = new FieldTeamsService(
      { ...tx, $transaction: transaction } as unknown as PrismaService,
      { emit } as unknown as EventBus,
    );
    return { service, emit, transaction, tx, trained };
  }

  it("seleciona membros disponíveis para a equipe e refaz a checagem antes de qualquer efeito", async () => {
    const { service, emit, transaction, tx, trained } = setup();
    expect(await service.qualificationCheck(request)).toMatchObject({ eligible: true });

    tx.fieldMember.findMany.mockResolvedValue([{ ...trained, qualifications: [] }]);
    await expect(service.createAllocation(request)).rejects.toBeInstanceOf(ConflictException);
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    expect(tx.fieldMember.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { teamId: request.teamId, status: MemberAvailability.AVAILABLE },
    }));
    expect(tx.fieldAllocation.create).not.toHaveBeenCalled();
    expect(tx.fieldMember.updateMany).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
  });

  it("verifica somente o integrante explícito mesmo quando a equipe foi informada", async () => {
    const { service, tx, trained } = setup();
    expect(await service.qualificationCheck({ ...request, memberId: trained.id })).toEqual({
      eligible: true,
      incompatibilities: [],
    });
    expect(tx.fieldMember.findMany).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      where: { id: trained.id },
    }));
  });

  it("preserva a criação sem requisitos, incluindo o evento e a mudança de disponibilidade", async () => {
    const { service, emit, tx } = setup();
    await expect(service.createAllocation({ ...request, requiredQualificationIds: [] }))
      .resolves.toEqual({ id: "allocation" });
    expect(tx.fieldSpecialty.findMany).not.toHaveBeenCalled();
    expect(tx.fieldMember.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: { status: MemberAvailability.ASSIGNED },
    }));
    expect(emit).toHaveBeenCalledWith("field_team.allocated", expect.objectContaining({
      entityId: "allocation",
      teamId: request.teamId,
    }));
  });
});

describe("compatibilidade de capacitações", () => {
  const requirements = [
    { id: "inspection", name: "Vistoria" },
    { id: "support", name: "Suporte" },
  ];
  const referenceDate = new Date("2028-02-29T23:59:59.999Z");
  const trained = {
    id: "trained",
    name: "Ana",
    qualifications: [
      { specialtyId: "inspection", validUntil: parseQualificationDate("2028-02-29") },
      { specialtyId: "support", validUntil: parseQualificationDate("2028-03-01") },
    ],
  };

  it("aceita todos os requisitos até o fim do dia UTC de validade", () => {
    expect(evaluateQualifications([trained], requirements, referenceDate)).toEqual({
      eligible: true,
      incompatibilities: [],
    });
  });

  it("identifica cada capacitação ausente ou vencida no grupo examinado", () => {
    const partial = {
      id: "partial",
      name: "Beatriz",
      qualifications: [
        { specialtyId: "inspection", validUntil: parseQualificationDate("2028-02-28") },
      ],
    };

    expect(evaluateQualifications([trained, partial], requirements, referenceDate)).toEqual({
      eligible: false,
      incompatibilities: [
        {
          code: "EXPIRED_QUALIFICATION",
          memberId: partial.id,
          memberName: partial.name,
          specialtyId: "inspection",
          specialtyName: "Vistoria",
          validUntil: "2028-02-28",
        },
        {
          code: "MISSING_QUALIFICATION",
          memberId: partial.id,
          memberName: partial.name,
          specialtyId: "support",
          specialtyName: "Suporte",
        },
      ],
    });
  });

  it("só exige pessoas selecionáveis quando há requisitos", () => {
    expect(evaluateQualifications([], requirements, referenceDate)).toMatchObject({
      eligible: false,
      incompatibilities: [{ code: "NO_ELIGIBLE_MEMBERS" }],
    });
    expect(evaluateQualifications([], [], referenceDate)).toEqual({
      eligible: true,
      incompatibilities: [],
    });
  });
});

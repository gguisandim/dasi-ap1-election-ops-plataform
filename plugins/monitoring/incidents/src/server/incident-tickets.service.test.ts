import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import { IncidentSeverity } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import type { PrismaService } from "@eops/database";
import { IncidentTicketsService } from "./incident-tickets.service";

const ticket = (overrides: Record<string, unknown> = {}) => ({
  id: "ticket-1",
  incidentId: "incident-1",
  title: "Conectividade indisponível",
  description: "Sem rede no local",
  priority: IncidentSeverity.HIGH,
  status: "OPEN",
  assignedToName: null,
  escalationLevel: 0,
  createdById: "user-1",
  closureReason: null,
  closedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

function serviceWith(transaction: Record<string, unknown>) {
  const prisma = {
    $transaction: vi.fn((callback: (tx: typeof transaction) => unknown) =>
      callback(transaction),
    ),
  } as unknown as PrismaService;
  return { prisma, service: new IncidentTicketsService(prisma) };
}

describe("IncidentTicketsService", () => {
  it("lista tickets filtrando incidente, status e prioridade", async () => {
    const findMany = vi.fn().mockResolvedValue([ticket()]);
    const count = vi.fn().mockResolvedValue(1);
    const service = new IncidentTicketsService({
      incidentTicket: { findMany, count },
    } as unknown as PrismaService);

    const result = await service.findAll({
      incidentId: "incident-1",
      status: "OPEN",
      priority: IncidentSeverity.HIGH,
      page: 1,
      pageSize: 20,
    });

    expect(result).toMatchObject({ total: 1, totalPages: 1 });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        incidentId: "incident-1",
        status: "OPEN",
        priority: IncidentSeverity.HIGH,
      },
    }));
  });

  it("recupera o detalhe com histórico ou informa ticket inexistente", async () => {
    const findUnique = vi.fn()
      .mockResolvedValueOnce({ ...ticket(), escalationSteps: [], communications: [] })
      .mockResolvedValueOnce(null);
    const service = new IncidentTicketsService({
      incidentTicket: { findUnique },
    } as unknown as PrismaService);

    await expect(service.findOne("ticket-1")).resolves.toMatchObject({ id: "ticket-1" });
    await expect(service.findOne("missing")).rejects.toBeInstanceOf(NotFoundException);
    expect(findUnique).toHaveBeenCalledWith(expect.objectContaining({
      include: expect.objectContaining({ escalationSteps: expect.any(Object), communications: expect.any(Object) }),
    }));
  });

  it("cria ticket e registra os três canais de comunicação", async () => {
    const created = ticket();
    const transaction = {
      incident: { findUnique: vi.fn().mockResolvedValue({ id: "incident-1" }) },
      incidentTicket: { create: vi.fn().mockResolvedValue(created) },
      communicationLog: { createMany: vi.fn().mockResolvedValue({ count: 3 }) },
    };
    const { service } = serviceWith(transaction);

    await service.create({
      incidentId: "incident-1",
      title: created.title,
      description: created.description,
      priority: IncidentSeverity.HIGH,
    }, "user-1");

    expect(transaction.incidentTicket.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ createdById: "user-1" }),
    });
    expect(transaction.communicationLog.createMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({ channel: "EMAIL", eventType: "ticket.created" }),
        expect.objectContaining({ channel: "SLACK", eventType: "ticket.created" }),
        expect.objectContaining({ channel: "EVENT_BUS", eventType: "ticket.created" }),
      ]),
    });
  });

  it("rejeita criação para incidente inexistente", async () => {
    const transaction = {
      incident: { findUnique: vi.fn().mockResolvedValue(null) },
    };
    const { service } = serviceWith(transaction);
    await expect(service.create({
      incidentId: "missing",
      title: "Falha de rede",
      description: "Sem conectividade",
      priority: IncidentSeverity.HIGH,
    }, "user-1")).rejects.toBeInstanceOf(NotFoundException);
  });

  it("escalona ticket, exige motivo e registra histórico", async () => {
    const escalated = ticket({ status: "ESCALATED", escalationLevel: 1 });
    const transaction = {
      incidentTicket: {
        findUnique: vi.fn().mockResolvedValue(ticket()),
        update: vi.fn().mockResolvedValue(escalated),
      },
      escalationStep: { create: vi.fn().mockResolvedValue({}) },
      communicationLog: { createMany: vi.fn().mockResolvedValue({ count: 3 }) },
    };
    const { service } = serviceWith(transaction);

    await expect(service.update("ticket-1", { status: "ESCALATED" }, "user-1"))
      .rejects.toBeInstanceOf(BadRequestException);
    await service.update("ticket-1", {
      status: "ESCALATED",
      reason: "Atingiu o prazo de atendimento",
    }, "user-1");

    expect(transaction.escalationStep.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ level: 1, actorId: "user-1" }),
    });
  });

  it("recusa transição fora do ciclo e motivo de fechamento insuficiente", async () => {
    const transaction = {
      incidentTicket: { findUnique: vi.fn().mockResolvedValue(ticket({ status: "TRIAGED" })) },
    };
    const { service } = serviceWith(transaction);

    await expect(service.update("ticket-1", { status: "OPEN" }, "user-1"))
      .rejects.toBeInstanceOf(BadRequestException);
    await expect(service.close("ticket-1", { reason: "x" }, "user-1"))
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it("impede alteração de ticket fechado e fecha ticket ativo com motivo", async () => {
    const transaction = {
      incidentTicket: {
        findUnique: vi.fn().mockResolvedValue(ticket()),
        update: vi.fn().mockResolvedValue(ticket({ status: "CLOSED" })),
      },
      communicationLog: { createMany: vi.fn().mockResolvedValue({ count: 3 }) },
    };
    const { service } = serviceWith(transaction);
    await service.close("ticket-1", { reason: "Conectividade restabelecida" }, "user-1");
    expect(transaction.incidentTicket.update).toHaveBeenCalledWith({
      where: { id: "ticket-1" },
      data: expect.objectContaining({ status: "CLOSED" }),
    });

    transaction.incidentTicket.findUnique.mockResolvedValue(ticket({ status: "CLOSED" }));
    await expect(service.update("ticket-1", { title: "Novo título" }, "user-1"))
      .rejects.toBeInstanceOf(ConflictException);
  });
});

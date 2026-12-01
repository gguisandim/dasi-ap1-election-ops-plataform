import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { PrismaService } from "@eops/database";
import { PERMISSIONS } from "@eops/security";
import type { ImpactQueryDto } from "./dto/command-center.dto";
import { CommandCenterImpactService } from "./command-center-impact.service";

const ALL_PERMISSIONS = [
  PERMISSIONS.commandCenter.read,
  PERMISSIONS.elections.read,
  PERMISSIONS.routes.read,
  PERMISSIONS.tasks.read,
  PERMISSIONS.fieldTeams.read,
  PERMISSIONS.inventory.read,
];

const route = {
  id: "route-1",
  code: "ROT-01",
  name: "Distribuição Norte",
  status: "PLANNED",
  plannedDeparture: new Date("2026-11-29T10:00:00Z"),
  destinationName: "Escola Central",
};

const task = {
  id: "task-1",
  title: "Conferir material",
  status: "PENDING",
  priority: "HIGH",
  dueAt: new Date("2026-11-29T12:00:00Z"),
};

const dispatch = {
  id: "dispatch-1",
  title: "Apoio ao local",
  status: "DISPATCHED",
  priority: "MEDIUM",
  requestedAt: new Date("2026-11-29T09:00:00Z"),
  team: { name: "Equipe Norte" },
};

function prismaMock(overrides: Record<string, unknown> = {}) {
  const models = {
    pollingPlace: { findMany: vi.fn().mockResolvedValue([]) },
    vehicle: { findMany: vi.fn().mockResolvedValue([]) },
    fieldTeam: { findMany: vi.fn().mockResolvedValue([]) },
    asset: { findMany: vi.fn().mockResolvedValue([]) },
    routeStop: { findMany: vi.fn().mockResolvedValue([]) },
    delivery: { findMany: vi.fn().mockResolvedValue([]) },
    deliveryItem: { findMany: vi.fn().mockResolvedValue([]) },
    distributionRoute: { findMany: vi.fn().mockResolvedValue([]) },
    fieldAllocation: { findMany: vi.fn().mockResolvedValue([]) },
    task: { findMany: vi.fn().mockResolvedValue([]) },
    fieldDispatch: { findMany: vi.fn().mockResolvedValue([]) },
    ...overrides,
  };
  return { prisma: models as unknown as PrismaService, models };
}

function query(entityType: ImpactQueryDto["entityType"], entityId = "entity-1"): ImpactQueryDto {
  return { entityType, entityId, electionId: "election-1" };
}

describe("CommandCenterImpactService — catálogo", () => {
  it("ordena indisponíveis primeiro e marca o motivo de cada entidade", async () => {
    const { prisma } = prismaMock({
      pollingPlace: {
        findMany: vi.fn().mockResolvedValue([
          { id: "place-ok", name: "Escola A", city: "Belém", state: "PA", status: "ACTIVE", monitoringStatus: "NORMAL" },
          { id: "place-off", name: "Escola B", city: "Belém", state: "PA", status: "ACTIVE", monitoringStatus: "OFFLINE" },
        ]),
      },
      vehicle: {
        findMany: vi.fn().mockResolvedValue([
          { id: "vehicle-ok", identification: "VAN-1", plate: "ABC1D23", model: "Sprinter", status: "AVAILABLE" },
          { id: "vehicle-off", identification: "VAN-2", plate: "XYZ9K88", model: "Master", status: "UNAVAILABLE" },
        ]),
      },
      fieldTeam: {
        findMany: vi.fn().mockResolvedValue([
          { id: "team-ok", name: "Equipe A", code: "EQ-A", status: "ACTIVE", members: [{ status: "AVAILABLE" }] },
          { id: "team-off", name: "Equipe B", code: "EQ-B", status: "ACTIVE", members: [{ status: "OFF_DUTY" }] },
        ]),
      },
      asset: {
        findMany: vi.fn().mockResolvedValue([
          { id: "asset-ok", assetTag: "AT-1", name: "Rádio", status: "AVAILABLE", condition: "GOOD", type: { name: "Comunicação" } },
          { id: "asset-off", assetTag: "AT-2", name: "Notebook", status: "MAINTENANCE", condition: "GOOD", type: { name: "Informática" } },
        ]),
      },
    });

    const catalog = await new CommandCenterImpactService(prisma).catalog(
      { electionId: "election-1" },
      ALL_PERMISSIONS,
    );

    expect(catalog.sections.pollingPlaces.available).toBe(true);
    if (!catalog.sections.pollingPlaces.available) return;
    expect(catalog.sections.pollingPlaces.items.map((item) => item.id)).toEqual([
      "place-off",
      "place-ok",
    ]);
    expect(catalog.sections.pollingPlaces.items[0].unavailableReason).toBe(
      "Monitoramento offline",
    );
    expect(catalog.sections.vehicles.items[0].id).toBe("vehicle-off");
    expect(catalog.sections.teams.items[0].id).toBe("team-off");
    expect(catalog.sections.teams.items[0].unavailableReason).toBe(
      "Nenhum integrante em estado operacional",
    );
    expect(catalog.sections.assets.items[0].id).toBe("asset-off");
    expect(catalog.sections.assets.items[0].unavailableReason).toBe(
      "Ativo em manutenção",
    );
  });

  it("não consulta domínio sem permissão e devolve FORBIDDEN", async () => {
    const { prisma, models } = prismaMock();

    const catalog = await new CommandCenterImpactService(prisma).catalog(
      {},
      [PERMISSIONS.commandCenter.read],
    );

    expect(catalog.sections.pollingPlaces).toEqual({
      available: false,
      reason: "FORBIDDEN",
      items: [],
    });
    expect(models.pollingPlace.findMany).not.toHaveBeenCalled();
    expect(models.vehicle.findMany).not.toHaveBeenCalled();
    expect(models.fieldTeam.findMany).not.toHaveBeenCalled();
    expect(models.asset.findMany).not.toHaveBeenCalled();
  });
});

describe("CommandCenterImpactService — análise", () => {
  it("agrega parada e entrega da mesma rota, além de tarefa e operação do local", async () => {
    const { prisma } = prismaMock({
      pollingPlace: {
        findMany: vi.fn().mockResolvedValue([
          { id: "place-1", name: "Escola Central", city: "Belém", state: "PA", status: "ACTIVE", monitoringStatus: "OFFLINE" },
        ]),
      },
      routeStop: {
        findMany: vi.fn().mockResolvedValue([
          { order: 2, eta: new Date("2026-11-29T11:00:00Z"), route },
        ]),
      },
      delivery: {
        findMany: vi.fn().mockResolvedValue([
          { status: "DELIVERED", route },
        ]),
      },
      task: { findMany: vi.fn().mockResolvedValue([task]) },
      fieldDispatch: { findMany: vi.fn().mockResolvedValue([dispatch]) },
    });

    const result = await new CommandCenterImpactService(prisma).analyze(
      query("POLLING_PLACE", "place-1"),
      ALL_PERMISSIONS,
    );

    expect(result.entity.unavailable).toBe(true);
    expect(result.entity.unavailableReason).toBe("Monitoramento offline");
    expect(result.sections.routes.available).toBe(true);
    if (!result.sections.routes.available) return;
    expect(result.sections.routes.items).toHaveLength(1);
    expect(result.sections.routes.items[0].relations.map((item) => item.origin)).toEqual([
      "ROUTE_STOP",
      "ROUTE_DELIVERY",
    ]);
    expect(result.sections.tasks.available).toBe(true);
    if (!result.sections.tasks.available) return;
    expect(result.sections.tasks.items[0].relations[0].origin).toBe(
      "TASK_POLLING_PLACE",
    );
    expect(result.sections.operations.available).toBe(true);
    if (!result.sections.operations.available) return;
    expect(result.sections.operations.items[0].relations[0].origin).toBe(
      "DISPATCH_POLLING_PLACE",
    );
    expect(result.totals).toEqual({ routes: 1, tasks: 1, operations: 1 });
  });

  it("não conta rota, tarefa ou operação encerrada", async () => {
    const { prisma } = prismaMock({
      pollingPlace: {
        findMany: vi.fn().mockResolvedValue([
          { id: "place-1", name: "Escola Central", city: "Belém", state: "PA", status: "ACTIVE", monitoringStatus: "NORMAL" },
        ]),
      },
      routeStop: {
        findMany: vi.fn().mockResolvedValue([
          { order: 1, eta: new Date(), route: { ...route, status: "COMPLETED" } },
        ]),
      },
      task: {
        findMany: vi.fn().mockResolvedValue([{ ...task, status: "DONE" }]),
      },
      fieldDispatch: {
        findMany: vi.fn().mockResolvedValue([
          { ...dispatch, status: "CANCELLED" },
        ]),
      },
    });

    const result = await new CommandCenterImpactService(prisma).analyze(
      query("POLLING_PLACE", "place-1"),
      ALL_PERMISSIONS,
    );

    expect(result.totals).toEqual({ routes: 0, tasks: 0, operations: 0 });
  });

  it("analisa veículo pelas rotas atribuídas", async () => {
    const { prisma } = prismaMock({
      vehicle: {
        findMany: vi.fn().mockResolvedValue([
          { id: "vehicle-1", identification: "VAN-1", plate: "ABC1D23", model: "Sprinter", status: "MAINTENANCE" },
        ]),
      },
      distributionRoute: { findMany: vi.fn().mockResolvedValue([route]) },
    });

    const result = await new CommandCenterImpactService(prisma).analyze(
      query("VEHICLE", "vehicle-1"),
      ALL_PERMISSIONS,
    );

    expect(result.entity.unavailable).toBe(true);
    if (!result.sections.routes.available) return;
    expect(result.sections.routes.items[0].relations[0].origin).toBe(
      "ROUTE_VEHICLE",
    );
    expect(result.sections.tasks.available).toBe(true);
    expect(result.sections.tasks.available && result.sections.tasks.items).toEqual([]);
  });

  it("analisa equipe por alocação de rota, tarefa de despacho e operação", async () => {
    const { prisma } = prismaMock({
      fieldTeam: {
        findMany: vi.fn().mockResolvedValue([
          { id: "team-1", name: "Equipe Norte", code: "EQ-N", status: "ACTIVE", members: [{ status: "AVAILABLE" }] },
        ]),
      },
      fieldAllocation: {
        findMany: vi.fn().mockResolvedValue([
          { routeId: "route-1", activity: "Cobertura", status: "SCHEDULED" },
        ]),
      },
      distributionRoute: { findMany: vi.fn().mockResolvedValue([route]) },
      fieldDispatch: {
        findMany: vi.fn().mockImplementation((args: { where: { taskId?: unknown } }) =>
          Promise.resolve(args.where.taskId ? [{ ...dispatch, task }] : [dispatch]),
        ),
      },
    });

    const result = await new CommandCenterImpactService(prisma).analyze(
      query("FIELD_TEAM", "team-1"),
      ALL_PERMISSIONS,
    );

    if (!result.sections.routes.available || !result.sections.tasks.available || !result.sections.operations.available) return;
    expect(result.sections.routes.items[0].relations[0].origin).toBe(
      "ROUTE_ALLOCATION",
    );
    expect(result.sections.tasks.items[0].relations[0].origin).toBe(
      "TASK_DISPATCH",
    );
    expect(result.sections.operations.items[0].relations[0].origin).toBe(
      "DISPATCH_TEAM",
    );
    expect(result.totals).toEqual({ routes: 1, tasks: 1, operations: 1 });
  });

  it("analisa ativo por item de entrega da rota", async () => {
    const { prisma } = prismaMock({
      asset: {
        findMany: vi.fn().mockResolvedValue([
          { id: "asset-1", assetTag: "AT-1", name: "Rádio", status: "LOST", condition: "GOOD", type: { name: "Comunicação" } },
        ]),
      },
      deliveryItem: {
        findMany: vi.fn().mockResolvedValue([
          { description: "Rádio portátil", delivery: { status: "PENDING", route } },
        ]),
      },
    });

    const result = await new CommandCenterImpactService(prisma).analyze(
      query("ASSET", "asset-1"),
      ALL_PERMISSIONS,
    );

    if (!result.sections.routes.available) return;
    expect(result.sections.routes.items[0].relations[0].origin).toBe(
      "DELIVERY_ITEM_ASSET",
    );
    expect(result.sections.routes.items[0].relations[0].detail).toContain(
      "Rádio portátil",
    );
    expect(result.totals).toEqual({ routes: 1, tasks: 0, operations: 0 });
  });

  it("não consulta seções sem permissão e mantém totais disponíveis", async () => {
    const { prisma, models } = prismaMock({
      pollingPlace: {
        findMany: vi.fn().mockResolvedValue([
          { id: "place-1", name: "Escola Central", city: "Belém", state: "PA", status: "ACTIVE", monitoringStatus: "NORMAL" },
        ]),
      },
    });

    const result = await new CommandCenterImpactService(prisma).analyze(
      query("POLLING_PLACE", "place-1"),
      [PERMISSIONS.commandCenter.read, PERMISSIONS.elections.read],
    );

    expect(result.sections.routes).toEqual({
      available: false,
      reason: "FORBIDDEN",
      items: [],
    });
    expect(result.sections.tasks).toEqual({
      available: false,
      reason: "FORBIDDEN",
      items: [],
    });
    expect(result.sections.operations).toEqual({
      available: false,
      reason: "FORBIDDEN",
      items: [],
    });
    expect(models.routeStop.findMany).not.toHaveBeenCalled();
    expect(models.task.findMany).not.toHaveBeenCalled();
    expect(models.fieldDispatch.findMany).not.toHaveBeenCalled();
    expect(result.totals).toEqual({ routes: 0, tasks: 0, operations: 0 });
  });

  it("rejeita tipo inválido, entidade inexistente e entidade sem permissão", async () => {
    const { prisma } = prismaMock();

    await expect(
      new CommandCenterImpactService(prisma).analyze(
        { ...query("POLLING_PLACE"), entityType: "DESCONHECIDA" as never },
        ALL_PERMISSIONS,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      new CommandCenterImpactService(prisma).analyze(
        query("POLLING_PLACE", "missing"),
        ALL_PERMISSIONS,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);

    await expect(
      new CommandCenterImpactService(prisma).analyze(
        query("POLLING_PLACE", "place-1"),
        [PERMISSIONS.commandCenter.read],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

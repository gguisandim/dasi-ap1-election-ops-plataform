import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "@eops/database";
import { PERMISSIONS } from "@eops/security";
import { FieldAllocationStatus, FieldDispatchStatus, RouteStatus, TaskStatus, type Prisma } from "@prisma/client";
import {
  IMPACT_ENTITY_LABELS, IMPACT_RELATION_LABELS, IMPACT_RELATION_ORDER,
  type ImpactAnalysis, type ImpactCatalog, type ImpactEntityRef, type ImpactEntityType,
  type ImpactOperation, type ImpactRelation, type ImpactRelationOrigin, type ImpactRoute,
  type ImpactSection, type ImpactTask,
} from "@eops/shared/command-center";
import type { ImpactCatalogQueryDto, ImpactQueryDto } from "./dto/command-center.dto";

const ENTITY_PERMISSION: Record<ImpactEntityType, string> = {
  POLLING_PLACE: PERMISSIONS.elections.read, VEHICLE: PERMISSIONS.routes.read,
  FIELD_TEAM: PERMISSIONS.fieldTeams.read, ASSET: PERMISSIONS.inventory.read,
};
const closedRoutes: RouteStatus[] = [RouteStatus.COMPLETED, RouteStatus.CANCELLED];
const closedTasks: TaskStatus[] = [TaskStatus.DONE, TaskStatus.CANCELLED];
const closedDispatches: FieldDispatchStatus[] = [FieldDispatchStatus.COMPLETED, FieldDispatchStatus.REJECTED, FieldDispatchStatus.CANCELLED];
const routeSelect = { id: true, code: true, name: true, status: true, plannedDeparture: true, destinationName: true } as const;
const taskSelect = { id: true, title: true, status: true, priority: true, dueAt: true } as const;
type RouteRow = Prisma.DistributionRouteGetPayload<{ select: typeof routeSelect }>;
type TaskRow = Prisma.TaskGetPayload<{ select: typeof taskSelect }>;
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const dateCompare = (a: string | null, b: string | null) => a === b ? 0 : a === null ? 1 : b === null ? -1 : compare(a, b);
const relation = (origin: ImpactRelationOrigin, detail: string | null): ImpactRelation => ({ origin, label: IMPACT_RELATION_LABELS[origin], detail });

function aggregate<T extends { id: string; relations: ImpactRelation[] }>(items: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of items) {
    const previous = map.get(item.id);
    if (previous) previous.relations.push(...item.relations);
    else map.set(item.id, { ...item, relations: [...item.relations] });
  }
  for (const item of map.values()) {
    item.relations = [...new Map(item.relations.map((entry) => [JSON.stringify(entry), entry])).values()];
    item.relations.sort((a, b) => IMPACT_RELATION_ORDER.indexOf(a.origin) - IMPACT_RELATION_ORDER.indexOf(b.origin)
      || compare(a.detail ?? "", b.detail ?? "") || compare(a.label, b.label));
  }
  return [...map.values()];
}

@Injectable()
export class CommandCenterImpactService {
  constructor(private readonly prisma: PrismaService) {}

  private async section<T>(allowed: boolean, load: () => Promise<T[]>): Promise<ImpactSection<T>> {
    return allowed ? { available: true, items: await load() } : { available: false, reason: "FORBIDDEN", items: [] };
  }

  private async entities(type: ImpactEntityType, electionId?: string, id?: string): Promise<ImpactEntityRef[]> {
    const ref = (value: Omit<ImpactEntityRef, "type" | "unavailable">): ImpactEntityRef => ({ ...value, type, unavailable: value.unavailableReason !== null });
    switch (type) {
      case "POLLING_PLACE": {
        const rows = await this.prisma.pollingPlace.findMany({
          where: { id, ...(electionId ? { electoralZone: { electionId } } : {}) },
          select: { id: true, name: true, city: true, state: true, status: true, monitoringStatus: true },
        });
        return rows.map((row) => ref({ id: row.id, label: row.name, detail: `${row.city}/${row.state}`, status: row.status,
          unavailableReason: [row.status !== "ACTIVE" ? "Local inativo" : null, row.monitoringStatus === "OFFLINE" ? "Monitoramento offline" : null].filter(Boolean).join(" · ") || null,
          deepLink: `/polling-places/${row.id}` }));
      }
      case "VEHICLE": {
        const rows = await this.prisma.vehicle.findMany({ where: { id }, select: { id: true, identification: true, plate: true, model: true, status: true } });
        return rows.map((row) => ref({ id: row.id, label: row.identification, detail: `${row.plate} · ${row.model}`, status: row.status,
          unavailableReason: row.status === "MAINTENANCE" ? "Veículo em manutenção" : row.status === "UNAVAILABLE" ? "Veículo indisponível" : null, deepLink: "/routes" }));
      }
      case "FIELD_TEAM": {
        const rows = await this.prisma.fieldTeam.findMany({ where: { id, electionId }, select: { id: true, name: true, code: true, status: true, members: { select: { status: true } } } });
        return rows.map((row) => ref({ id: row.id, label: row.name, detail: row.code, status: row.status,
          unavailableReason: row.status === "INACTIVE" ? "Equipe inativa" : !row.members.some((member) => ["AVAILABLE", "ASSIGNED", "ON_DUTY"].includes(member.status)) ? "Nenhum integrante em estado operacional" : null,
          deepLink: `/field-teams/teams/${row.id}` }));
      }
      case "ASSET": {
        const rows = await this.prisma.asset.findMany({
          where: { id, ...(electionId ? { OR: [{ electoralZone: { electionId } }, { pollingPlace: { electoralZone: { electionId } } }] } : {}) },
          select: { id: true, assetTag: true, name: true, status: true, condition: true, type: { select: { name: true } } },
        });
        return rows.map((row) => ref({ id: row.id, label: row.name, detail: `${row.assetTag} · ${row.type.name}`, status: row.status,
          unavailableReason: [row.status === "LOST" ? "Ativo perdido" : row.status === "RETIRED" ? "Ativo baixado" : row.status === "MAINTENANCE" ? "Ativo em manutenção" : null,
            row.condition === "DAMAGED" ? "Ativo danificado" : row.condition === "UNAVAILABLE" ? "Condição indisponível" : null].filter(Boolean).join(" · ") || null,
          deepLink: `/inventory/${row.id}` }));
      }
    }
  }

  async catalog(query: ImpactCatalogQueryDto, permissions: readonly string[]): Promise<ImpactCatalog> {
    const load = (type: ImpactEntityType) => this.section(permissions.includes(ENTITY_PERMISSION[type]), async () =>
      (await this.entities(type, query.electionId)).sort((a, b) => Number(b.unavailable) - Number(a.unavailable) || compare(a.label, b.label) || compare(a.id, b.id)));
    const [pollingPlaces, vehicles, teams, assets] = await Promise.all([load("POLLING_PLACE"), load("VEHICLE"), load("FIELD_TEAM"), load("ASSET")]);
    return { generatedAt: new Date().toISOString(), scope: { electionId: query.electionId ?? null }, sections: { pollingPlaces, vehicles, teams, assets } };
  }

  async analyze(query: ImpactQueryDto, permissions: readonly string[]): Promise<ImpactAnalysis> {
    if (!Object.prototype.hasOwnProperty.call(IMPACT_ENTITY_LABELS, query.entityType)) throw new BadRequestException("Tipo de entidade inválido.");
    if (!permissions.includes(ENTITY_PERMISSION[query.entityType])) throw new ForbiddenException("Sem permissão para consultar esta entidade.");
    const [entity] = await this.entities(query.entityType, query.electionId, query.entityId);
    if (!entity) throw new NotFoundException("Entidade não encontrada no escopo.");
    const [routes, tasks, operations] = await Promise.all([
      this.section(permissions.includes(PERMISSIONS.routes.read), () => this.routes(query)),
      this.section(permissions.includes(PERMISSIONS.tasks.read), () => this.tasks(query)),
      this.section(permissions.includes(PERMISSIONS.fieldTeams.read), () => this.operations(query)),
    ]);
    return { generatedAt: new Date().toISOString(), scope: { electionId: query.electionId ?? null }, entity,
      sections: { routes, tasks, operations }, totals: { routes: routes.items.length, tasks: tasks.items.length, operations: operations.items.length } };
  }

  private async routes(query: ImpactQueryDto): Promise<ImpactRoute[]> {
    const { entityType, entityId, electionId } = query;
    const where: Prisma.DistributionRouteWhereInput = { electionId, status: { notIn: closedRoutes } };
    const items: ImpactRoute[] = [];
    const add = (row: RouteRow, origin: ImpactRelationOrigin, detail: string) => {
      if (closedRoutes.includes(row.status)) return;
      items.push({ ...row, plannedDeparture: row.plannedDeparture?.toISOString() ?? null, relations: [relation(origin, detail)], deepLink: `/routes/${row.id}` });
    };
    if (entityType === "POLLING_PLACE") {
      const [stops, deliveries] = await Promise.all([
        this.prisma.routeStop.findMany({ where: { pollingPlaceId: entityId, route: where }, include: { route: { select: routeSelect } } }),
        this.prisma.delivery.findMany({ where: { pollingPlaceId: entityId, route: where }, include: { route: { select: routeSelect } } }),
      ]);
      stops.forEach((row) => add(row.route, "ROUTE_STOP", `Parada ${row.order} · ETA ${row.eta.toISOString()}`));
      deliveries.forEach((row) => add(row.route, "ROUTE_DELIVERY", `Entrega ${row.status}`));
    } else if (entityType === "VEHICLE") {
      const rows = await this.prisma.distributionRoute.findMany({ where: { ...where, vehicleId: entityId }, select: routeSelect });
      rows.forEach((row) => add(row, "ROUTE_VEHICLE", "Veículo atribuído"));
    } else if (entityType === "FIELD_TEAM") {
      const allocations = await this.prisma.fieldAllocation.findMany({ where: { teamId: entityId, electionId, routeId: { not: null }, status: { in: [FieldAllocationStatus.SCHEDULED, FieldAllocationStatus.ACTIVE] } } });
      const ids = [...new Set(allocations.flatMap((row) => row.routeId ? [row.routeId] : []))];
      if (ids.length) {
        const rows = await this.prisma.distributionRoute.findMany({ where: { ...where, id: { in: ids } }, select: routeSelect });
        const map = new Map(rows.map((row) => [row.id, row]));
        allocations.forEach((allocation) => {
          const row = allocation.routeId ? map.get(allocation.routeId) : undefined;
          if (row) add(row, "ROUTE_ALLOCATION", `${allocation.activity ?? "Alocação"} · ${allocation.status}`);
        });
      }
    } else {
      const rows = await this.prisma.deliveryItem.findMany({ where: { assetId: entityId, delivery: { route: where } }, include: { delivery: { include: { route: { select: routeSelect } } } } });
      rows.forEach((row) => add(row.delivery.route, "DELIVERY_ITEM_ASSET", `${row.description} · Entrega ${row.delivery.status}`));
    }
    return aggregate(items).sort((a, b) => dateCompare(a.plannedDeparture, b.plannedDeparture) || compare(a.code, b.code) || compare(a.id, b.id));
  }

  private async tasks(query: ImpactQueryDto): Promise<ImpactTask[]> {
    const { entityType, entityId, electionId } = query;
    const items: ImpactTask[] = [];
    const add = (row: TaskRow, origin: ImpactRelationOrigin, detail: string) => {
      if (closedTasks.includes(row.status)) return;
      items.push({ ...row, dueAt: row.dueAt?.toISOString() ?? null, relations: [relation(origin, detail)], deepLink: `/tasks/${row.id}` });
    };
    if (entityType === "POLLING_PLACE") {
      const rows = await this.prisma.task.findMany({ where: { pollingPlaceId: entityId, electionId, status: { notIn: closedTasks } }, select: taskSelect });
      rows.forEach((row) => add(row, "TASK_POLLING_PLACE", "Local de votação"));
    } else if (entityType === "FIELD_TEAM") {
      const rows = await this.prisma.fieldDispatch.findMany({ where: { teamId: entityId, taskId: { not: null }, status: { notIn: closedDispatches }, task: { electionId, status: { notIn: closedTasks } } }, include: { task: { select: taskSelect } } });
      rows.forEach((row) => { if (row.task) add(row.task, "TASK_DISPATCH", `${row.title} · ${row.status}`); });
    }
    return aggregate(items).sort((a, b) => dateCompare(a.dueAt, b.dueAt) || compare(a.title, b.title) || compare(a.id, b.id));
  }

  private async operations(query: ImpactQueryDto): Promise<ImpactOperation[]> {
    if (query.entityType !== "POLLING_PLACE" && query.entityType !== "FIELD_TEAM") return [];
    const rows = await this.prisma.fieldDispatch.findMany({
      where: { ...(query.entityType === "POLLING_PLACE" ? { pollingPlaceId: query.entityId } : { teamId: query.entityId }),
        status: { notIn: closedDispatches }, ...(query.electionId ? { team: { electionId: query.electionId } } : {}) },
      select: { id: true, title: true, status: true, priority: true, requestedAt: true, team: { select: { name: true } } },
    });
    return aggregate(rows.filter((row) => !closedDispatches.includes(row.status)).map((row): ImpactOperation => ({
      id: row.id, title: row.title, status: row.status, priority: row.priority, requestedAt: row.requestedAt.toISOString(), teamName: row.team.name,
      relations: [relation(query.entityType === "POLLING_PLACE" ? "DISPATCH_POLLING_PLACE" : "DISPATCH_TEAM", `${row.title} · ${row.status}`)], deepLink: `/field-teams/dispatch/${row.id}`,
    }))).sort((a, b) => compare(a.requestedAt, b.requestedAt) || compare(a.title, b.title) || compare(a.id, b.id));
  }
}

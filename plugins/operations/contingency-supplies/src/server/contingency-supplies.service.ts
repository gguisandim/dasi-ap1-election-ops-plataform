import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  AssetCondition,
  AssetAssignmentKind,
  AssetMaintenanceStatus,
  AssetReservationStatus,
  AssetStatus,
  ContingencyDecision,
  ContingencyFailureType,
  ContingencySeverity,
  ContingencyStatus,
  CriticalSupplyMovementKind,
  IncidentStatus,
  Prisma,
} from "@prisma/client";
import { PrismaService } from "@eops/database";
import { EventBus } from "@eops/event-bus";
import { PERMISSIONS } from "@eops/security";
import {
  CONTINGENCY_FAILURE_TYPE_LABELS,
  CONTINGENCY_SEVERITY_LABELS,
  CONTINGENCY_STATUS_LABELS,
  availableContingencyActions,
  canTransitionContingency,
  contingencyCode,
  contingencyMttrMinutes,
  contingencySlaDeadline,
  deriveContingencyUrgency,
  isCriticalStockLow,
  supplyBalanceAfter,
  supplyScopeKey,
  type ContingencyStatus as SharedContingencyStatus,
} from "@eops/shared/contingency";
import type {
  CancelContingencyCallInput,
  CloseContingencyCallInput,
  ContingencyActRecord,
  ContingencyActSigner,
  ContingencyCallDetail,
  ContingencyCallListItem,
  ContingencyCallRecord,
  ContingencyDashboard,
  ContingencyElectionSummary,
  ContingencyIncidentSummary,
  ContingencyPlaceSummary,
  ContingencyReferences,
  ContingencySectionSummary,
  ContingencyUserSummary,
  ContingencyZoneSummary,
  CreateContingencyCallInput,
  CreateCriticalSupplyInput,
  CriticalSupplyMovementRecord,
  CriticalSupplyRecord,
  CriticalSupplyStockRecord,
  CriticalSupplySummary,
  DispatchContingencyCallInput,
  DispatchSupplyInput,
  PagedContingencyCalls,
  RecordCriticalSupplyMovementInput,
  ReserveUrnaAllocationRecord,
  ReserveUrnaRecord,
  ReserveUrnaSummary,
  RestoreContingencyCallInput,
  SwapUrnaInput,
  TriageContingencyCallInput,
  UpdateContingencyCallInput,
  UpdateCriticalSupplyInput,
  UpsertCriticalSupplyStockInput,
  UrnaSwapRecord,
} from "../types";
import type { ContingencyInventory } from "./contingency-inventory";
import {
  averageMttrMinutes,
  decisionMatchesFailure,
  isRecordNotFoundError,
  isUniqueConstraintError,
  normalizeSupplyKey,
  selectLowStock,
  validateActSigners,
  validateDispatchSelection,
  validateStockScope,
  validateSwapAssets,
  validateSealNumbers,
} from "./contingency-supplies.rules";
import type {
  ContingencyQueryDto,
  DashboardQueryDto,
  ReferencesQueryDto,
  ReserveQueryDto,
  SupplyQueryDto,
} from "./dto/contingency-supplies.dto";

const callInclude = {
  allocations: { orderBy: { allocatedAt: "asc" } },
  swaps: { orderBy: { performedAt: "asc" } },
  supplyMovements: {
    include: { supply: true },
    orderBy: { createdAt: "asc" },
  },
  act: true,
} satisfies Prisma.ContingencyCallInclude;

const supplyInclude = {
  stocks: true,
  movements: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 30 },
} satisfies Prisma.CriticalSupplyInclude;

type SupplyWithMovements = Prisma.CriticalSupplyGetPayload<{
  include: typeof supplyInclude;
}>;

type CallWithRelations = Prisma.ContingencyCallGetPayload<{
  include: typeof callInclude;
}>;

const terminalStatuses: ContingencyStatus[] = [
  ContingencyStatus.CLOSED,
  ContingencyStatus.CANCELLED,
];

interface CallContext {
  elections: Map<string, ContingencyElectionSummary>;
  zones: Map<string, ContingencyZoneSummary>;
  places: Map<string, ContingencyPlaceSummary>;
  sections: Map<string, ContingencySectionSummary>;
  incidents: Map<string, ContingencyIncidentSummary>;
  users: Map<string, ContingencyUserSummary>;
  assets: Map<string, ReserveUrnaSummary>;
}

interface StockContext {
  zones: Map<string, ContingencyZoneSummary>;
  places: Map<string, ContingencyPlaceSummary>;
}

interface SectionContext {
  electionId: string;
  electoralZoneId: string;
  pollingPlaceId: string;
  pollingSectionId: string;
}

interface DispatchResult {
  assetId?: string | null;
  dispatchedAt: Date;
  movements: Array<{
    id: string;
    supplyId: string;
    supplyKey: string;
    quantity: number;
    balanceAfter: number;
    scopeKey: string;
  }>;
  lowStocks: Array<{
    supplyId: string;
    supplyKey: string;
    scopeKey: string;
    quantity: number;
    minimumQuantity: number;
  }>;
}

function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

function asSharedStatus(status: ContingencyStatus): SharedContingencyStatus {
  return status as SharedContingencyStatus;
}

function parseActSigners(value: Prisma.JsonValue): ContingencyActSigner[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      return [];
    }
    const record = item as Record<string, unknown>;
    if (
      typeof record.name !== "string" ||
      typeof record.role !== "string" ||
      typeof record.acceptedAt !== "string"
    ) {
      return [];
    }
    return [
      {
        name: record.name,
        role: record.role,
        acceptedAt: record.acceptedAt,
      },
    ];
  });
}

@Injectable()
export class ContingencySuppliesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBus: EventBus,
    private readonly inventory: ContingencyInventory,
  ) {}

  async dashboard(
    query: DashboardQueryDto,
    permissions: readonly string[],
  ): Promise<ContingencyDashboard> {
    this.assertPermission(permissions, PERMISSIONS.contingency.read);
    const now = new Date();
    const baseWhere: Prisma.ContingencyCallWhereInput = {};
    if (query.electionId) baseWhere.electionId = query.electionId;
    if (query.electoralZoneId) {
      baseWhere.electoralZoneId = query.electoralZoneId;
    }

    const [
      statusGroups,
      severityGroups,
      failureGroups,
      zoneGroups,
      overdueSla,
      criticalOpen,
      interruptedSectionGroups,
      closedToday,
      closedCalls,
      lowStockCandidates,
      reservesAvailable,
      recentCalls,
    ] = await Promise.all([
      this.prisma.contingencyCall.groupBy({
        by: ["status"],
        where: baseWhere,
        _count: { _all: true },
      }),
      this.prisma.contingencyCall.groupBy({
        by: ["severity"],
        where: baseWhere,
        _count: { _all: true },
      }),
      this.prisma.contingencyCall.groupBy({
        by: ["failureType"],
        where: baseWhere,
        _count: { _all: true },
      }),
      this.prisma.contingencyCall.groupBy({
        by: ["electoralZoneId"],
        where: baseWhere,
        _count: { _all: true },
      }),
      this.prisma.contingencyCall.count({
        where: {
          ...baseWhere,
          status: { notIn: terminalStatuses },
          restoredAt: null,
          slaDeadline: { lt: now },
        },
      }),
      this.prisma.contingencyCall.count({
        where: {
          ...baseWhere,
          status: { notIn: terminalStatuses },
          severity: ContingencySeverity.CRITICAL,
        },
      }),
      this.prisma.contingencyCall.groupBy({
        by: ["pollingSectionId"],
        where: {
          ...baseWhere,
          status: { notIn: terminalStatuses },
          restoredAt: null,
        },
      }),
      this.prisma.contingencyCall.count({
        where: {
          ...baseWhere,
          closedAt: { gte: startOfDay(now) },
        },
      }),
      this.prisma.contingencyCall.findMany({
        where: {
          ...baseWhere,
          restoredAt: { not: null },
        },
        select: { reportedAt: true, restoredAt: true },
      }),
      this.prisma.criticalSupplyStock.findMany({
        where: {
          minimumQuantity: { gt: 0 },
          supply: { active: true },
          OR: query.electoralZoneId
            ? [
                { scopeKey: "GLOBAL" },
                { electoralZoneId: query.electoralZoneId },
              ]
            : undefined,
        },
        include: { supply: true },
      }),
      this.countAvailableReserves({
        electionId: query.electionId,
        electoralZoneId: query.electoralZoneId,
      }),
      this.prisma.contingencyCall.findMany({
        where: baseWhere,
        include: callInclude,
        orderBy: { reportedAt: "desc" },
        take: 8,
      }),
    ]);

    const statusCounts = new Map(
      statusGroups.map((group) => [group.status, group._count._all]),
    );
    const severityCounts = new Map(
      severityGroups.map((group) => [group.severity, group._count._all]),
    );
    const failureCounts = new Map(
      failureGroups.map((group) => [group.failureType, group._count._all]),
    );
    const zoneIds = zoneGroups.map((group) => group.electoralZoneId);
    const zones =
      zoneIds.length > 0
        ? await this.prisma.electoralZone.findMany({
            where: { id: { in: zoneIds } },
            select: {
              id: true,
              number: true,
              name: true,
              municipality: true,
              state: true,
            },
          })
        : [];
    const zoneMap = new Map(
      zones.map((zone) => [
        zone.id,
        {
          id: zone.id,
          number: zone.number,
          name: zone.name,
          municipality: zone.municipality,
          state: zone.state,
        },
      ]),
    );

    const lowStocks = selectLowStock(lowStockCandidates);
    const stockContext = await this.loadStockContext(lowStocks);
    const callContext = await this.loadCallContext(recentCalls);

    return {
      generatedAt: now.toISOString(),
      totals: {
        open: statusCounts.get(ContingencyStatus.OPEN) ?? 0,
        triaged: statusCounts.get(ContingencyStatus.TRIAGED) ?? 0,
        dispatched: statusCounts.get(ContingencyStatus.DISPATCHED) ?? 0,
        swapped: statusCounts.get(ContingencyStatus.SWAPPED) ?? 0,
        restored: statusCounts.get(ContingencyStatus.RESTORED) ?? 0,
        closed: statusCounts.get(ContingencyStatus.CLOSED) ?? 0,
        cancelled: statusCounts.get(ContingencyStatus.CANCELLED) ?? 0,
        overdueSla,
        criticalOpen,
        interruptedSections: interruptedSectionGroups.length,
        closedToday,
      },
      averageMttrMinutes: averageMttrMinutes(
        closedCalls.map((call) => ({
          reportedAt: call.reportedAt,
          restoredAt: call.restoredAt,
        })),
      ),
      bySeverity: (
        [
          ContingencySeverity.CRITICAL,
          ContingencySeverity.HIGH,
          ContingencySeverity.MEDIUM,
          ContingencySeverity.LOW,
        ] as const
      ).map((severity) => ({
        key: severity,
        label: CONTINGENCY_SEVERITY_LABELS[severity],
        count: severityCounts.get(severity) ?? 0,
      })),
      byFailureType: (
        [
          ContingencyFailureType.POWER,
          ContingencyFailureType.HARDWARE,
          ContingencyFailureType.SEAL,
          ContingencyFailureType.SUPPLY,
          ContingencyFailureType.SOFTWARE,
          ContingencyFailureType.OTHER,
        ] as const
      ).map((failureType) => ({
        key: failureType,
        label: CONTINGENCY_FAILURE_TYPE_LABELS[failureType],
        count: failureCounts.get(failureType) ?? 0,
      })),
      byZone: zoneGroups
        .map((group) => {
          const zone = zoneMap.get(group.electoralZoneId);
          return {
            key: group.electoralZoneId,
            label: zone
              ? `Zona ${zone.number} — ${zone.name}`
              : group.electoralZoneId,
            count: group._count._all,
          };
        })
        .sort((left, right) => right.count - left.count),
      lowStock: lowStocks.map((stock) =>
        this.projectStock(stock, stockContext),
      ),
      reservesAvailable,
      recentCalls: recentCalls.map((call) =>
        this.projectCallListItem(call, callContext, permissions),
      ),
    };
  }

  async references(
    query: ReferencesQueryDto,
    permissions: readonly string[],
  ): Promise<ContingencyReferences> {
    this.assertPermission(permissions, PERMISSIONS.contingency.read);
    const electionWhere: Prisma.ElectionWhereInput = {};
    const zoneWhere: Prisma.ElectoralZoneWhereInput = {};
    const placeWhere: Prisma.PollingPlaceWhereInput = {};
    const sectionWhere: Prisma.PollingSectionWhereInput = {};
    const incidentWhere: Prisma.IncidentWhereInput = {
      status: {
        notIn: [
          IncidentStatus.CLOSED,
          IncidentStatus.RESOLVED,
          IncidentStatus.CANCELLED,
        ],
      },
    };
    const assetWhere: Prisma.AssetWhereInput = {
      type: { key: "VOTING_MACHINE" },
    };

    if (query.electionId) {
      electionWhere.id = query.electionId;
      zoneWhere.electionId = query.electionId;
      placeWhere.electoralZone = { electionId: query.electionId };
      sectionWhere.pollingPlace = {
        electoralZone: { electionId: query.electionId },
      };
      incidentWhere.electionId = query.electionId;
      assetWhere.electoralZone = { electionId: query.electionId };
    }
    if (query.electoralZoneId) {
      zoneWhere.id = query.electoralZoneId;
      placeWhere.electoralZoneId = query.electoralZoneId;
      sectionWhere.pollingPlace = {
        electoralZoneId: query.electoralZoneId,
        electoralZone: query.electionId
          ? { electionId: query.electionId }
          : undefined,
      };
      incidentWhere.electoralZoneId = query.electoralZoneId;
      assetWhere.electoralZoneId = query.electoralZoneId;
    }
    if (query.pollingPlaceId) {
      placeWhere.id = query.pollingPlaceId;
      sectionWhere.pollingPlaceId = query.pollingPlaceId;
      incidentWhere.pollingPlaceId = query.pollingPlaceId;
      assetWhere.pollingPlaceId = query.pollingPlaceId;
    }

    const [elections, zones, places, sections, incidents, urns, supplies] =
      await Promise.all([
        this.prisma.election.findMany({
          where: electionWhere,
          select: { id: true, name: true, year: true },
          orderBy: { year: "desc" },
          take: 100,
        }),
        this.prisma.electoralZone.findMany({
          where: zoneWhere,
          select: {
            id: true,
            number: true,
            name: true,
            municipality: true,
            state: true,
          },
          orderBy: { number: "asc" },
          take: 500,
        }),
        this.prisma.pollingPlace.findMany({
          where: placeWhere,
          select: {
            id: true,
            name: true,
            district: true,
            city: true,
            state: true,
          },
          orderBy: { name: "asc" },
          take: 1000,
        }),
        this.prisma.pollingSection.findMany({
          where: sectionWhere,
          include: {
            pollingPlace: {
              include: { electoralZone: true },
            },
          },
          orderBy: [{ pollingPlaceId: "asc" }, { number: "asc" }],
          take: 2000,
        }),
        this.prisma.incident.findMany({
          where: incidentWhere,
          select: {
            id: true,
            code: true,
            title: true,
            severity: true,
            status: true,
          },
          orderBy: { openedAt: "desc" },
          take: 500,
        }),
        this.prisma.asset.findMany({
          where: assetWhere,
          select: {
            id: true,
            assetTag: true,
            name: true,
            serialNumber: true,
            condition: true,
            status: true,
            electoralZoneId: true,
            pollingPlaceId: true,
          },
          orderBy: { assetTag: "asc" },
          take: 1000,
        }),
        this.prisma.criticalSupply.findMany({
          where: { active: true },
          select: { id: true, key: true, name: true, unit: true, active: true },
          orderBy: { name: "asc" },
          take: 500,
        }),
      ]);

    return {
      elections,
      zones,
      pollingPlaces: places,
      pollingSections: sections.map((section) => ({
        id: section.id,
        number: section.number,
        registeredVoters: section.registeredVoters,
        pollingPlaceId: section.pollingPlaceId,
        pollingPlaceName: section.pollingPlace.name,
        electoralZoneId: section.pollingPlace.electoralZone.id,
        electoralZoneName: section.pollingPlace.electoralZone.name,
        electionId: section.pollingPlace.electoralZone.electionId,
      })),
      incidents,
      urns,
      supplies,
    };
  }

  async list(
    query: ContingencyQueryDto,
    permissions: readonly string[],
  ): Promise<PagedContingencyCalls> {
    this.assertPermission(permissions, PERMISSIONS.contingency.read);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where = this.buildCallWhere(query);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.contingencyCall.findMany({
        where,
        include: callInclude,
        orderBy: [
          { severity: "desc" },
          { slaDeadline: { sort: "asc", nulls: "last" } },
          { reportedAt: "asc" },
          { id: "asc" },
        ],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.contingencyCall.count({ where }),
    ]);
    const context = await this.loadCallContext(items);
    return {
      items: items.map((call) =>
        this.projectCallListItem(call, context, permissions),
      ),
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async findOne(
    id: string,
    permissions: readonly string[],
  ): Promise<ContingencyCallDetail> {
    this.assertPermission(permissions, PERMISSIONS.contingency.read);
    const call = await this.findCall(id);
    const context = await this.loadCallContext([call]);
    return this.projectCall(call, context, permissions);
  }

  async create(
    input: CreateContingencyCallInput,
    actorId: string,
    permissions: readonly string[],
  ): Promise<ContingencyCallDetail> {
    this.assertPermission(permissions, PERMISSIONS.contingency.create);
    const reportedAt = input.reportedAt
      ? new Date(input.reportedAt)
      : new Date();
    if (Number.isNaN(reportedAt.getTime())) {
      throw new BadRequestException("Data de abertura inválida.");
    }
    if (input.description.trim().length < 5) {
      throw new BadRequestException("Descreva a falha do chamado.");
    }
    const section = await this.resolveSection(
      input.electionId,
      input.pollingSectionId,
    );
    if (input.incidentId) {
      await this.assertIncident(input.incidentId, input.electionId);
    }

    let call: CallWithRelations;
    try {
      call = await this.prisma.$transaction(async (tx) => {
        const code = await this.nextCode(tx, reportedAt.getFullYear());
        return tx.contingencyCall.create({
          data: {
            code,
            electionId: section.electionId,
            electoralZoneId: section.electoralZoneId,
            pollingPlaceId: section.pollingPlaceId,
            pollingSectionId: section.pollingSectionId,
            incidentId: input.incidentId ?? null,
            failureType: input.failureType,
            severity: input.severity,
            description: input.description.trim(),
            reportedById: actorId,
            reportedAt,
            slaDeadline: contingencySlaDeadline(reportedAt, input.severity),
          },
          include: callInclude,
        });
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException(
          "Não foi possível gerar um código único para o chamado. Tente novamente.",
        );
      }
      throw error;
    }

    await this.eventBus.emit("contingency.call_opened", {
      ...this.callEventScope(call, actorId),
      failureType: call.failureType,
      severity: call.severity,
      slaDeadline: iso(call.slaDeadline),
    });
    return this.findOne(call.id, permissions);
  }

  async update(
    id: string,
    input: UpdateContingencyCallInput,
    actorId: string,
    permissions: readonly string[],
  ): Promise<ContingencyCallDetail> {
    this.assertPermission(permissions, PERMISSIONS.contingency.create);
    const call = await this.findCall(id);
    if (
      call.status !== ContingencyStatus.OPEN &&
      call.status !== ContingencyStatus.TRIAGED
    ) {
      throw new ConflictException(
        "Somente chamados abertos ou triados podem ser editados.",
      );
    }
    if (input.incidentId) {
      await this.assertIncident(input.incidentId, call.electionId);
    }

    const data: Prisma.ContingencyCallUncheckedUpdateInput = {};
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    if (input.description !== undefined) {
      const description = input.description.trim();
      if (description.length < 5) {
        throw new BadRequestException("Descreva a falha do chamado.");
      }
      if (description !== call.description) {
        data.description = description;
        changes.description = { from: "redigida", to: "atualizada" };
      }
    }
    if (
      input.failureType !== undefined &&
      input.failureType !== call.failureType
    ) {
      if (
        call.decision &&
        !decisionMatchesFailure(call.decision, input.failureType)
      ) {
        throw new BadRequestException(
          "O tipo de falha é incompatível com a decisão da triagem.",
        );
      }
      data.failureType = input.failureType;
      changes.failureType = { from: call.failureType, to: input.failureType };
    }
    if (input.severity !== undefined && input.severity !== call.severity) {
      data.severity = input.severity;
      changes.severity = { from: call.severity, to: input.severity };
      data.slaDeadline = contingencySlaDeadline(
        call.reportedAt,
        input.severity,
      );
      changes.slaDeadline = {
        from: iso(call.slaDeadline),
        to: iso(data.slaDeadline),
      };
    }
    if (
      input.incidentId !== undefined &&
      input.incidentId !== call.incidentId
    ) {
      data.incidentId = input.incidentId;
      changes.incidentId = { from: call.incidentId, to: input.incidentId };
    }

    if (Object.keys(changes).length === 0) {
      return this.findOne(id, permissions);
    }

    const updated = await this.updateUnchangedCall(this.prisma, call, data);
    await this.eventBus.emit("contingency.call_updated", {
      ...this.callEventScope(updated, actorId),
      changes,
    });
    const context = await this.loadCallContext([updated]);
    return this.projectCall(updated, context, permissions);
  }

  async triage(
    id: string,
    input: TriageContingencyCallInput,
    actorId: string,
    permissions: readonly string[],
  ): Promise<ContingencyCallDetail> {
    this.assertPermission(permissions, PERMISSIONS.contingency.triage);
    const call = await this.findCall(id);
    this.assertTransition(call, ContingencyStatus.TRIAGED);
    if (input.decision === ContingencyDecision.OTHER && !input.notes?.trim()) {
      throw new BadRequestException("Descreva a decisão técnica da triagem.");
    }
    if (!decisionMatchesFailure(input.decision, call.failureType)) {
      throw new BadRequestException(
        "A decisão de reposição só se aplica a falhas de suprimento ou lacre.",
      );
    }
    const updated = await this.updateUnchangedCall(this.prisma, call, {
      status: ContingencyStatus.TRIAGED,
      decision: input.decision,
      triageNotes: input.notes?.trim() || null,
      triagedById: actorId,
      triagedAt: new Date(),
    });
    await this.eventBus.emit("contingency.call_triaged", {
      ...this.callEventScope(updated, actorId),
      decision: input.decision,
      from: call.status,
      to: updated.status,
      triagedAt: iso(updated.triagedAt) ?? new Date().toISOString(),
    });
    const context = await this.loadCallContext([updated]);
    return this.projectCall(updated, context, permissions);
  }

  async dispatch(
    id: string,
    input: DispatchContingencyCallInput,
    actorId: string,
    permissions: readonly string[],
  ): Promise<ContingencyCallDetail> {
    this.assertPermission(permissions, PERMISSIONS.contingency.dispatch);
    const call = await this.findCall(id);
    this.assertTransition(call, ContingencyStatus.DISPATCHED);
    const selectionError = validateDispatchSelection({
      decision: call.decision,
      assetId: input.assetId,
      supplies: input.supplies,
    });
    if (selectionError) throw new BadRequestException(selectionError);

    let result: DispatchResult;
    try {
      result = await this.prisma.$transaction(async (tx) => {
        const dispatched = await this.updateUnchangedCall(tx, call, {
          status: ContingencyStatus.DISPATCHED,
          dispatchNotes: input.notes?.trim() || null,
          dispatchedAt: new Date(),
        });
        let assetId: string | null = null;
        if (input.assetId) {
          const reservationId = await this.inventory.reserveContingencyUrna(
            tx,
            {
              assetId: input.assetId,
              zoneId: call.electoralZoneId,
              callCode: call.code,
              actorId,
            },
          );
          await tx.reserveUrnaAllocation.create({
            data: {
              callId: call.id,
              assetId: input.assetId,
              reservationId,
              reservedById: actorId,
            },
          });
          assetId = input.assetId;
        }

        const movements: DispatchResult["movements"] = [];
        const lowStocks: DispatchResult["lowStocks"] = [];
        const supplies = [...(input.supplies ?? [])].sort((left, right) => {
          const bySupply = left.supplyId.localeCompare(right.supplyId);
          return (
            bySupply ||
            this.dispatchScopeKey(call, left).localeCompare(
              this.dispatchScopeKey(call, right),
            )
          );
        });
        for (const supply of supplies) {
          const consumed = await this.consumeSupply(tx, call, supply, actorId);
          movements.push(consumed.movement);
          if (consumed.lowStock) lowStocks.push(consumed.lowStock);
        }

        return {
          assetId,
          movements,
          lowStocks,
          dispatchedAt: dispatched.dispatchedAt!,
        };
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException(
          "A urna reserva já está alocada para outro chamado ativo.",
        );
      }
      throw error;
    }

    await this.eventBus.emit("contingency.call_dispatched", {
      ...this.callEventScope(call, actorId, ContingencyStatus.DISPATCHED),
      assetId: result.assetId,
      supplyMovementIds: result.movements.map((movement) => movement.id),
      from: call.status,
      to: ContingencyStatus.DISPATCHED,
      dispatchedAt: result.dispatchedAt.toISOString(),
    });
    if (result.assetId) {
      await this.eventBus.emit("contingency.reserve_allocated", {
        ...this.callEventScope(call, actorId, ContingencyStatus.DISPATCHED),
        assetId: result.assetId,
        dispatchedAt: result.dispatchedAt.toISOString(),
      });
    }
    for (const { id: movementId, ...movement } of result.movements) {
      await this.eventBus.emit("contingency.supply_moved", {
        ...movement,
        entityId: movementId,
        actorId,
        kind: CriticalSupplyMovementKind.OUT,
        callId: call.id,
        pollingSectionId: call.pollingSectionId,
        status: ContingencyStatus.DISPATCHED,
      });
    }
    for (const lowStock of result.lowStocks) {
      await this.eventBus.emit("contingency.supply_stock_low", {
        entityId: lowStock.supplyId,
        actorId,
        supplyId: lowStock.supplyId,
        supplyKey: lowStock.supplyKey,
        scopeKey: lowStock.scopeKey,
        quantity: lowStock.quantity,
        minimumQuantity: lowStock.minimumQuantity,
      });
    }
    return this.findOne(id, permissions);
  }

  async swap(
    id: string,
    input: SwapUrnaInput,
    actorId: string,
    permissions: readonly string[],
  ): Promise<ContingencyCallDetail> {
    this.assertPermission(permissions, PERMISSIONS.contingency.dispatch);
    const call = await this.findCall(id);
    this.assertTransition(call, ContingencyStatus.SWAPPED);
    if (call.decision !== ContingencyDecision.REPLACE_URNA) {
      throw new BadRequestException(
        "A troca de urna exige decisão de substituição na triagem.",
      );
    }
    const assetError = validateSwapAssets(input);
    if (assetError) throw new BadRequestException(assetError);
    const sealError = validateSealNumbers(input);
    if (sealError) throw new BadRequestException(sealError);

    const updated = await this.prisma.$transaction(async (tx) => {
      await this.updateUnchangedCall(tx, call, {
        status: ContingencyStatus.SWAPPED,
        swappedAt: new Date(),
      });
      const allocation = await tx.reserveUrnaAllocation.findFirst({
        where: {
          callId: call.id,
          assetId: input.toAssetId,
          releasedAt: null,
        },
        select: { reservationId: true },
      });
      if (!allocation) {
        throw new BadRequestException(
          "A urna substituta não está alocada para este chamado.",
        );
      }
      const serialNumbers = await this.inventory.swapContingencyUrnas(tx, {
        fromAssetId: input.fromAssetId,
        toAssetId: input.toAssetId,
        reservationId: allocation.reservationId,
        pollingPlaceId: call.pollingPlaceId,
        callCode: call.code,
        actorId,
      });
      await tx.urnaSwap.create({
        data: {
          callId: call.id,
          fromAssetId: input.fromAssetId,
          toAssetId: input.toAssetId,
          ...serialNumbers,
          brokenSealNumber: input.brokenSealNumber.trim(),
          newSealNumber: input.newSealNumber.trim(),
          mrTransferred: input.mrTransferred,
          mrTransferNotes: input.mrTransferNotes?.trim() || null,
          performedById: actorId,
        },
      });
      return tx.contingencyCall.findUniqueOrThrow({
        where: { id },
        include: callInclude,
      });
    });

    await this.eventBus.emit("contingency.urna_swapped", {
      ...this.callEventScope(updated, actorId),
      fromAssetId: input.fromAssetId,
      toAssetId: input.toAssetId,
      mrTransferred: input.mrTransferred,
      from: call.status,
      to: updated.status,
      swappedAt: iso(updated.swappedAt) ?? new Date().toISOString(),
    });
    const context = await this.loadCallContext([updated]);
    return this.projectCall(updated, context, permissions);
  }

  async restore(
    id: string,
    input: RestoreContingencyCallInput,
    actorId: string,
    permissions: readonly string[],
  ): Promise<ContingencyCallDetail> {
    this.assertPermission(permissions, PERMISSIONS.contingency.close);
    const call = await this.findCall(id);
    this.assertTransition(call, ContingencyStatus.RESTORED);
    if (!input.confirmed || input.notes.trim().length < 5) {
      throw new BadRequestException(
        "Confirme o restabelecimento da votação e informe uma observação.",
      );
    }
    if (
      call.decision === ContingencyDecision.REPLACE_URNA &&
      call.status !== ContingencyStatus.SWAPPED
    ) {
      throw new ConflictException(
        "Registre a troca de urna antes de confirmar o restabelecimento.",
      );
    }
    const restoredAt = new Date();
    const updated = await this.updateUnchangedCall(this.prisma, call, {
      status: ContingencyStatus.RESTORED,
      restoredAt,
      restoredById: actorId,
      restorationNotes: input.notes.trim(),
    });
    const mttr = contingencyMttrMinutes({
      reportedAt: updated.reportedAt,
      restoredAt,
    });
    await this.eventBus.emit("contingency.voting_restored", {
      ...this.callEventScope(updated, actorId),
      from: call.status,
      to: updated.status,
      restoredAt: restoredAt.toISOString(),
      mttrMinutes: mttr ?? 0,
    });
    const context = await this.loadCallContext([updated]);
    return this.projectCall(updated, context, permissions);
  }

  async close(
    id: string,
    input: CloseContingencyCallInput,
    actorId: string,
    permissions: readonly string[],
  ): Promise<ContingencyCallDetail> {
    this.assertPermission(permissions, PERMISSIONS.contingency.close);
    const call = await this.findCall(id);
    this.assertTransition(call, ContingencyStatus.CLOSED);
    if (
      !call.restoredAt ||
      input.summary.trim().length < 10 ||
      input.decisions.trim().length < 5
    ) {
      throw new BadRequestException(
        "O encerramento exige restauração, resumo e decisões na ata.",
      );
    }
    const signerError = validateActSigners(input.signers);
    if (signerError) throw new BadRequestException(signerError);
    const closedAt = new Date();
    const signers = input.signers.map((signer) => ({
      name: signer.name.trim(),
      role: signer.role.trim(),
      acceptedAt: closedAt.toISOString(),
    }));

    const updated = await this.prisma.$transaction(async (tx) => {
      await this.updateUnchangedCall(tx, call, {
        status: ContingencyStatus.CLOSED,
        closedAt,
        closedById: actorId,
      });
      await tx.contingencyAct.create({
        data: {
          callId: call.id,
          summary: input.summary.trim(),
          decisions: input.decisions.trim(),
          signers: signers as unknown as Prisma.InputJsonValue,
          closedById: actorId,
          closedAt,
        },
      });
      await this.releaseAllocations(
        tx,
        call,
        closedAt,
        "Chamado de contingência encerrado.",
      );
      return tx.contingencyCall.findUniqueOrThrow({
        where: { id },
        include: callInclude,
      });
    });

    await this.eventBus.emit("contingency.call_closed", {
      ...this.callEventScope(updated, actorId),
      actId: updated.act!.id,
      signerCount: signers.length,
      from: call.status,
      to: updated.status,
      closedAt: closedAt.toISOString(),
    });
    const context = await this.loadCallContext([updated]);
    return this.projectCall(updated, context, permissions);
  }

  async cancel(
    id: string,
    input: CancelContingencyCallInput,
    actorId: string,
    permissions: readonly string[],
  ): Promise<ContingencyCallDetail> {
    this.assertPermission(permissions, PERMISSIONS.contingency.close);
    const call = await this.findCall(id);
    this.assertTransition(call, ContingencyStatus.CANCELLED);
    if (input.reason.trim().length < 5) {
      throw new BadRequestException("Informe o motivo do cancelamento.");
    }
    const cancelledAt = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      await this.updateUnchangedCall(tx, call, {
        status: ContingencyStatus.CANCELLED,
        cancelledAt,
        cancelledById: actorId,
        cancellationReason: input.reason.trim(),
      });
      await this.releaseAllocations(
        tx,
        call,
        cancelledAt,
        "Chamado de contingência cancelado.",
      );
      return tx.contingencyCall.findUniqueOrThrow({
        where: { id },
        include: callInclude,
      });
    });
    await this.eventBus.emit("contingency.call_cancelled", {
      ...this.callEventScope(updated, actorId),
      from: call.status,
      to: updated.status,
      cancelledAt: cancelledAt.toISOString(),
    });
    const context = await this.loadCallContext([updated]);
    return this.projectCall(updated, context, permissions);
  }

  async listSupplies(
    query: SupplyQueryDto,
    permissions: readonly string[],
  ): Promise<CriticalSupplyRecord[]> {
    this.assertPermission(permissions, PERMISSIONS.contingency.read);
    const where: Prisma.CriticalSupplyWhereInput = {};
    if (query.search) {
      where.OR = [
        { key: { contains: query.search, mode: "insensitive" } },
        { name: { contains: query.search, mode: "insensitive" } },
      ];
    }
    if (query.active === "true" || query.active === "false") {
      where.active = query.active === "true";
    }
    const supplies = await this.prisma.criticalSupply.findMany({
      where,
      include: supplyInclude,
      orderBy: [{ active: "desc" }, { name: "asc" }],
      take: 300,
    });
    const stockContext = await this.loadStockContext(
      supplies.flatMap((supply) => supply.stocks),
    );
    return supplies.map((supply) => this.projectSupply(supply, stockContext));
  }

  async createSupply(
    input: CreateCriticalSupplyInput,
    permissions: readonly string[],
  ): Promise<CriticalSupplyRecord> {
    this.assertPermission(permissions, PERMISSIONS.contingency.supplies);
    const key = normalizeSupplyKey(input.key);
    if (key.length < 2) {
      throw new BadRequestException(
        "Informe uma chave válida para o suprimento.",
      );
    }
    const name = input.name.trim();
    const unit = input.unit.trim();
    if (name.length < 2 || !unit) {
      throw new BadRequestException(
        "Informe o nome e a unidade do suprimento.",
      );
    }
    try {
      const supply = await this.prisma.criticalSupply.create({
        data: { key, name, unit },
        include: supplyInclude,
      });
      const context = await this.loadStockContext(supply.stocks);
      return this.projectSupply(supply, context);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException("Já existe um suprimento com esta chave.");
      }
      throw error;
    }
  }

  async updateSupply(
    id: string,
    input: UpdateCriticalSupplyInput,
    permissions: readonly string[],
  ): Promise<CriticalSupplyRecord> {
    this.assertPermission(permissions, PERMISSIONS.contingency.supplies);
    const name = input.name?.trim();
    const unit = input.unit?.trim();
    if ((name !== undefined && name.length < 2) || unit === "") {
      throw new BadRequestException(
        "Informe o nome e a unidade do suprimento.",
      );
    }
    const existing = await this.prisma.criticalSupply.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException("Suprimento não encontrado.");
    const supply = await this.prisma.criticalSupply.update({
      where: { id },
      data: {
        name,
        unit,
        active: input.active,
      },
      include: supplyInclude,
    });
    const context = await this.loadStockContext(supply.stocks);
    return this.projectSupply(supply, context);
  }

  async upsertStock(
    supplyId: string,
    input: UpsertCriticalSupplyStockInput,
    actorId: string,
    permissions: readonly string[],
  ): Promise<CriticalSupplyStockRecord> {
    this.assertPermission(permissions, PERMISSIONS.contingency.supplies);
    const scopeError = validateStockScope(input);
    if (scopeError) throw new BadRequestException(scopeError);
    const supply = await this.prisma.criticalSupply.findUnique({
      where: { id: supplyId },
      select: { id: true, key: true, active: true },
    });
    if (!supply) throw new NotFoundException("Suprimento não encontrado.");
    if (!supply.active) {
      throw new BadRequestException("Suprimento inativo não recebe estoque.");
    }
    const scope = await this.resolveScope(input);
    const scopeKey = supplyScopeKey(scope);
    const result = await this.prisma.$transaction(async (tx) => {
      await this.lockStock(tx, supplyId, scopeKey);
      const stock = await tx.criticalSupplyStock.upsert({
        where: { supplyId_scopeKey: { supplyId, scopeKey } },
        update: {
          quantity: input.quantity,
          minimumQuantity: input.minimumQuantity,
          electoralZoneId: scope.electoralZoneId,
          pollingPlaceId: scope.pollingPlaceId,
        },
        create: {
          supplyId,
          scopeKey,
          electoralZoneId: scope.electoralZoneId,
          pollingPlaceId: scope.pollingPlaceId,
          quantity: input.quantity,
          minimumQuantity: input.minimumQuantity,
        },
      });
      const movement = await tx.criticalSupplyMovement.create({
        data: {
          supplyId,
          stockId: stock.id,
          kind: CriticalSupplyMovementKind.ADJUSTMENT,
          quantity: input.quantity,
          balanceAfter: input.quantity,
          reason: "Configuração de estoque crítico.",
          actorId,
        },
      });
      return { stock, movement };
    });
    await this.eventBus.emit("contingency.supply_moved", {
      entityId: result.movement.id,
      actorId,
      supplyId,
      supplyKey: supply.key,
      kind: result.movement.kind,
      quantity: result.movement.quantity,
      balanceAfter: result.movement.balanceAfter,
      scopeKey,
    });
    if (
      isCriticalStockLow({
        quantity: result.stock.quantity,
        minimumQuantity: result.stock.minimumQuantity,
      })
    ) {
      await this.eventBus.emit("contingency.supply_stock_low", {
        entityId: supplyId,
        actorId,
        supplyId,
        supplyKey: supply.key,
        scopeKey,
        quantity: result.stock.quantity,
        minimumQuantity: result.stock.minimumQuantity,
      });
    }
    const context = await this.loadStockContext([result.stock]);
    return this.projectStock(result.stock, context);
  }

  async recordMovement(
    supplyId: string,
    input: RecordCriticalSupplyMovementInput,
    actorId: string,
    permissions: readonly string[],
  ): Promise<CriticalSupplyMovementRecord> {
    this.assertPermission(permissions, PERMISSIONS.contingency.supplies);
    const scopeError = validateStockScope(input);
    if (scopeError) throw new BadRequestException(scopeError);
    const supply = await this.prisma.criticalSupply.findUnique({
      where: { id: supplyId },
      select: { id: true, key: true, name: true, unit: true, active: true },
    });
    if (!supply) throw new NotFoundException("Suprimento não encontrado.");
    if (!supply.active) {
      throw new BadRequestException("Suprimento inativo não aceita movimento.");
    }
    const call = input.callId
      ? await this.prisma.contingencyCall.findUnique({
          where: { id: input.callId },
          select: {
            id: true,
            status: true,
            pollingSectionId: true,
            electoralZoneId: true,
            pollingPlaceId: true,
          },
        })
      : null;
    if (input.callId && !call)
      throw new BadRequestException("Chamado de contingência inválido.");
    const scope = await this.resolveScope(input);
    const scopeKey = supplyScopeKey(scope);
    if (
      call &&
      ![
        "GLOBAL",
        `ZONE:${call.electoralZoneId}`,
        `PLACE:${call.pollingPlaceId}`,
      ].includes(scopeKey)
    ) {
      throw new BadRequestException(
        "O estoque deve ser global ou pertencer à zona ou ao local do chamado.",
      );
    }
    if (
      input.reason.trim().length < 3 ||
      (input.kind !== CriticalSupplyMovementKind.ADJUSTMENT &&
        input.quantity === 0)
    ) {
      throw new BadRequestException(
        "Informe o motivo e uma quantidade válida para o movimento.",
      );
    }

    const result = await this.prisma.$transaction(async (tx) => {
      await this.lockStock(tx, supplyId, scopeKey);
      let stock = await tx.criticalSupplyStock.findUnique({
        where: { supplyId_scopeKey: { supplyId, scopeKey } },
      });
      if (!stock) {
        if (input.kind === CriticalSupplyMovementKind.OUT) {
          throw new ConflictException(
            "Não existe estoque configurado para este escopo.",
          );
        }
        stock = await tx.criticalSupplyStock.create({
          data: {
            supplyId,
            scopeKey,
            electoralZoneId: scope.electoralZoneId,
            pollingPlaceId: scope.pollingPlaceId,
            quantity: 0,
            minimumQuantity: 0,
          },
        });
      }
      const balanceAfter = supplyBalanceAfter({
        kind: input.kind,
        quantity: input.quantity,
        currentQuantity: stock.quantity,
      });
      if (balanceAfter < 0) {
        throw new ConflictException("O movimento deixaria o estoque negativo.");
      }
      const updatedStock = await tx.criticalSupplyStock.update({
        where: { id: stock.id },
        data: { quantity: balanceAfter },
      });
      const movement = await tx.criticalSupplyMovement.create({
        data: {
          supplyId,
          stockId: stock.id,
          callId: input.callId ?? null,
          kind: input.kind,
          quantity: input.quantity,
          balanceAfter,
          reason: input.reason.trim(),
          actorId,
        },
      });
      return { movement, stock: updatedStock };
    });

    await this.eventBus.emit("contingency.supply_moved", {
      entityId: result.movement.id,
      actorId,
      supplyId,
      supplyKey: supply.key,
      kind: result.movement.kind,
      quantity: result.movement.quantity,
      balanceAfter: result.movement.balanceAfter,
      scopeKey,
      callId: input.callId ?? null,
      pollingSectionId: call?.pollingSectionId,
      status: call?.status,
    });
    if (
      isCriticalStockLow({
        quantity: result.stock.quantity,
        minimumQuantity: result.stock.minimumQuantity,
      })
    ) {
      await this.eventBus.emit("contingency.supply_stock_low", {
        entityId: supplyId,
        actorId,
        supplyId,
        supplyKey: supply.key,
        scopeKey,
        quantity: result.stock.quantity,
        minimumQuantity: result.stock.minimumQuantity,
      });
    }
    return {
      id: result.movement.id,
      supplyId,
      supply: {
        id: supply.id,
        key: supply.key,
        name: supply.name,
        unit: supply.unit,
        active: supply.active,
      },
      stockId: result.stock.id,
      callId: input.callId ?? null,
      kind: result.movement.kind,
      quantity: result.movement.quantity,
      balanceAfter: result.movement.balanceAfter,
      reason: result.movement.reason,
      actorId,
      actor: await this.loadUser(actorId),
      createdAt: result.movement.createdAt.toISOString(),
    };
  }

  async reserves(
    query: ReserveQueryDto,
    permissions: readonly string[],
  ): Promise<ReserveUrnaRecord[]> {
    this.assertPermission(permissions, PERMISSIONS.contingency.read);
    const where = this.reserveWhere(query, true);

    const assets = await this.prisma.asset.findMany({
      where,
      include: {
        electoralZone: {
          select: {
            id: true,
            number: true,
            name: true,
            municipality: true,
            state: true,
          },
        },
        pollingPlace: {
          select: {
            id: true,
            name: true,
            district: true,
            city: true,
            state: true,
          },
        },
      },
      orderBy: { assetTag: "asc" },
      take: 500,
    });
    const assetIds = assets.map((asset) => asset.id);
    const activeAllocations =
      assetIds.length > 0
        ? await this.prisma.reserveUrnaAllocation.findMany({
            where: { assetId: { in: assetIds }, releasedAt: null },
            select: {
              assetId: true,
              callId: true,
              call: { select: { code: true } },
            },
          })
        : [];
    const allocationMap = new Map(
      activeAllocations.map((allocation) => [allocation.assetId, allocation]),
    );
    return assets.map((asset) => {
      const allocation = allocationMap.get(asset.id);
      return {
        id: asset.id,
        assetTag: asset.assetTag,
        name: asset.name,
        serialNumber: asset.serialNumber,
        condition: asset.condition,
        status: asset.status,
        electoralZoneId: asset.electoralZoneId,
        pollingPlaceId: asset.pollingPlaceId,
        electoralZone: asset.electoralZone,
        pollingPlace: asset.pollingPlace,
        allocatedCallId: allocation?.callId ?? null,
        allocatedCallCode: allocation?.call.code ?? null,
      };
    });
  }

  private callEventScope(
    call: CallWithRelations,
    actorId: string,
    status = call.status,
  ) {
    return {
      entityId: call.id,
      callId: call.id,
      actorId,
      code: call.code,
      electionId: call.electionId,
      electoralZoneId: call.electoralZoneId,
      pollingPlaceId: call.pollingPlaceId,
      pollingSectionId: call.pollingSectionId,
      status,
    };
  }

  private buildCallWhere(
    query: ContingencyQueryDto,
  ): Prisma.ContingencyCallWhereInput {
    const where: Prisma.ContingencyCallWhereInput = {};
    if (query.search) {
      where.OR = [
        { code: { contains: query.search, mode: "insensitive" } },
        { description: { contains: query.search, mode: "insensitive" } },
      ];
    }
    if (query.electionId) where.electionId = query.electionId;
    if (query.electoralZoneId) where.electoralZoneId = query.electoralZoneId;
    if (query.pollingPlaceId) where.pollingPlaceId = query.pollingPlaceId;
    if (query.pollingSectionId) where.pollingSectionId = query.pollingSectionId;
    if (query.status) where.status = query.status;
    if (query.severity) where.severity = query.severity;
    if (query.failureType) where.failureType = query.failureType;
    if (query.overdue === "true") {
      where.AND = { status: { notIn: terminalStatuses }, restoredAt: null };
      where.slaDeadline = { lt: new Date() };
    }
    if (query.from || query.to) {
      where.reportedAt = {};
      if (query.from) where.reportedAt.gte = new Date(query.from);
      if (query.to) where.reportedAt.lte = new Date(query.to);
    }
    return where;
  }

  private async findCall(id: string): Promise<CallWithRelations> {
    const call = await this.prisma.contingencyCall.findUnique({
      where: { id },
      include: callInclude,
    });
    if (!call)
      throw new NotFoundException("Chamado de contingência não encontrado.");
    return call;
  }

  private assertTransition(
    call: CallWithRelations,
    target: ContingencyStatus,
  ): void {
    if (!canTransitionContingency(asSharedStatus(call.status), target)) {
      throw new ConflictException(
        `Transição inválida de ${CONTINGENCY_STATUS_LABELS[call.status]} para ${CONTINGENCY_STATUS_LABELS[target]}.`,
      );
    }
  }

  private assertPermission(
    permissions: readonly string[],
    permission: string,
  ): void {
    if (!permissions.includes(permission)) {
      throw new ForbiddenException(
        "Permissão insuficiente para esta operação.",
      );
    }
  }

  private async resolveSection(
    electionId: string,
    pollingSectionId: string,
  ): Promise<SectionContext> {
    const section = await this.prisma.pollingSection.findUnique({
      where: { id: pollingSectionId },
      include: {
        pollingPlace: {
          include: { electoralZone: true },
        },
      },
    });
    if (!section) throw new BadRequestException("Seção eleitoral inválida.");
    const place = section.pollingPlace;
    const zone = place.electoralZone;
    if (zone.electionId !== electionId) {
      throw new BadRequestException(
        "A seção informada não pertence ao pleito selecionado.",
      );
    }
    return {
      electionId,
      electoralZoneId: zone.id,
      pollingPlaceId: place.id,
      pollingSectionId: section.id,
    };
  }

  private async assertIncident(
    incidentId: string,
    electionId: string,
  ): Promise<void> {
    const incident = await this.prisma.incident.findUnique({
      where: { id: incidentId },
      select: { id: true, electionId: true },
    });
    if (!incident || incident.electionId !== electionId) {
      throw new BadRequestException("Incidente inválido para este pleito.");
    }
  }

  private async nextCode(
    tx: Prisma.TransactionClient,
    year: number,
  ): Promise<string> {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(8472, ${year}::integer)::text`;
    const prefix = `CT-${year}-`;
    const last = await tx.contingencyCall.findFirst({
      where: { code: { startsWith: prefix } },
      orderBy: { code: "desc" },
      select: { code: true },
    });
    const lastSequence = last
      ? Number.parseInt(last.code.slice(prefix.length), 10)
      : 0;
    let sequence = Number.isFinite(lastSequence) ? lastSequence + 1 : 1;
    while (sequence < 10_000) {
      const code = contingencyCode(year, sequence);
      const exists = await tx.contingencyCall.findUnique({
        where: { code },
        select: { id: true },
      });
      if (!exists) return code;
      sequence += 1;
    }
    throw new ConflictException(
      "A sequência anual de chamados de contingência esgotou.",
    );
  }

  private async updateUnchangedCall(
    db: Prisma.TransactionClient,
    call: CallWithRelations,
    data: Prisma.ContingencyCallUncheckedUpdateInput,
  ): Promise<CallWithRelations> {
    try {
      return await db.contingencyCall.update({
        where: { id: call.id, status: call.status, updatedAt: call.updatedAt },
        data,
        include: callInclude,
      });
    } catch (error) {
      if (isRecordNotFoundError(error)) {
        throw new ConflictException(
          "O chamado mudou durante a operação. Atualize e tente novamente.",
        );
      }
      throw error;
    }
  }

  private async releaseAllocations(
    tx: Prisma.TransactionClient,
    call: CallWithRelations,
    releasedAt: Date,
    releaseReason: string,
  ): Promise<void> {
    await tx.reserveUrnaAllocation.updateMany({
      where: { callId: call.id, releasedAt: null },
      data: { releasedAt, releaseReason },
    });
    await this.inventory.releaseContingencyReservations(
      tx,
      call.allocations
        .filter((allocation) => !allocation.releasedAt)
        .map((allocation) => allocation.reservationId),
      releasedAt,
    );
  }

  private async consumeSupply(
    tx: Prisma.TransactionClient,
    call: CallWithRelations,
    input: DispatchSupplyInput,
    actorId: string,
  ): Promise<{
    movement: DispatchResult["movements"][number];
    lowStock?: DispatchResult["lowStocks"][number];
  }> {
    const supply = await tx.criticalSupply.findUnique({
      where: { id: input.supplyId },
      select: { id: true, key: true, name: true, unit: true, active: true },
    });
    if (!supply) throw new BadRequestException("Suprimento não encontrado.");
    if (!supply.active) {
      throw new BadRequestException(
        "Suprimento inativo não pode ser despachado.",
      );
    }
    const scopeKey = this.dispatchScopeKey(call, input);
    if (
      ![
        "GLOBAL",
        `ZONE:${call.electoralZoneId}`,
        `PLACE:${call.pollingPlaceId}`,
      ].includes(scopeKey)
    ) {
      throw new BadRequestException(
        "O estoque deve ser global ou pertencer à zona ou ao local do chamado.",
      );
    }
    await this.lockStock(tx, input.supplyId, scopeKey);
    const stock = await tx.criticalSupplyStock.findUnique({
      where: { supplyId_scopeKey: { supplyId: input.supplyId, scopeKey } },
    });
    if (!stock) {
      throw new ConflictException(
        `Não há estoque de ${supply.name} no escopo ${scopeKey}.`,
      );
    }
    const balanceAfter = supplyBalanceAfter({
      kind: CriticalSupplyMovementKind.OUT,
      quantity: input.quantity,
      currentQuantity: stock.quantity,
    });
    if (balanceAfter < 0) {
      throw new ConflictException(
        `Estoque insuficiente de ${supply.name}: disponível ${stock.quantity}, solicitado ${input.quantity}.`,
      );
    }
    await tx.criticalSupplyStock.update({
      where: { id: stock.id },
      data: { quantity: balanceAfter },
    });
    const movement = await tx.criticalSupplyMovement.create({
      data: {
        supplyId: input.supplyId,
        stockId: stock.id,
        callId: call.id,
        kind: CriticalSupplyMovementKind.OUT,
        quantity: input.quantity,
        balanceAfter,
        reason: `Despacho do chamado ${call.code}.`,
        actorId,
      },
    });
    return {
      movement: {
        id: movement.id,
        supplyId: supply.id,
        supplyKey: supply.key,
        quantity: movement.quantity,
        balanceAfter: movement.balanceAfter,
        scopeKey,
      },
      lowStock: isCriticalStockLow({
        quantity: balanceAfter,
        minimumQuantity: stock.minimumQuantity,
      })
        ? {
            supplyId: supply.id,
            supplyKey: supply.key,
            scopeKey,
            quantity: balanceAfter,
            minimumQuantity: stock.minimumQuantity,
          }
        : undefined,
    };
  }

  private dispatchScopeKey(
    call: CallWithRelations,
    supply: DispatchSupplyInput,
  ): string {
    return (
      supply.scopeKey ??
      supplyScopeKey({
        electoralZoneId: supply.electoralZoneId ?? call.electoralZoneId,
        pollingPlaceId: supply.pollingPlaceId,
      })
    );
  }

  private async lockStock(
    tx: Prisma.TransactionClient,
    supplyId: string,
    scopeKey: string,
  ): Promise<void> {
    const key = `${supplyId}:${scopeKey}`;
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(8473, hashtext(${key}))::text`;
  }

  private async resolveScope(input: {
    electoralZoneId?: string | null;
    pollingPlaceId?: string | null;
  }): Promise<{
    electoralZoneId: string | null;
    pollingPlaceId: string | null;
  }> {
    let electoralZoneId = input.electoralZoneId?.trim() || null;
    const pollingPlaceId = input.pollingPlaceId?.trim() || null;
    if (pollingPlaceId) {
      const place = await this.prisma.pollingPlace.findUnique({
        where: { id: pollingPlaceId },
        select: { id: true, electoralZoneId: true },
      });
      if (!place) throw new BadRequestException("Local de votação inválido.");
      if (electoralZoneId && place.electoralZoneId !== electoralZoneId) {
        throw new BadRequestException(
          "O local de votação não pertence à zona informada.",
        );
      }
      electoralZoneId = place.electoralZoneId;
    } else if (electoralZoneId) {
      const zone = await this.prisma.electoralZone.findUnique({
        where: { id: electoralZoneId },
        select: { id: true },
      });
      if (!zone) throw new BadRequestException("Zona eleitoral inválida.");
    }
    return { electoralZoneId, pollingPlaceId };
  }

  private async countAvailableReserves(input: {
    electionId?: string;
    electoralZoneId?: string;
  }): Promise<number> {
    return this.prisma.asset.count({ where: this.reserveWhere(input, false) });
  }

  private reserveWhere(
    input: ReserveQueryDto,
    includeContingencyAllocations: boolean,
  ): Prisma.AssetWhereInput {
    return {
      type: { key: "VOTING_MACHINE" },
      status: AssetStatus.AVAILABLE,
      condition: { in: [AssetCondition.GOOD, AssetCondition.ATTENTION] },
      electoralZone: input.electionId
        ? { electionId: input.electionId }
        : undefined,
      electoralZoneId: input.electoralZoneId,
      pollingPlaceId: input.pollingPlaceId,
      reservations: {
        none: {
          status: {
            in: [
              AssetReservationStatus.APPROVED,
              AssetReservationStatus.REQUESTED,
            ],
          },
          endsAt: { gt: new Date() },
          contingencyAllocation: includeContingencyAllocations
            ? null
            : undefined,
        },
      },
      maintenances: {
        none: {
          status: {
            in: [
              AssetMaintenanceStatus.OPEN,
              AssetMaintenanceStatus.IN_PROGRESS,
            ],
          },
        },
      },
      assignments: {
        none: { kind: AssetAssignmentKind.CUSTODY, endedAt: null },
      },
    };
  }

  private async loadCallContext(
    calls: ReadonlyArray<CallWithRelations>,
  ): Promise<CallContext> {
    const electionIds = [...new Set(calls.map((call) => call.electionId))];
    const zoneIds = [...new Set(calls.map((call) => call.electoralZoneId))];
    const placeIds = [...new Set(calls.map((call) => call.pollingPlaceId))];
    const sectionIds = [...new Set(calls.map((call) => call.pollingSectionId))];
    const incidentIds = [
      ...new Set(
        calls
          .map((call) => call.incidentId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    const userIds = [
      ...new Set(
        calls.flatMap((call) =>
          [
            call.reportedById,
            call.triagedById,
            call.restoredById,
            call.closedById,
            call.cancelledById,
            ...call.allocations.map((allocation) => allocation.reservedById),
            ...call.swaps.map((swap) => swap.performedById),
            ...call.supplyMovements.map((movement) => movement.actorId),
          ].filter((id): id is string => Boolean(id)),
        ),
      ),
    ];
    const assetIds = [
      ...new Set(
        calls.flatMap((call) => [
          ...call.allocations.map((allocation) => allocation.assetId),
          ...call.swaps.flatMap((swap) => [swap.fromAssetId, swap.toAssetId]),
        ]),
      ),
    ];

    const [elections, zones, places, sections, incidents, users, assets] =
      await Promise.all([
        electionIds.length
          ? this.prisma.election.findMany({
              where: { id: { in: electionIds } },
              select: { id: true, name: true, year: true },
            })
          : [],
        zoneIds.length
          ? this.prisma.electoralZone.findMany({
              where: { id: { in: zoneIds } },
              select: {
                id: true,
                number: true,
                name: true,
                municipality: true,
                state: true,
              },
            })
          : [],
        placeIds.length
          ? this.prisma.pollingPlace.findMany({
              where: { id: { in: placeIds } },
              select: {
                id: true,
                name: true,
                district: true,
                city: true,
                state: true,
              },
            })
          : [],
        sectionIds.length
          ? this.prisma.pollingSection.findMany({
              where: { id: { in: sectionIds } },
              select: { id: true, number: true, registeredVoters: true },
            })
          : [],
        incidentIds.length
          ? this.prisma.incident.findMany({
              where: { id: { in: incidentIds } },
              select: {
                id: true,
                code: true,
                title: true,
                severity: true,
                status: true,
              },
            })
          : [],
        userIds.length
          ? this.prisma.user.findMany({
              where: { id: { in: userIds } },
              select: { id: true, name: true, email: true },
            })
          : [],
        assetIds.length
          ? this.prisma.asset.findMany({
              where: { id: { in: assetIds } },
              select: {
                id: true,
                assetTag: true,
                name: true,
                serialNumber: true,
                condition: true,
                status: true,
                electoralZoneId: true,
                pollingPlaceId: true,
              },
            })
          : [],
      ]);

    return {
      elections: new Map(elections.map((election) => [election.id, election])),
      zones: new Map(zones.map((zone) => [zone.id, zone])),
      places: new Map(places.map((place) => [place.id, place])),
      sections: new Map(sections.map((section) => [section.id, section])),
      incidents: new Map(incidents.map((incident) => [incident.id, incident])),
      users: new Map(users.map((user) => [user.id, user])),
      assets: new Map(assets.map((asset) => [asset.id, asset])),
    };
  }

  private async loadStockContext(
    stocks: ReadonlyArray<{
      electoralZoneId?: string | null;
      pollingPlaceId?: string | null;
    }>,
  ): Promise<StockContext> {
    const zoneIds = [
      ...new Set(
        stocks
          .map((stock) => stock.electoralZoneId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    const placeIds = [
      ...new Set(
        stocks
          .map((stock) => stock.pollingPlaceId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    const [zones, places] = await Promise.all([
      zoneIds.length
        ? this.prisma.electoralZone.findMany({
            where: { id: { in: zoneIds } },
            select: {
              id: true,
              number: true,
              name: true,
              municipality: true,
              state: true,
            },
          })
        : [],
      placeIds.length
        ? this.prisma.pollingPlace.findMany({
            where: { id: { in: placeIds } },
            select: {
              id: true,
              name: true,
              district: true,
              city: true,
              state: true,
            },
          })
        : [],
    ]);
    return {
      zones: new Map(zones.map((zone) => [zone.id, zone])),
      places: new Map(places.map((place) => [place.id, place])),
    };
  }

  private projectCall(
    call: CallWithRelations,
    context: CallContext,
    permissions: readonly string[],
  ): ContingencyCallRecord {
    const now = new Date();
    const status = asSharedStatus(call.status);
    const allocations: ReserveUrnaAllocationRecord[] = call.allocations.map(
      (allocation) => ({
        id: allocation.id,
        assetId: allocation.assetId,
        reservedById: allocation.reservedById,
        reservedBy: context.users.get(allocation.reservedById) ?? null,
        allocatedAt: allocation.allocatedAt.toISOString(),
        releasedAt: iso(allocation.releasedAt),
        releaseReason: allocation.releaseReason,
        asset: context.assets.get(allocation.assetId) ?? null,
      }),
    );
    const swaps: UrnaSwapRecord[] = call.swaps.map((swap) => ({
      id: swap.id,
      fromAssetId: swap.fromAssetId,
      toAssetId: swap.toAssetId,
      fromSerialNumber: swap.fromSerialNumber,
      toSerialNumber: swap.toSerialNumber,
      fromAsset: context.assets.get(swap.fromAssetId) ?? null,
      toAsset: context.assets.get(swap.toAssetId) ?? null,
      brokenSealNumber: swap.brokenSealNumber,
      newSealNumber: swap.newSealNumber,
      mrTransferred: swap.mrTransferred,
      mrTransferNotes: swap.mrTransferNotes,
      performedById: swap.performedById,
      performedBy: context.users.get(swap.performedById) ?? null,
      performedAt: swap.performedAt.toISOString(),
    }));
    const supplyMovements: CriticalSupplyMovementRecord[] =
      call.supplyMovements.map((movement) => ({
        id: movement.id,
        supplyId: movement.supplyId,
        supply: movement.supply,
        stockId: movement.stockId,
        callId: movement.callId,
        kind: movement.kind,
        quantity: movement.quantity,
        balanceAfter: movement.balanceAfter,
        reason: movement.reason,
        actorId: movement.actorId,
        actor: context.users.get(movement.actorId) ?? null,
        createdAt: movement.createdAt.toISOString(),
      }));
    const act: ContingencyActRecord | null = call.act
      ? {
          id: call.act.id,
          summary: call.act.summary,
          decisions: call.act.decisions,
          signers: parseActSigners(call.act.signers),
          closedById: call.act.closedById,
          closedBy: context.users.get(call.act.closedById) ?? null,
          closedAt: call.act.closedAt.toISOString(),
          createdAt: call.act.createdAt.toISOString(),
        }
      : null;

    return {
      id: call.id,
      code: call.code,
      electionId: call.electionId,
      electoralZoneId: call.electoralZoneId,
      pollingPlaceId: call.pollingPlaceId,
      pollingSectionId: call.pollingSectionId,
      incidentId: call.incidentId,
      failureType: call.failureType,
      severity: call.severity,
      status: call.status,
      decision: call.decision,
      description: call.description,
      triageNotes: call.triageNotes,
      dispatchNotes: call.dispatchNotes,
      reportedById: call.reportedById,
      reportedBy: call.reportedById
        ? (context.users.get(call.reportedById) ?? null)
        : null,
      reportedAt: call.reportedAt.toISOString(),
      triagedById: call.triagedById,
      triagedBy: call.triagedById
        ? (context.users.get(call.triagedById) ?? null)
        : null,
      triagedAt: iso(call.triagedAt),
      dispatchedAt: iso(call.dispatchedAt),
      swappedAt: iso(call.swappedAt),
      restoredById: call.restoredById,
      restoredBy: call.restoredById
        ? (context.users.get(call.restoredById) ?? null)
        : null,
      restoredAt: iso(call.restoredAt),
      restorationNotes: call.restorationNotes,
      closedById: call.closedById,
      closedBy: call.closedById
        ? (context.users.get(call.closedById) ?? null)
        : null,
      closedAt: iso(call.closedAt),
      cancelledById: call.cancelledById,
      cancelledBy: call.cancelledById
        ? (context.users.get(call.cancelledById) ?? null)
        : null,
      cancelledAt: iso(call.cancelledAt),
      cancellationReason: call.cancellationReason,
      slaDeadline: iso(call.slaDeadline),
      createdAt: call.createdAt.toISOString(),
      updatedAt: call.updatedAt.toISOString(),
      urgency: deriveContingencyUrgency({
        status,
        slaDeadline: call.slaDeadline,
        now,
      }),
      mttrMinutes: contingencyMttrMinutes({
        reportedAt: call.reportedAt,
        restoredAt: call.restoredAt,
      }),
      election: context.elections.get(call.electionId) ?? null,
      electoralZone: context.zones.get(call.electoralZoneId) ?? null,
      pollingPlace: context.places.get(call.pollingPlaceId) ?? null,
      pollingSection: context.sections.get(call.pollingSectionId) ?? null,
      incident: call.incidentId
        ? (context.incidents.get(call.incidentId) ?? null)
        : null,
      allocations,
      swaps,
      supplyMovements,
      act,
      availableActions: availableContingencyActions({ status, permissions }),
    };
  }

  private projectCallListItem(
    call: CallWithRelations,
    context: CallContext,
    permissions: readonly string[],
  ): ContingencyCallListItem {
    const status = asSharedStatus(call.status);
    return {
      id: call.id,
      code: call.code,
      failureType: call.failureType,
      severity: call.severity,
      status: call.status,
      decision: call.decision,
      reportedAt: call.reportedAt.toISOString(),
      slaDeadline: iso(call.slaDeadline),
      urgency: deriveContingencyUrgency({
        status,
        slaDeadline: call.slaDeadline,
        now: new Date(),
      }),
      pollingSectionNumber:
        context.sections.get(call.pollingSectionId)?.number ?? null,
      pollingPlaceName: context.places.get(call.pollingPlaceId)?.name ?? null,
      electoralZoneName: context.zones.get(call.electoralZoneId)?.name ?? null,
      electionName: context.elections.get(call.electionId)?.name ?? null,
      reserveAssetTag:
        context.assets.get(call.allocations[0]?.assetId ?? "")?.assetTag ??
        null,
      availableActions: availableContingencyActions({ status, permissions }),
    };
  }

  private projectStock(
    stock: {
      id: string;
      supplyId: string;
      scopeKey: string;
      electoralZoneId: string | null;
      pollingPlaceId: string | null;
      quantity: number;
      minimumQuantity: number;
      updatedAt: Date;
      supply?: CriticalSupplySummary;
    },
    context: StockContext,
  ): CriticalSupplyStockRecord {
    return {
      id: stock.id,
      supplyId: stock.supplyId,
      supply: stock.supply ?? null,
      scopeKey: stock.scopeKey,
      electoralZoneId: stock.electoralZoneId,
      pollingPlaceId: stock.pollingPlaceId,
      electoralZone: stock.electoralZoneId
        ? (context.zones.get(stock.electoralZoneId) ?? null)
        : null,
      pollingPlace: stock.pollingPlaceId
        ? (context.places.get(stock.pollingPlaceId) ?? null)
        : null,
      quantity: stock.quantity,
      minimumQuantity: stock.minimumQuantity,
      low: isCriticalStockLow({
        quantity: stock.quantity,
        minimumQuantity: stock.minimumQuantity,
      }),
      updatedAt: stock.updatedAt.toISOString(),
    };
  }

  private projectSupply(
    supply: SupplyWithMovements,
    context: StockContext,
  ): CriticalSupplyRecord {
    const stocks = supply.stocks.map((stock) =>
      this.projectStock(stock, context),
    );
    return {
      id: supply.id,
      key: supply.key,
      name: supply.name,
      unit: supply.unit,
      active: supply.active,
      stocks,
      movements: supply.movements.map((movement) => ({
        ...movement,
        actor: null,
        createdAt: movement.createdAt.toISOString(),
      })),
      totalQuantity: stocks.reduce((sum, stock) => sum + stock.quantity, 0),
      lowStockCount: stocks.filter((stock) => stock.low).length,
      createdAt: supply.createdAt.toISOString(),
      updatedAt: supply.updatedAt.toISOString(),
    };
  }

  private async loadUser(id: string): Promise<ContingencyUserSummary | null> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true },
    });
    return user ?? null;
  }
}

function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

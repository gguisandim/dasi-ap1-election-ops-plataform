import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "@eops/database";
import { EventBusService } from "@eops/event-bus";
import { calculateKpiStatus, convertToCsv } from "@eops/shared";
import type {
  CreateDashboardWidgetDto,
  CreateOperationalKpiDto,
  ExportReportDto,
  UpdateOperationalKpiDto,
} from "./dto/analytics-dashboard.dto";

@Injectable()
export class AnalyticsDashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBus: EventBusService,
  ) {}

  async getOverview(electionId?: string) {
    const where = electionId ? { electionId } : {};

    const [kpis, widgets] = await Promise.all([
      this.prisma.operationalKpi.findMany({
        where,
        orderBy: { code: "asc" },
      }),
      this.prisma.dashboardWidget.findMany({
        orderBy: { displayOrder: "asc" },
      }),
    ]);

    const onTrackCount = kpis.filter((k) => k.status === "ON_TRACK").length;
    const atRiskCount = kpis.filter((k) => k.status === "AT_RISK").length;
    const criticalCount = kpis.filter((k) => k.status === "CRITICAL").length;

    return {
      totalKpis: kpis.length,
      onTrackCount,
      atRiskCount,
      criticalCount,
      kpis,
      widgets,
    };
  }

  async listKpis(params: { category?: string; status?: string }) {
    const where: any = {};
    if (params.category) where.category = params.category;
    if (params.status) where.status = params.status;

    return this.prisma.operationalKpi.findMany({
      where,
      orderBy: { code: "asc" },
    });
  }

  async getKpiById(id: string) {
    const kpi = await this.prisma.operationalKpi.findUnique({
      where: { id },
    });

    if (!kpi) {
      throw new NotFoundException("KPI não encontrado.");
    }

    return kpi;
  }

  async createKpi(dto: CreateOperationalKpiDto) {
    const existing = await this.prisma.operationalKpi.findUnique({
      where: { code: dto.code },
    });

    if (existing) {
      throw new BadRequestException(`Já existe um KPI cadastrado com o código ${dto.code}.`);
    }

    const status = calculateKpiStatus(
      dto.currentValue,
      dto.targetValue,
      dto.higherIsBetter !== false,
    );

    const kpi = await this.prisma.operationalKpi.create({
      data: {
        code: dto.code,
        name: dto.name,
        category: dto.category,
        description: dto.description,
        currentValue: dto.currentValue,
        targetValue: dto.targetValue,
        unit: dto.unit || "%",
        status,
        electionId: dto.electionId,
      },
    });

    await this.eventBus.publish({
      name: "analytics.kpi_calculated",
      payload: {
        kpiCode: kpi.code,
        category: kpi.category,
        currentValue: kpi.currentValue,
        targetValue: kpi.targetValue,
        status: kpi.status,
      },
    });

    return kpi;
  }

  async updateKpi(id: string, dto: UpdateOperationalKpiDto) {
    const current = await this.getKpiById(id);

    const nextCurrent = dto.currentValue !== undefined ? dto.currentValue : current.currentValue;
    const nextTarget = dto.targetValue !== undefined ? dto.targetValue : current.targetValue;
    const status = calculateKpiStatus(
      nextCurrent,
      nextTarget,
      dto.higherIsBetter !== false,
    );

    const updated = await this.prisma.operationalKpi.update({
      where: { id },
      data: {
        currentValue: nextCurrent,
        targetValue: nextTarget,
        status,
        calculatedAt: new Date(),
      },
    });

    await this.eventBus.publish({
      name: "analytics.kpi_calculated",
      payload: {
        kpiCode: updated.code,
        category: updated.category,
        currentValue: updated.currentValue,
        targetValue: updated.targetValue,
        status: updated.status,
      },
    });

    return updated;
  }

  async listWidgets() {
    return this.prisma.dashboardWidget.findMany({
      orderBy: { displayOrder: "asc" },
    });
  }

  async createWidget(dto: CreateDashboardWidgetDto) {
    return this.prisma.dashboardWidget.create({
      data: {
        title: dto.title,
        widgetType: dto.widgetType,
        kpiCode: dto.kpiCode,
        displayOrder: dto.displayOrder || 0,
        width: dto.width || 1,
        config: dto.config,
      },
    });
  }

  async deleteWidget(id: string) {
    return this.prisma.dashboardWidget.delete({
      where: { id },
    });
  }

  async exportReport(dto: ExportReportDto, exportedBy: string) {
    const kpis = await this.prisma.operationalKpi.findMany({
      orderBy: { category: "asc" },
    });

    const dataToExport = kpis.map((k) => ({
      code: k.code,
      name: k.name,
      category: k.category,
      currentValue: k.currentValue,
      targetValue: k.targetValue,
      unit: k.unit,
      status: k.status,
      calculatedAt: k.calculatedAt.toISOString(),
    }));

    let outputPayload: string;
    if (dto.format === "CSV") {
      outputPayload = convertToCsv(dataToExport);
    } else {
      outputPayload = JSON.stringify(dataToExport, null, 2);
    }

    const log = await this.prisma.reportExportLog.create({
      data: {
        format: dto.format,
        reportName: dto.reportName,
        recordsCount: dataToExport.length,
        filters: dto.filters,
        exportedBy,
      },
    });

    await this.eventBus.publish({
      name: "analytics.report_exported",
      payload: {
        reportId: log.id,
        format: log.format,
        recordsCount: log.recordsCount,
        exportedBy,
      },
    });

    return {
      log,
      payload: outputPayload,
    };
  }

  async listExports() {
    return this.prisma.reportExportLog.findMany({
      orderBy: { exportedAt: "desc" },
    });
  }
}

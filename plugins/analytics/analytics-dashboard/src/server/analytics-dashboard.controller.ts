import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  CurrentUser,
  Permissions,
  PermissionsGuard,
} from "@eops/security";
import type { AuthenticatedUser } from "@eops/security";
import {
  CreateDashboardWidgetDto,
  CreateOperationalKpiDto,
  ExportReportDto,
  UpdateOperationalKpiDto,
} from "./dto/analytics-dashboard.dto";
import { AnalyticsDashboardService } from "./analytics-dashboard.service";

@Controller("analytics-dashboard")
@UseGuards(PermissionsGuard)
export class AnalyticsDashboardController {
  constructor(private readonly service: AnalyticsDashboardService) {}

  @Get("overview")
  @Permissions("analytics.read")
  async getOverview(@Query("electionId") electionId?: string) {
    return this.service.getOverview(electionId);
  }

  @Get("kpis")
  @Permissions("analytics.read")
  async listKpis(
    @Query("category") category?: string,
    @Query("status") status?: string,
  ) {
    return this.service.listKpis({ category, status });
  }

  @Post("kpis")
  @Permissions("analytics.manage")
  async createKpi(@Body() dto: CreateOperationalKpiDto) {
    return this.service.createKpi(dto);
  }

  @Get("kpis/:id")
  @Permissions("analytics.read")
  async getKpiById(@Param("id") id: string) {
    return this.service.getKpiById(id);
  }

  @Patch("kpis/:id")
  @Permissions("analytics.manage")
  async updateKpi(
    @Param("id") id: string,
    @Body() dto: UpdateOperationalKpiDto,
  ) {
    return this.service.updateKpi(id, dto);
  }

  @Get("widgets")
  @Permissions("analytics.read")
  async listWidgets() {
    return this.service.listWidgets();
  }

  @Post("widgets")
  @Permissions("analytics.manage")
  async createWidget(@Body() dto: CreateDashboardWidgetDto) {
    return this.service.createWidget(dto);
  }

  @Delete("widgets/:id")
  @Permissions("analytics.manage")
  async deleteWidget(@Param("id") id: string) {
    return this.service.deleteWidget(id);
  }

  @Post("exports")
  @Permissions("analytics.export")
  async exportReport(
    @Body() dto: ExportReportDto,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.service.exportReport(dto, user?.name || user?.id || "Sistema");
  }

  @Get("exports")
  @Permissions("analytics.read")
  async listExports() {
    return this.service.listExports();
  }
}

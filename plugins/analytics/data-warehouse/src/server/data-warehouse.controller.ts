import { Body, Controller, Get, Post, Query } from "@nestjs/common";
import { PERMISSIONS, Permissions } from "@eops/security";
import { AnalyticsQueryDto, IngestElectionResultsDto } from "./dto/data-warehouse.dto";
import { DataWarehouseService } from "./data-warehouse.service";

@Controller("data-warehouse")
export class DataWarehouseController {
  constructor(private readonly service: DataWarehouseService) {}

  @Permissions(PERMISSIONS.analytics.manage)
  @Post("etl/daily") runDaily() { return this.service.runDaily(); }

  @Permissions(PERMISSIONS.analytics.manage)
  @Post("results") ingest(@Body() body: IngestElectionResultsDto) { return this.service.ingestResults(body.results); }

  @Permissions(PERMISSIONS.analytics.read)
  @Get("results") results(@Query() query: AnalyticsQueryDto) { return this.service.results(query); }

  @Permissions(PERMISSIONS.analytics.read)
  @Get("metrics") metrics(@Query() query: AnalyticsQueryDto) { return this.service.metrics(query); }

  @Permissions(PERMISSIONS.analytics.read)
  @Get("export.json") json(@Query() query: AnalyticsQueryDto) { return this.service.exportJson(query); }

  @Permissions(PERMISSIONS.analytics.read)
  @Get("export.csv") csv(@Query() query: AnalyticsQueryDto) { return this.service.exportCsv(query); }
}

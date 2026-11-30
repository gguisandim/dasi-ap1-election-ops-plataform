import { Module } from "@nestjs/common";
import { DatabaseModule } from "@eops/database";
import { EventBusModule } from "@eops/event-bus";
import { AnalyticsDashboardController } from "./analytics-dashboard.controller";
import { AnalyticsDashboardService } from "./analytics-dashboard.service";

@Module({
  imports: [DatabaseModule, EventBusModule],
  controllers: [AnalyticsDashboardController],
  providers: [AnalyticsDashboardService],
  exports: [AnalyticsDashboardService],
})
export class AnalyticsDashboardModule {}

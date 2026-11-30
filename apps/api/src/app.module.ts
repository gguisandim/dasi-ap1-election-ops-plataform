import { Module } from "@nestjs/common";
import { DatabaseModule } from "@eops/database";
import { HealthController } from "./health.controller";
import { EventBusModule } from "@eops/event-bus";
import { ReportsModule } from "@eops/plugin-reports/server";
import { InventoryModule, InventoryService } from "@eops/plugin-inventory/server";
import { ContingencySuppliesModule } from "@eops/plugin-contingency-supplies/server";
import { RoutesModule } from "@eops/plugin-routes/server";
import { IncidentsModule } from "@eops/plugin-incidents/server";
import { TransmissionModule } from "@eops/plugin-transmission/server";
import { CommunicationsModule } from "@eops/plugin-communications/server";
import { DocumentsEvidenceModule } from "@eops/plugin-documents-evidence/server";
import { ElectionsModule } from "@eops/plugin-elections/server";
import { ElectoralZonesModule } from "@eops/plugin-electoral-zones/server";
import { FieldTeamsModule } from "@eops/plugin-field-teams/server";
import { KnowledgeRunbooksModule } from "@eops/plugin-knowledge-runbooks/server";
import { PollingPlacesModule } from "@eops/plugin-polling-places/server";
import { PollingSectionsModule } from "@eops/plugin-polling-sections/server";
import { PreparationChecklistsModule } from "@eops/plugin-preparation-checklists/server";
import { PollingPlaceInspectionsModule } from "@eops/plugin-polling-place-inspections/server";
import { ClosureReconciliationModule } from "@eops/plugin-closure-reconciliation/server";
import { RiskManagementModule } from "@eops/plugin-risk-management/server";
import { ShiftsModule } from "@eops/plugin-shifts/server";
import { ShiftHandoversModule } from "@eops/plugin-shift-handovers/server";
import { TasksModule } from "@eops/plugin-tasks/server";
import { SimulatorModule } from "@eops/plugin-operational-simulator/server";
import { OperationalMapModule } from "@eops/plugin-operational-map/server";
import { AccessControlModule } from "@eops/plugin-access-control/server";
import { AuditModule } from "@eops/plugin-audit/server";
import { NotificationsModule, NotificationsService } from "@eops/plugin-notifications/server";
import { PollWorkersModule } from "@eops/plugin-poll-workers/server";
import { CommandCenterModule } from "@eops/plugin-command-center/server";
import { ResourceRequestsModule } from "@eops/plugin-resource-requests/server";
import { PostmortemsModule } from "@eops/plugin-postmortems/server";
import { DataWarehouseModule } from "@eops/plugin-data-warehouse/server";
import { ExternalApiModule } from "@eops/plugin-external-api/server";
import { UrnaIntegrityModule } from "@eops/plugin-urna-integrity/server";
import { AnalyticsDashboardModule } from "@eops/plugin-analytics-dashboard/server";

@Module({
  imports: [
    DatabaseModule,
    EventBusModule,
    ElectionsModule,
    ElectoralZonesModule,
    PollingPlacesModule,
    PollingSectionsModule,
    IncidentsModule,
    InventoryModule,
    ContingencySuppliesModule.register(InventoryModule, InventoryService),
    AccessControlModule,
    AuditModule,
    NotificationsModule,
    PollWorkersModule.register(NotificationsModule, NotificationsService),
    SimulatorModule,
    OperationalMapModule,
    RoutesModule,
    TransmissionModule,
    ReportsModule,
    FieldTeamsModule,
    CommunicationsModule,
    DocumentsEvidenceModule,
    KnowledgeRunbooksModule,
    RiskManagementModule,
    ShiftsModule,
    ShiftHandoversModule,
    PreparationChecklistsModule,
    PollingPlaceInspectionsModule,
    ClosureReconciliationModule,
    TasksModule,
    CommandCenterModule,
    ResourceRequestsModule,
    PostmortemsModule,
    DataWarehouseModule,
    ExternalApiModule,
    UrnaIntegrityModule,
    AnalyticsDashboardModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}

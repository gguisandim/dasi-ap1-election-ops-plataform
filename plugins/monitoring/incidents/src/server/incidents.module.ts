import { Module } from "@nestjs/common";
import { IncidentsController } from "./incidents.controller";
import { IncidentsService } from "./incidents.service";
import { IncidentTicketsController } from "./incident-tickets.controller";
import { IncidentTicketsService } from "./incident-tickets.service";
import { IncidentTicketDeliveryWorker } from "./incident-ticket-delivery.worker";

@Module({ controllers: [IncidentTicketsController, IncidentsController], providers: [IncidentsService, IncidentTicketsService, IncidentTicketDeliveryWorker], exports: [IncidentsService] })
export class IncidentsModule {}

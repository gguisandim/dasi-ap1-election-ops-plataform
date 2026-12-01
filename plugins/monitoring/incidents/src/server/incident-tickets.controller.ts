import { Body, Controller, Get, Param, Patch, Post, Query, Req } from "@nestjs/common";
import { PERMISSIONS, Permissions, type AuthenticatedRequest } from "@eops/security";
import { CloseTicketDto, CreateTicketDto, TicketQueryDto, UpdateTicketDto } from "./dto/incident-ticket.dto";
import { IncidentTicketsService } from "./incident-tickets.service";

@Permissions(PERMISSIONS.incidents.read)
@Controller("incidents/tickets")
export class IncidentTicketsController {
  constructor(private readonly service: IncidentTicketsService) {}

  @Get()
  findAll(@Query() query: TicketQueryDto) { return this.service.findAll(query); }

  @Get(":id")
  async findOne(@Param("id") id: string, @Req() request: AuthenticatedRequest) {
    const ticket = await this.service.findOne(id);
    const availableActions: string[] = [];
    if (ticket.status !== "CLOSED") {
      if (request.user.permissions.includes(PERMISSIONS.incidents.update)) availableActions.push("UPDATE");
      if (request.user.permissions.includes(PERMISSIONS.incidents.close)) availableActions.push("CLOSE");
    }
    return { ...ticket, availableActions };
  }

  @Permissions(PERMISSIONS.incidents.create)
  @Post()
  create(@Body() dto: CreateTicketDto, @Req() request: AuthenticatedRequest) { return this.service.create(dto, request.user.id); }

  @Permissions(PERMISSIONS.incidents.update)
  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateTicketDto, @Req() request: AuthenticatedRequest) { return this.service.update(id, dto, request.user.id); }

  @Permissions(PERMISSIONS.incidents.close)
  @Post(":id/close")
  close(@Param("id") id: string, @Body() dto: CloseTicketDto, @Req() request: AuthenticatedRequest) { return this.service.close(id, dto, request.user.id); }
}

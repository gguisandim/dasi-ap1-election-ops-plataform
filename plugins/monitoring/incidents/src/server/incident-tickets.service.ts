import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "@eops/database";
import { Prisma, type IncidentTicket } from "@prisma/client";
import { CloseTicketDto, CreateTicketDto, TicketQueryDto, UpdateTicketDto } from "./dto/incident-ticket.dto";

@Injectable()
export class IncidentTicketsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: TicketQueryDto) {
    const where = { status: query.status, priority: query.priority, incidentId: query.incidentId };
    const [items, total] = await Promise.all([
      this.prisma.incidentTicket.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
      this.prisma.incidentTicket.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize, totalPages: Math.ceil(total / query.pageSize) };
  }

  async findOne(id: string) {
    const ticket = await this.prisma.incidentTicket.findUnique({ where: { id }, include: {
      escalationSteps: { orderBy: { level: "asc" } },
      communications: { orderBy: { createdAt: "desc" } },
    } });
    if (!ticket) throw new NotFoundException("Ticket não encontrado.");
    return ticket;
  }

  async create(dto: CreateTicketDto, actorId: string) {
    return this.transaction(async (tx) => {
      const incident = await tx.incident.findUnique({ where: { id: dto.incidentId }, select: { id: true } });
      if (!incident) throw new NotFoundException("Incidente não encontrado.");
      const ticket = await tx.incidentTicket.create({ data: { ...dto, createdById: actorId } });
      await this.enqueue(tx, ticket, "ticket.created", actorId);
      return ticket;
    });
  }

  async update(id: string, dto: UpdateTicketDto, actorId: string) {
    return this.transaction(async (tx) => {
      const current = await this.active(tx, id);
      const { reason, ...data } = dto;
      const transitions: Record<string, string[]> = { OPEN: ["TRIAGED", "ESCALATED"], TRIAGED: ["ESCALATED"], ESCALATED: [] };
      if (dto.status && dto.status !== current.status && !transitions[current.status].includes(dto.status)) {
        throw new BadRequestException("Transição de ticket inválida.");
      }
      const escalating = dto.status === "ESCALATED" && current.status !== "ESCALATED";
      if (escalating && (!reason || reason.trim().length < 3)) throw new BadRequestException("Informe o motivo do escalonamento.");
      const ticket = await tx.incidentTicket.update({ where: { id }, data: {
        ...data,
        ...(escalating ? { escalationLevel: { increment: 1 } } : {}),
      } });
      if (escalating) await tx.escalationStep.create({ data: { ticketId: id, level: ticket.escalationLevel, reason: reason!.trim(), actorId } });
      await this.enqueue(tx, ticket, "ticket.updated", actorId);
      return ticket;
    });
  }

  async close(id: string, dto: CloseTicketDto, actorId: string) {
    if (dto.reason.trim().length < 3) throw new BadRequestException("Informe o motivo do fechamento.");
    return this.transaction(async (tx) => {
      await this.active(tx, id);
      const ticket = await tx.incidentTicket.update({ where: { id }, data: { status: "CLOSED", closedAt: new Date(), closureReason: dto.reason.trim() } });
      await this.enqueue(tx, ticket, "ticket.closed", actorId);
      return ticket;
    });
  }

  private async active(tx: Prisma.TransactionClient, id: string) {
    const ticket = await tx.incidentTicket.findUnique({ where: { id } });
    if (!ticket) throw new NotFoundException("Ticket não encontrado.");
    if (ticket.status === "CLOSED") throw new ConflictException("Ticket fechado não pode ser alterado.");
    return ticket;
  }

  private enqueue(tx: Prisma.TransactionClient, ticket: IncidentTicket, eventType: string, actorId: string) {
    const payload = { entityId: ticket.id, ticketId: ticket.id, incidentId: ticket.incidentId, title: ticket.title, status: ticket.status, priority: ticket.priority, actorId };
    return tx.communicationLog.createMany({ data: ["EMAIL", "SLACK", "EVENT_BUS"].map((channel) => ({ ticketId: ticket.id, eventType, channel, payload })) });
  }

  private async transaction<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(operation, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
        throw new ConflictException("Ticket alterado simultaneamente. Atualize e tente novamente.");
      }
      throw error;
    }
  }
}

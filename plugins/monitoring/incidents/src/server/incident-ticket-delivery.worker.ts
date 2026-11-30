import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { PrismaService } from "@eops/database";
import { EventBus } from "@eops/event-bus";
import type { CommunicationLog } from "@prisma/client";

const leaseMs = 60_000;
const maxAttempts = 6;
const events = {
  "ticket.created": "criado",
  "ticket.updated": "atualizado",
  "ticket.closed": "encerrado",
} as const;

class MissingConfiguration extends Error {}

function configured(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new MissingConfiguration();
  return value;
}

@Injectable()
export class IncidentTicketDeliveryWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(IncidentTicketDeliveryWorker.name);
  private timer?: ReturnType<typeof setInterval>;
  private running = false;

  constructor(private readonly prisma: PrismaService, private readonly bus: EventBus) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.drain(), 5000);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async drain() {
    if (this.running) return;
    this.running = true;
    try {
      const due = await this.prisma.communicationLog.findMany({
        where: { status: "PENDING", nextAttemptAt: { lte: new Date() } },
        orderBy: [{ nextAttemptAt: "asc" }, { id: "asc" }], take: 20,
      });
      for (const row of due) await this.process(row);
    } catch {
      this.logger.error("Falha ao processar a fila de comunicações de tickets");
    } finally {
      this.running = false;
    }
  }

  private async process(row: CommunicationLog) {
    const attempt = row.attempts + 1;
    const claim = await this.prisma.communicationLog.updateMany({
      where: { id: row.id, status: "PENDING", attempts: row.attempts, nextAttemptAt: row.nextAttemptAt },
      data: { attempts: attempt, nextAttemptAt: new Date(Date.now() + leaseMs) },
    });
    if (!claim.count) return;
    const owner = { id: row.id, attempts: attempt, status: "PENDING" };
    try {
      await this.deliver(row);
    } catch (error) {
      await this.prisma.communicationLog.updateMany({
        where: owner,
        data: {
          status: !(error instanceof MissingConfiguration) && attempt >= maxAttempts ? "FAILED" : "PENDING",
          nextAttemptAt: new Date(Date.now() + 30_000 * 2 ** Math.min(attempt - 1, 5)),
          lastError: "Entrega não confirmada. Verifique a configuração e a disponibilidade do canal.",
        },
      });
      return;
    }
    await this.prisma.communicationLog.updateMany({
      where: owner, data: { status: "SENT", sentAt: new Date(), lastError: null },
    });
  }

  private async deliver(row: CommunicationLog) {
    const p = row.payload;
    if (!p || typeof p !== "object" || Array.isArray(p) ||
        typeof p.title !== "string" || typeof p.incidentId !== "string" ||
        typeof p.priority !== "string" || typeof p.status !== "string" ||
        typeof p.actorId !== "string" || !Object.prototype.hasOwnProperty.call(events, row.eventType)) {
      throw new Error("Evento de ticket inválido");
    }
    const event = row.eventType as keyof typeof events;
    const text = `Ticket ${row.ticketId} ${events[event]}. Estado: ${p.status}. Prioridade: ${p.priority}.`;
    if (row.channel === "EVENT_BUS") {
      await this.bus.emit(event, {
        entityId: row.ticketId, ticketId: row.ticketId, incidentId: p.incidentId,
        actorId: p.actorId, title: p.title, priority: p.priority, status: p.status,
      });
      return;
    }
    let url: string;
    let body: object;
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (row.channel === "SLACK") {
      url = configured("INCIDENT_TICKETS_SLACK_WEBHOOK_URL");
      if (new URL(url).protocol !== "https:") throw new Error("Webhook requer HTTPS");
      body = { text };
    } else if (row.channel === "EMAIL") {
      url = "https://api.resend.com/emails";
      headers.Authorization = `Bearer ${configured("RESEND_API_KEY")}`;
      headers["Idempotency-Key"] = row.id;
      body = {
        from: configured("INCIDENT_TICKETS_EMAIL_FROM"), to: [configured("INCIDENT_TICKETS_EMAIL_TO")],
        subject: `Ticket ${row.ticketId} ${events[event]}`, text,
      };
    } else {
      throw new Error("Canal desconhecido");
    }
    const response = await fetch(url, {
      method: "POST", headers, body: JSON.stringify(body), redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    await response.body?.cancel();
    if (!response.ok) throw new Error("Falha no transporte");
  }
}

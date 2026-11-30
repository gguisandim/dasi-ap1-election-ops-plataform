import { afterEach, describe, expect, it, vi } from "vitest";
import type { PrismaService } from "@eops/database";
import type { EventBus } from "@eops/event-bus";
import { IncidentTicketDeliveryWorker } from "./incident-ticket-delivery.worker";

const payload = {
  incidentId: "i1", title: "Falha de rede", priority: "HIGH", status: "OPEN", actorId: "u1",
};

function fixture(channel: string, overrides: Record<string, unknown> = {}, claimed = true) {
  const row = { id: "log1", ticketId: "t1", eventType: "ticket.created", channel,
    payload, attempts: 0, nextAttemptAt: new Date(), ...overrides };
  const updateMany = vi.fn().mockResolvedValue({ count: Number(claimed) });
  const findMany = vi.fn().mockResolvedValue([row]);
  const emit = vi.fn();
  const worker = new IncidentTicketDeliveryWorker(
    { communicationLog: { findMany, updateMany } } as unknown as PrismaService,
    { emit } as unknown as EventBus,
  );
  return { worker, updateMany, emit, findMany };
}

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("entrega de comunicações de tickets", () => {
  it("publica evento confirmado e registra a entrega", async () => {
    const { worker, emit, updateMany } = fixture("EVENT_BUS");
    await worker.drain();
    expect(emit).toHaveBeenCalledWith("ticket.created", { ...payload, entityId: "t1", ticketId: "t1" });
    expect(updateMany).toHaveBeenLastCalledWith(expect.objectContaining({
      where: { id: "log1", attempts: 1, status: "PENDING" },
      data: { status: "SENT", sentAt: expect.any(Date), lastError: null },
    }));
  });

  it("evita duplicar entrega quando outro worker obteve a reserva", async () => {
    const { worker, emit, updateMany } = fixture("EVENT_BUS", {}, false);
    await worker.drain();
    expect(emit).not.toHaveBeenCalled();
    expect(updateMany).toHaveBeenCalledTimes(1);
  });

  it("mantém canal sem configuração pendente mesmo depois de seis consultas", async () => {
    vi.stubEnv("INCIDENT_TICKETS_SLACK_WEBHOOK_URL", "");
    const { worker, updateMany } = fixture("SLACK", { attempts: 6 });
    await worker.drain();
    expect(updateMany.mock.calls.at(-1)?.[0].data).toMatchObject({ status: "PENDING", nextAttemptAt: expect.any(Date) });
  });

  it.each(["EMAIL", "SLACK"])("envia mensagem ao transporte %s", async (channel) => {
    vi.stubEnv("INCIDENT_TICKETS_SLACK_WEBHOOK_URL", "https://example.test/slack");
    vi.stubEnv("RESEND_API_KEY", "teste");
    vi.stubEnv("INCIDENT_TICKETS_EMAIL_FROM", "from@example.test");
    vi.stubEnv("INCIDENT_TICKETS_EMAIL_TO", "to@example.test");
    const http = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", http);
    const { worker, updateMany } = fixture(channel);
    await worker.drain();
    const [url, options] = http.mock.calls[0];
    expect(url).toBe(channel === "EMAIL" ? "https://api.resend.com/emails" : "https://example.test/slack");
    expect(JSON.parse(options.body).text).toContain("Ticket t1");
    if (channel === "EMAIL") expect(options.headers["Idempotency-Key"]).toBe("log1");
    expect(updateMany.mock.calls.at(-1)?.[0].data.status).toBe("SENT");
  });

  it.each([[0, "PENDING"], [5, "FAILED"]])("registra falha após %i tentativas anteriores", async (attempts, status) => {
    vi.stubEnv("INCIDENT_TICKETS_SLACK_WEBHOOK_URL", "https://example.test/slack");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
    const { worker, updateMany } = fixture("SLACK", { attempts });
    await worker.drain();
    expect(updateMany.mock.calls.at(-1)?.[0].data).toMatchObject({ status, lastError: expect.any(String) });
  });

  it("agenda o processamento e libera o timer no encerramento", async () => {
    vi.useFakeTimers();
    const { worker, findMany } = fixture("EVENT_BUS");
    worker.onModuleInit();
    await vi.advanceTimersByTimeAsync(5000);
    worker.onModuleDestroy();
    await vi.advanceTimersByTimeAsync(5000);
    expect(findMany).toHaveBeenCalledTimes(1);
  });
});

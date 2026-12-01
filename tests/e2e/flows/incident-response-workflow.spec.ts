import { expect, test } from "@playwright/test";
import {
  apiGet,
  apiPatch,
  apiPost,
  seed,
  statusOf,
  uniqueSuffix,
} from "../helpers/api";

interface Ticket {
  id: string;
  status: "OPEN" | "TRIAGED" | "ESCALATED" | "CLOSED";
  escalationLevel: number;
  assignedToName?: string | null;
  escalationSteps?: Array<{ level: number; reason: string }>;
  communications?: Array<{ channel: "EMAIL" | "SLACK" | "EVENT_BUS"; status: string }>;
  availableActions?: string[];
}

test.describe("resposta a incidentes", () => {
  test("cria, tria, escala e fecha ticket com trilha e autorização", async ({ request }) => {
    const suffix = uniqueSuffix();
    const context = await seed(request);
    const incident = await apiPost<{ id: string }>(request, "admin", "/incidents", {
      title: `Resposta operacional ${suffix}`,
      description: "Incidente criado para validar o fluxo de ticket de resposta.",
      severity: "HIGH",
      electionId: context.electionId,
      electoralZoneId: context.zoneId,
      pollingPlaceId: context.placeId,
      categoryId: context.incidentCategoryId,
    });

    const ticket = await apiPost<Ticket>(request, "admin", "/incidents/tickets", {
      incidentId: incident.id,
      title: `Ticket de resposta ${suffix}`,
      description: "Triagem e comunicação do incidente operacional.",
      priority: "HIGH",
    });
    expect(ticket).toMatchObject({ status: "OPEN", escalationLevel: 0 });

    const page = await apiGet<{ items: Ticket[]; total: number }>(
      request,
      "admin",
      "/incidents/tickets",
      { incidentId: incident.id, status: "OPEN", priority: "HIGH" },
    );
    expect(page.total).toBe(1);
    expect(page.items[0]?.id).toBe(ticket.id);

    const triaged = await apiPatch<Ticket>(request, "admin", `/incidents/tickets/${ticket.id}`, {
      status: "TRIAGED",
      assignedToName: "Coordenação de campo",
    });
    expect(triaged).toMatchObject({ status: "TRIAGED", assignedToName: "Coordenação de campo" });

    expect(
      await statusOf(request, "admin", "PATCH", `/incidents/tickets/${ticket.id}`, { status: "ESCALATED" }),
      "escalonamento sem motivo deve ser recusado",
    ).toBe(400);

    const escalated = await apiPatch<Ticket>(request, "admin", `/incidents/tickets/${ticket.id}`, {
      status: "ESCALATED",
      reason: "Atraso na mobilização da equipe de contingência.",
    });
    expect(escalated).toMatchObject({ status: "ESCALATED", escalationLevel: 1 });

    const detail = await apiGet<Ticket>(request, "admin", `/incidents/tickets/${ticket.id}`);
    expect(detail.escalationSteps).toEqual(
      expect.arrayContaining([expect.objectContaining({ level: 1, reason: "Atraso na mobilização da equipe de contingência." })]),
    );
    expect(detail.communications).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ channel: "EMAIL" }),
        expect.objectContaining({ channel: "SLACK" }),
        expect.objectContaining({ channel: "EVENT_BUS" }),
      ]),
    );
    expect(detail.availableActions).toContain("CLOSE");

    const closed = await apiPost<Ticket>(request, "admin", `/incidents/tickets/${ticket.id}/close`, {
      reason: "Equipe de contingência confirmou a normalização do atendimento.",
    });
    expect(closed.status).toBe("CLOSED");

    expect(
      await statusOf(request, "admin", "PATCH", `/incidents/tickets/${ticket.id}`, { title: "Não deve atualizar" }),
      "ticket fechado é terminal",
    ).toBe(409);
    expect(await statusOf(request, "viewer", "POST", "/incidents/tickets", {})).toBe(403);
  });
});

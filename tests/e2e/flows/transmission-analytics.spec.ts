import { expect, test } from "@playwright/test";
import {
  ahead,
  apiGet,
  apiPatch,
  apiPost,
  resolveIncident,
  seed,
  statusOf,
  uniqueSuffix,
} from "../helpers/api";
import { loginAs } from "../helpers/ui";

/**
 * E2E-5 — Degradação/queda de transmissão → sinal de atenção → incidente →
 * Command Center → failover → recuperação → analytics.
 */

interface TransmissionPoint {
  id: string;
  identification: string;
  connectivity: string;
  status: string;
}

interface Circuit {
  id: string;
  code: string;
  isPrimary: boolean;
  status: string;
}

interface Failover {
  id: string;
  status: string;
  toCircuitId: string;
  recoveredAt?: string | null;
}

interface StateTransition {
  id: string;
  from: string;
  to: string;
  durationSeconds: number | null;
  circuitId: string | null;
  occurredAt: string;
}

interface PointSla {
  uptimePercent: number | null;
  offlineMinutes: number;
  unknownMinutes: number;
  observedMinutes: number;
}

interface Correlation {
  incidents: { available: boolean; items?: Array<{ id: string }> };
}

test.describe("transmissão: queda, failover, recuperação e analytics", () => {
  // Fluxo longo: ponto, circuitos, provedor, histórico, correlação, failover,
  // recuperação, SLA, analytics e verificação de interface.
  test.describe.configure({ timeout: 300_000 });

  test("correlaciona a queda com o incidente e mede o SLA após a recuperação", async ({
    request,
    page,
  }) => {
    const suffix = uniqueSuffix();
    const context = await seed(request);

    // 1. Ponto de transmissão no local do pleito, com prazo operacional futuro.
    const point = await apiPost<TransmissionPoint>(request, "admin", "/transmission", {
      electionId: context.electionId,
      electoralZoneId: context.zoneId,
      pollingPlaceId: context.placeId,
      identification: `E2E-${suffix}`,
      connectivity: "ONLINE",
      status: "SUCCESS",
      priority: 1,
      operationalDeadline: ahead(60),
      observations: "Ponto criado pela suíte E2E de transmissão.",
    });

    const provider = await apiPost<{ id: string; code: string }>(
      request,
      "admin",
      "/transmission/providers",
      { code: `PRV-${suffix}`, name: `Provedor E2E ${suffix}`, contact: "noc@e2e.local" },
    );

    // 2. Link primário e link de contingência.
    const primary = await apiPost<Circuit>(
      request,
      "admin",
      `/transmission/${point.id}/circuits`,
      {
        code: `CIR-P-${suffix}`,
        name: "Enlace primário",
        technology: "FIBER",
        isPrimary: true,
        status: "ONLINE",
        providerId: provider.id,
      },
    );
    expect(primary.isPrimary).toBe(true);

    const backup = await apiPost<Circuit>(
      request,
      "admin",
      `/transmission/${point.id}/circuits`,
      {
        code: `CIR-B-${suffix}`,
        name: "Enlace de contingência",
        technology: "RADIO",
        isPrimary: false,
        status: "ONLINE",
        providerId: provider.id,
      },
    );

    // Segundo primário ativo no mesmo ponto é recusado pelo servidor.
    expect(
      await statusOf(request, "admin", "POST", `/transmission/${point.id}/circuits`, {
        code: `CIR-P2-${suffix}`,
        name: "Segundo primário",
        isPrimary: true,
        status: "ONLINE",
      }),
    ).toBe(409);

    // 3. Degradação registrada com histórico.
    await apiPatch(request, "admin", `/transmission/${point.id}/connectivity`, {
      connectivity: "DEGRADED",
      reason: "Latência elevada no provedor.",
    });
    const afterDegraded = await apiGet<StateTransition[] | { items: StateTransition[] }>(
      request,
      "admin",
      `/transmission/${point.id}/state-history`,
    );
    const degradedTransitions = Array.isArray(afterDegraded)
      ? afterDegraded
      : afterDegraded.items;
    expect(degradedTransitions.some((entry) => entry.to === "DEGRADED")).toBe(true);

    // 4. Queda total gera sinal de atenção no Command Center.
    await apiPatch(request, "admin", `/transmission/${point.id}/connectivity`, {
      connectivity: "OFFLINE",
      reason: "Rompimento do enlace primário.",
    });
    const attention = await apiGet<{
      criticalItems: Array<{ sourceType: string; sourceId: string }>;
      warnings: Array<{ sourceType: string; sourceId: string }>;
    }>(request, "admin", "/command-center/attention", {
      electionId: context.electionId,
    });
    expect(
      [...attention.criticalItems, ...attention.warnings].some(
        (item) => item.sourceType === "TRANSMISSION" && item.sourceId === point.id,
      ),
      "ponto offline deve aparecer no feed de atenção",
    ).toBe(true);

    // 5. Incidente aberto no mesmo local e correlacionado à queda.
    const incident = await apiPost<{ id: string; code: string }>(request, "admin", "/incidents", {
      title: `Perda de transmissão em ${context.placeName}`,
      description: "Queda detectada durante a suíte E2E de transmissão.",
      severity: "HIGH",
      electionId: context.electionId,
      electoralZoneId: context.zoneId,
      pollingPlaceId: context.placeId,
      categoryId: context.incidentCategoryId,
    });
    const correlation = await apiGet<Correlation>(request, "admin", "/transmission/correlation", {
      pointId: point.id,
      electionId: context.electionId,
    });
    expect(correlation.incidents.available).toBe(true);
    expect(
      correlation.incidents.items?.some((item) => item.id === incident.id),
      "correlação deve apontar o incidente do mesmo local",
    ).toBe(true);

    // 6. Failover para o enlace de contingência.
    const failover = await apiPost<Failover>(
      request,
      "admin",
      `/transmission/${point.id}/failover`,
      {
        fromCircuitId: primary.id,
        toCircuitId: backup.id,
        reason: "Enlace primário indisponível; contingência acionada.",
      },
    );
    expect(failover.status).toBe("ACTIVE");

    // Um segundo failover ativo no mesmo ponto é recusado.
    expect(
      await statusOf(request, "admin", "POST", `/transmission/${point.id}/failover`, {
        fromCircuitId: primary.id,
        toCircuitId: backup.id,
        reason: "Tentativa concorrente de failover.",
      }),
    ).toBe(409);

    // 7. Recuperação fecha o failover e devolve o ponto à operação.
    const recovered = await apiPost<Failover>(
      request,
      "admin",
      `/transmission/${point.id}/failover/${failover.id}/recover`,
    );
    expect(recovered.status).toBe("RECOVERED");
    expect(recovered.recoveredAt).toBeTruthy();
    await apiPost(request, "admin", `/transmission/${point.id}/recovery`, {});

    const restored = await apiGet<TransmissionPoint>(
      request,
      "admin",
      `/transmission/${point.id}`,
    );
    expect(restored.connectivity).toBe("ONLINE");

    // 8. O sinal deixa de existir após a recuperação.
    const afterRecovery = await apiGet<{
      criticalItems: Array<{ sourceType: string; sourceId: string }>;
      warnings: Array<{ sourceType: string; sourceId: string }>;
    }>(request, "admin", "/command-center/attention", {
      electionId: context.electionId,
    });
    expect(
      [...afterRecovery.criticalItems, ...afterRecovery.warnings].some(
        (item) => item.sourceType === "TRANSMISSION" && item.sourceId === point.id,
      ),
    ).toBe(false);

    // 9. O intervalo da queda vem do histórico do ponto e o SLA o mede
    // com precisão de décimos de minuto, inclusive quando a queda é breve.
    const history = await apiGet<StateTransition[]>(
      request, "admin", `/transmission/${point.id}/state-history`,
    );
    const outage = history.find((entry) => entry.circuitId === null && entry.to === "OFFLINE");
    const restoredTransition = history.find(
      (entry) => entry.circuitId === null && entry.from === "OFFLINE" && entry.to === "ONLINE",
    );
    if (!outage || !restoredTransition) throw new Error("O histórico do ponto deve registrar queda e recuperação.");
    const intervalMs = Date.parse(restoredTransition.occurredAt) - Date.parse(outage.occurredAt);
    expect(intervalMs).toBeGreaterThan(0);
    const offlineMinutes = Math.round(intervalMs / 6000) / 10;
    const sla = await apiGet<PointSla>(request, "admin", `/transmission/${point.id}/sla`, {
      from: outage.occurredAt,
      to: restoredTransition.occurredAt,
    });
    expect(sla).toMatchObject({ offlineMinutes, observedMinutes: offlineMinutes, unknownMinutes: 0, uptimePercent: 0 });

    // 10. Analytics agregado responde com o histórico já registrado.
    const analytics = await apiGet<{
      mttrSeconds: number | null;
      byZone: Array<{ zoneId: string; pointCount: number }>;
      byProvider: Array<{
        providerId: string;
        code: string;
        circuitCount: number;
        failoverCount: number;
        circuits: Array<{ circuitId: string }>;
      }>;
    }>(
      request,
      "admin",
      "/transmission/analytics",
      { electionId: context.electionId, from: outage.occurredAt, to: ahead(1) },
    );
    const zoneAnalytics = analytics.byZone.find((zone) => zone.zoneId === context.zoneId);
    expect(zoneAnalytics?.pointCount).toBeGreaterThan(0);
    expect(analytics.mttrSeconds).toBeGreaterThanOrEqual(0);
    expect(analytics.byProvider).toContainEqual(expect.objectContaining({
      providerId: provider.id,
      code: provider.code,
      circuitCount: 2,
      failoverCount: 1,
      circuits: expect.arrayContaining([
        expect.objectContaining({ circuitId: primary.id }),
        expect.objectContaining({ circuitId: backup.id }),
      ]),
    }));

    // 11. O detalhe do ponto é navegável e mostra a identificação real.
    await loginAs(page, "admin");
    await page.goto(`/transmission/${point.id}`);
    await expect(page.getByText(point.identification).first()).toBeVisible();

    // Limpeza: incidente encerrado para não deixar sinal aberto no ambiente.
    await resolveIncident(
      request,
      "admin",
      incident.id,
      "Verificação de transmissão concluída.",
    );
  });
});

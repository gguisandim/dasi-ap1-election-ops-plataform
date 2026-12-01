import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { API_BASE, ahead, apiGet, apiPost, seed, tokenFor, uniqueSuffix } from "../helpers/api";

interface Asset {
  id: string;
  status: string;
  condition: string;
}

interface AuditRows {
  total: number;
  items: Array<{ entityId: string; eventName: string; correlationId: string }>;
}

interface IncidentSeries {
  buckets: Array<{ value: number }>;
}

function countIncidents(buckets: IncidentSeries["buckets"]) {
  return buckets.reduce((total, bucket) => total + bucket.value, 0);
}

test("isola efeitos simulados do Command Center, dos relatórios e da auditoria", async ({
  request,
}) => {
  test.setTimeout(240_000);
  const { electionId, zoneId, placeId, assetTypeId, incidentCategoryId } = await seed(request);
  const suffix = uniqueSuffix();
  const admin = { Authorization: `Bearer ${await tokenFor(request, "admin")}` };
  const supervisor = { Authorization: `Bearer ${await tokenFor(request, "supervisor")}` };
  const viewer = { Authorization: `Bearer ${await tokenFor(request, "viewer")}` };
  const asset = await apiPost<Asset>(request, "admin", "/inventory", {
    assetTag: `ISOLAMENTO-${suffix}`,
    name: `Ativo de isolamento ${suffix}`,
    typeId: assetTypeId,
    electoralZoneId: zoneId,
    pollingPlaceId: placeId,
    status: "AVAILABLE",
    condition: "GOOD",
  });

  const from = new Date().toISOString();
  const to = ahead(10);
  const correlationId = randomUUID();
  const realChange = await request.patch(`${API_BASE}/inventory/${asset.id}`, {
    headers: { ...admin, "x-correlation-id": correlationId },
    data: { status: "IN_USE" },
  });
  expect(realChange.ok(), await realChange.text()).toBeTruthy();
  expect(realChange.headers()["x-correlation-id"]).toBe(correlationId);
  const realIncident = await apiPost<{ id: string }>(request, "admin", "/incidents", {
    title: `Incidente real ${suffix}`,
    description: "Incidente operacional criado para verificar o isolamento dos dados simulados.",
    severity: "CRITICAL",
    electionId,
    electoralZoneId: zoneId,
    pollingPlaceId: placeId,
    categoryId: incidentCategoryId,
  });

  const scenario = await apiPost<{ id: string }>(request, "admin", "/simulations/scenarios", {
    name: `Isolamento ${suffix}`,
    electionId,
    seed: 42,
    events: [
      { type: "INCIDENT_CRITICAL", offsetSeconds: 1, targetType: "POLLING_PLACE", targetId: placeId, probability: 100 },
      { type: "ASSET_FAILURE", offsetSeconds: 2, targetType: "ASSET", targetId: asset.id, probability: 100 },
      { type: "ASSET_FAILURE", offsetSeconds: 3, targetType: "ASSET", targetId: asset.id, probability: 100 },
    ],
  });
  await apiPost(request, "admin", `/simulations/scenarios/${scenario.id}/publish`);
  const run = await apiPost<{ id: string }>(request, "admin", "/simulations", {
    name: `Execução de isolamento ${suffix}`,
    electionId,
    scenarioId: scenario.id,
    speed: 1,
    probability: "HIGH",
    connectivity: false,
    equipment: false,
    transmission: false,
    logistics: false,
    applyToOperations: true,
  });
  await apiPost(request, "admin", `/simulations/${run.id}/start`);
  const step = await apiPost<{ events: Array<{ incidentId: string | null; result: string }> }>(
    request, "admin", `/simulations/${run.id}/step`,
  );
  expect(step.events.map((event) => event.result)).toEqual(["APPLIED", "APPLIED", "APPLIED"]);
  const simulatedIncidentId = step.events[0].incidentId;
  expect(simulatedIncidentId).toBeTruthy();
  await expect(apiGet<Asset>(request, "admin", `/inventory/${asset.id}`)).resolves.toMatchObject({
    status: "MAINTENANCE",
    condition: "ATTENTION",
  });

  const attention = await apiGet<{
    criticalItems: Array<{ sourceId: string }>;
    warnings: Array<{ sourceId: string }>;
  }>(request, "admin", "/command-center/attention", { electionId, electoralZoneId: zoneId });
  const attentionIds = [...attention.criticalItems, ...attention.warnings].map((item) => item.sourceId);
  expect(attentionIds).toContain(realIncident.id);
  expect(attentionIds).not.toContain(simulatedIncidentId);

  const scope = { electionId, pollingPlaceId: placeId, from, to };
  const metric = "incidentsOpened";
  for (const includeSimulated of [false, true]) {
    const expected = includeSimulated ? 2 : 1;
    const filters = includeSimulated ? { ...scope, includeSimulated } : scope;
    const incidents = await apiGet<{ summary: { total: number } }>(request, "admin", "/reports/incidents", filters);
    expect(incidents.summary.total).toBe(expected);
    const series = await apiGet<IncidentSeries>(request, "admin", "/reports/timeseries", {
      ...filters, metric, granularity: "day",
    });
    expect(countIncidents(series.buckets)).toBe(expected);
    const json = await apiGet<{
      scope: { includeSimulated: boolean };
      sections: { incidents: { summary: { total: number } } };
      timeseries: Record<string, IncidentSeries["buckets"]>;
    }>(request, "admin", "/reports/export.json", { ...filters, metrics: metric });
    expect(json.scope.includeSimulated).toBe(includeSimulated);
    expect(json.sections.incidents.summary.total).toBe(expected);
    expect(countIncidents(json.timeseries[metric])).toBe(expected);
    const exportParams = includeSimulated ? { ...scope, includeSimulated: "true" } : scope;
    const csv = await request.get(`${API_BASE}/reports/export.csv`, { headers: admin, params: exportParams });
    expect(csv.ok(), await csv.text()).toBeTruthy();
    expect(await csv.text()).toContain(`"Incidentes abertos","${expected}"`);
    const pdf = await request.get(`${API_BASE}/reports/export.pdf`, { headers: admin, params: exportParams });
    expect(pdf.ok()).toBeTruthy();
    expect(pdf.headers()["content-type"]).toContain("application/pdf");
    expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  }

  const viewName = `Isolamento ${suffix}`;
  const view = await apiPost<{ id: string }>(request, "admin", "/reports/views", {
    name: viewName,
    shared: false,
    filters: { ...scope, includeSimulated: true },
    metricsJson: [metric],
    granularity: "day",
  });
  const viewParams = { viewId: view.id, includeSimulated: "false", pollingPlaceId: "local-inexistente" };
  const savedCsv = await request.get(`${API_BASE}/reports/export.csv`, { headers: admin, params: viewParams });
  expect(savedCsv.ok(), await savedCsv.text()).toBeTruthy();
  expect(await savedCsv.text()).toContain(`"Visão salva","${viewName}"`);
  expect(await savedCsv.text()).toContain('"Incidentes abertos","2"');
  const savedPdf = await request.get(`${API_BASE}/reports/export.pdf`, { headers: admin, params: viewParams });
  expect(savedPdf.ok()).toBeTruthy();
  expect(savedPdf.headers()["content-disposition"]).toContain(suffix);
  for (const format of ["csv", "pdf"]) {
    const forbidden = await request.get(`${API_BASE}/reports/export.${format}`, { headers: supervisor, params: { viewId: view.id } });
    expect(forbidden.status()).toBe(403);
  }
  const exportWithoutPermission = await request.get(`${API_BASE}/reports/export.csv`, { headers: viewer, params: scope });
  expect(exportWithoutPermission.status()).toBe(403);

  const auditQuery = { from, to, entityId: asset.id, eventName: "asset.status_changed" };
  for (const path of ["/audit", "/audit/explorer"]) {
    const audit = await apiGet<AuditRows>(request, "admin", path, auditQuery);
    expect(audit.total).toBe(1);
    expect(audit.items).toMatchObject([{ correlationId, entityId: asset.id, eventName: "asset.status_changed" }]);
  }
  const timeline = await apiGet<AuditRows>(request, "admin", `/audit/entities/Asset/${asset.id}`);
  expect(timeline.items.filter((event) => event.eventName === "asset.status_changed"))
    .toMatchObject([{ correlationId, entityId: asset.id }]);
  const correlated = await apiGet<{ events: AuditRows["items"] }>(request, "admin", `/audit/correlation/${correlationId}`);
  expect(correlated.events).toContainEqual(expect.objectContaining({ entityId: asset.id, eventName: "asset.status_changed" }));
  const simulatedAudit = await apiGet<AuditRows>(request, "admin", "/audit/explorer", {
    from, to, entityId: simulatedIncidentId,
  });
  expect(simulatedAudit.total).toBe(0);

  await apiPost(request, "admin", `/simulations/${run.id}/finish`);
  await expect(apiGet<Asset>(request, "admin", `/inventory/${asset.id}`)).resolves.toMatchObject({
    status: "IN_USE",
    condition: "GOOD",
  });
});

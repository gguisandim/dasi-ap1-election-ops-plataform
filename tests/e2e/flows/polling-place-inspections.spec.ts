import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";
import {
  API_BASE,
  apiGet,
  apiPost,
  apiPut,
  currentUser,
  seed,
  tokenFor,
} from "../helpers/api";

const endpoint = "/polling-place-inspections";

interface Inspection {
  id: string;
  version: number;
  updatedAt: string;
  status: string;
  fitness: string;
  responses: Array<{ id: string; answer: string }>;
  findings: Array<{
    id: string;
    status: string;
    blocking: boolean;
    resolution?: string;
  }>;
  evidenceLinks: Array<{ evidenceId: string; targetId: string }>;
  reviews: Array<{ decision: string; reviewerId: string }>;
  history: Array<{ action: string }>;
}

test("persiste a vistoria e exige revisão segregada sem impeditivos abertos", async ({
  request,
}) => {
  const { electionId, zoneId, placeId } = await seed(request);
  const executor = await currentUser(request, "admin");
  const reviewer = await currentUser(request, "supervisor");
  const catalog = await apiGet<Array<{ id: string; code: string }>>(
    request,
    "admin",
    `${endpoint}/catalog`,
  );
  const template = catalog.find(
    ({ code }) => code === "STANDARD_ACCESSIBILITY",
  );
  expect(template, "catálogo padrão semeado").toBeDefined();
  const creation = {
    electionId,
    electoralZoneId: zoneId,
    pollingPlaceId: placeId,
    templateId: template!.id,
    inspectionType: `E2E-${randomUUID()}`,
  };

  const viewerHeaders = {
    Authorization: `Bearer ${await tokenFor(request, "viewer")}`,
  };
  expect((await request.get(`${API_BASE}${endpoint}`)).status()).toBe(401);
  expect(
    (
      await request.post(`${API_BASE}${endpoint}`, {
        headers: viewerHeaders,
        data: creation,
      })
    ).status(),
  ).toBe(403);

  let inspection = await apiPost<Inspection>(
    request,
    "admin",
    endpoint,
    creation,
  );
  expect(inspection.status).toBe("DRAFT");
  const path = `${endpoint}/${inspection.id}`;
  const concurrency = () => ({ expectedVersion: inspection.version });
  const decision = () => ({ ...concurrency(), fitness: "FIT" });
  const approveDenied = async (
    role: "viewer" | "admin" | "supervisor",
    status: number,
    message?: string,
  ) => {
    const response = await request.post(`${API_BASE}${path}/approve`, {
      headers: { Authorization: `Bearer ${await tokenFor(request, role)}` },
      data: decision(),
    });
    expect(response.status()).toBe(status);
    if (message) expect((await response.json()).message).toContain(message);
  };

  inspection = await apiPost<Inspection>(
    request,
    "admin",
    `${path}/assignees`,
    {
      ...concurrency(),
      userId: executor.id,
      role: "LEAD",
    },
  );
  inspection = await apiPost<Inspection>(request, "admin", `${path}/schedule`, {
    ...concurrency(),
    plannedAt: new Date().toISOString(),
  });
  expect(inspection.status).toBe("SCHEDULED");
  expect(
    (
      await request.post(`${API_BASE}${path}/start`, {
        headers: viewerHeaders,
        data: concurrency(),
      })
    ).status(),
  ).toBe(403);
  inspection = await apiPost<Inspection>(
    request,
    "admin",
    `${path}/start`,
    concurrency(),
  );
  expect(inspection.status).toBe("IN_PROGRESS");
  expect(inspection.responses.length).toBeGreaterThan(0);
  for (const { id } of inspection.responses) {
    inspection = await apiPut<Inspection>(
      request,
      "admin",
      `${path}/responses/${id}`,
      {
        ...concurrency(),
        answer: "COMPLIANT",
      },
    );
  }

  inspection = await apiPost<Inspection>(request, "admin", `${path}/findings`, {
    ...concurrency(),
    title: "Acesso obstruído",
    description: "Obstrução na entrada principal",
    dimension: "ACCESS",
    severity: "CRITICAL",
  });
  expect(inspection.findings).toHaveLength(1);
  const [finding] = inspection.findings;
  expect(finding).toMatchObject({ blocking: true, status: "OPEN" });
  const evidenceId = randomUUID();
  inspection = await apiPut<Inspection>(
    request,
    "admin",
    `${path}/evidence-links`,
    {
      ...concurrency(),
      evidenceId,
      targetType: "FINDING",
      targetId: finding.id,
    },
  );
  inspection = await apiPost<Inspection>(
    request,
    "admin",
    `${path}/submit`,
    concurrency(),
  );
  expect(inspection.status).toBe("SUBMITTED");
  await approveDenied("supervisor", 400, "Pendência impeditiva aberta");

  inspection = await apiPost<Inspection>(
    request,
    "supervisor",
    `${path}/request-changes`,
    {
      ...concurrency(),
      reason: "Remover a obstrução antes da aprovação",
    },
  );
  expect(inspection.status).toBe("CHANGES_REQUESTED");
  inspection = await apiPost<Inspection>(
    request,
    "admin",
    `${path}/start`,
    concurrency(),
  );
  const resolution = "Obstrução removida da entrada principal";
  inspection = await apiPost<Inspection>(
    request,
    "admin",
    `${path}/findings/${finding.id}/resolve`,
    {
      ...concurrency(),
      resolution,
    },
  );
  inspection = await apiPost<Inspection>(
    request,
    "admin",
    `${path}/submit`,
    concurrency(),
  );
  await approveDenied("viewer", 403);
  await approveDenied("admin", 400, "Revisor deve ser diferente do executor");
  await apiPost<Inspection>(
    request,
    "supervisor",
    `${path}/approve`,
    decision(),
  );

  const persisted = await apiGet<Inspection>(request, "supervisor", path);
  expect(persisted).toMatchObject({ status: "APPROVED", fitness: "FIT" });
  expect(
    persisted.responses.every(({ answer }) => answer === "COMPLIANT"),
  ).toBe(true);
  expect(persisted.findings).toEqual([
    expect.objectContaining({ id: finding.id, status: "RESOLVED", resolution }),
  ]);
  expect(persisted.evidenceLinks).toEqual([
    expect.objectContaining({ evidenceId, targetId: finding.id }),
  ]);
  expect(persisted.reviews).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        decision: "APPROVED",
        reviewerId: reviewer.id,
      }),
      expect.objectContaining({
        decision: "CHANGES_REQUESTED",
        reviewerId: reviewer.id,
      }),
    ]),
  );
  expect(persisted.history.map(({ action }) => action)).toEqual(
    expect.arrayContaining([
      "STARTED",
      "FINDING_CREATED",
      "FINDING_RESOLVED",
      "CHANGES_REQUESTED",
      "APPROVED",
    ]),
  );
});

async function createInspection(request: APIRequestContext) {
  const { electionId, zoneId, placeId } = await seed(request);
  const catalog = await apiGet<Array<{ id: string; code: string }>>(request, "admin", `${endpoint}/catalog`);
  const template = catalog.find(({ code }) => code === "STANDARD_ACCESSIBILITY")!;
  const inspection = await apiPost<Inspection>(request, "admin", endpoint, { electionId, electoralZoneId: zoneId, pollingPlaceId: placeId, templateId: template.id, inspectionType: `CONCURRENCY-${randomUUID()}` });
  return { inspection, path: `${endpoint}/${inspection.id}`, headers: { Authorization: `Bearer ${await tokenFor(request, "admin")}` } };
}

test("rejeita escrita sequencial obsoleta com código estável", async ({ request }) => {
  const { inspection, path, headers } = await createInspection(request);
  expect(inspection.version).toBe(1);
  const saved = await request.patch(`${API_BASE}${path}`, { headers, data: { expectedVersion: inspection.version, accessNotes: "Entrada principal" } });
  expect(saved.status()).toBe(200);
  expect((await saved.json() as Inspection).version).toBe(2);
  const stale = await request.patch(`${API_BASE}${path}`, { headers, data: { expectedVersion: inspection.version, accessNotes: "Escrita obsoleta" } });
  expect(stale.status()).toBe(409);
  expect(await stale.json()).toMatchObject({ code: "STALE_VERSION" });
  expect(await apiGet<Inspection>(request, "admin", path)).toMatchObject({ version: 2, accessNotes: "Entrada principal" });
});

test("admite uma única escrita concorrente da mesma versão", async ({ request }) => {
  const { inspection, path, headers } = await createInspection(request);
  const attempts = await Promise.all(["Portão norte", "Portão sul"].map((accessNotes) => request.patch(`${API_BASE}${path}`, { headers, data: { expectedVersion: inspection.version, accessNotes } })));
  expect(attempts.map((result) => result.status()).sort()).toEqual([200, 409]);
  expect(await attempts.find((result) => result.status() === 409)!.json()).toMatchObject({ code: "STALE_VERSION" });
  const winner = await attempts.find((result) => result.status() === 200)!.json();
  expect(await apiGet<Inspection>(request, "admin", path)).toMatchObject({ version: inspection.version + 1, accessNotes: winner.accessNotes });
});

test("atribuição incrementa versão e falha de validação não a consome", async ({ request }) => {
  const { inspection, path, headers } = await createInspection(request);
  const executor = await currentUser(request, "admin");
  const invalid = await request.post(`${API_BASE}${path}/assignees`, { headers, data: { expectedVersion: inspection.version, userId: randomUUID(), role: "LEAD" } });
  expect(invalid.status()).toBe(400);
  expect((await apiGet<Inspection>(request, "admin", path)).version).toBe(inspection.version);
  const assigned = await apiPost<Inspection>(request, "admin", `${path}/assignees`, { expectedVersion: inspection.version, userId: executor.id, role: "LEAD" });
  expect(assigned.version).toBe(inspection.version + 1);
  const stale = await request.post(`${API_BASE}${path}/assignees`, { headers, data: { expectedVersion: inspection.version, userId: executor.id, role: "INSPECTOR" } });
  expect(stale.status()).toBe(409);
  expect(await stale.json()).toMatchObject({ code: "STALE_VERSION" });
});

test("resposta incrementa versão e preserva compatibilidade de timestamp", async ({ request }) => {
  const initial = await createInspection(request);
  const { path, headers } = initial;
  const executor = await currentUser(request, "admin");
  let inspection = await apiPost<Inspection>(request, "admin", `${path}/assignees`, { expectedVersion: initial.inspection.version, userId: executor.id, role: "LEAD" });
  inspection = await apiPost<Inspection>(request, "admin", `${path}/schedule`, { expectedVersion: inspection.version, plannedAt: new Date().toISOString() });
  inspection = await apiPost<Inspection>(request, "admin", `${path}/start`, { expectedVersion: inspection.version });
  const responsePath = `${path}/responses/${inspection.responses[0].id}`;
  const invalid = await request.put(`${API_BASE}${responsePath}`, { headers, data: { expectedVersion: inspection.version, answer: "NON_COMPLIANT" } });
  expect(invalid.status()).toBe(400);
  expect((await apiGet<Inspection>(request, "admin", path)).version).toBe(inspection.version);
  const saved = await apiPut<Inspection>(request, "admin", responsePath, { expectedUpdatedAt: inspection.updatedAt, answer: "COMPLIANT" });
  expect(saved.version).toBe(inspection.version + 1);
  const stale = await request.put(`${API_BASE}${responsePath}`, { headers, data: { expectedUpdatedAt: inspection.updatedAt, answer: "COMPLIANT" } });
  expect(stale.status()).toBe(409);
  expect(await stale.json()).toMatchObject({ code: "STALE_VERSION" });
  expect((await apiGet<Inspection>(request, "admin", path)).version).toBe(saved.version);
});

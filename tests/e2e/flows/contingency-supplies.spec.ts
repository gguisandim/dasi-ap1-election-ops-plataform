import { expect, test, type APIRequestContext } from "@playwright/test";
import { apiGet, apiPost, statusOf, uniqueSuffix } from "../helpers/api";
import { loginAs } from "../helpers/ui";

const root = "/contingency-supplies";
const calls = `${root}/calls`;
const supplies = `${root}/supplies`;

interface Call {
  id: string;
  code: string;
  status: string;
  reportedAt: string;
  slaDeadline: string;
  allocations: Array<{ assetId: string; releasedAt: string | null }>;
  swaps: Array<{ fromAssetId: string; toAssetId: string; mrTransferred: boolean }>;
  supplyMovements: Array<{ supplyId: string; kind: string; quantity: number; balanceAfter: number }>;
  act: { summary: string; signers: Array<{ name: string; role: string }> } | null;
}

interface Section {
  id: string;
  electionId: string;
  pollingPlaceId: string;
  electoralZoneId: string;
}

async function electionContext(request: APIRequestContext) {
  const { pollingSections } = await apiGet<{ pollingSections: Section[] }>(
    request, "admin", `${root}/references`,
  );
  const section = pollingSections[0];
  expect(section, "o seed deve ter uma seção ativa").toBeDefined();
  return section;
}

function callBody(section: Section, failureType: "SUPPLY" | "HARDWARE") {
  return {
    electionId: section.electionId,
    pollingSectionId: section.id,
    failureType,
    severity: "CRITICAL",
    description: `Interrupção operacional no fluxo E2E ${uniqueSuffix()}`,
  };
}

test("registra a troca de urna, restaura a votação e publica a trilha de auditoria", async ({ request }) => {
  const section = await electionContext(request);
  const assetTypes = await apiGet<Array<{ id: string; key: string }>>(
    request, "admin", "/inventory/types",
  );
  const votingMachine = assetTypes.find(({ key }) => key === "VOTING_MACHINE");
  if (!votingMachine) throw new Error("O seed deve ter o tipo Urna.");
  const createUrna = (status: "AVAILABLE" | "IN_USE") =>
    apiPost<{ id: string }>(request, "admin", "/inventory", {
      assetTag: `E2E-CT-${uniqueSuffix().toUpperCase()}`,
      name: "Urna de teste de contingência",
      typeId: votingMachine.id,
      electoralZoneId: section.electoralZoneId,
      pollingPlaceId: section.pollingPlaceId,
      condition: "GOOD",
      status,
    });
  const titular = await createUrna("IN_USE");
  const reserva = await createUrna("AVAILABLE");
  const body = callBody(section, "HARDWARE");
  expect(await statusOf(request, "viewer", "POST", calls, body)).toBe(403);
  const call = await apiPost<Call>(request, "admin", calls, body);
  const path = `${calls}/${call.id}`;
  expect(call.code).toMatch(/^CT-\d{4}-\d+$/);
  expect(call.status).toBe("OPEN");
  expect(Date.parse(call.slaDeadline) - Date.parse(call.reportedAt)).toBe(30 * 60_000);
  const triage = { decision: "REPLACE_URNA", notes: "Diagnóstico técnico registrado." };
  expect(await statusOf(request, "viewer", "POST", `${path}/triage`, triage)).toBe(403);
  expect(await apiPost<Call>(request, "admin", `${path}/triage`, triage)).toMatchObject({ status: "TRIAGED" });
  expect(await statusOf(request, "admin", "POST", `${path}/dispatch`, {})).toBe(400);
  const concurrent = await apiPost<Call>(request, "admin", calls, callBody(section, "HARDWARE"));
  const competingPath = `${calls}/${concurrent.id}`;
  await apiPost(request, "admin", `${competingPath}/triage`, triage);
  const dispatchResults = await Promise.all([path, competingPath].map((entry) =>
    statusOf(request, "admin", "POST", `${entry}/dispatch`, { assetId: reserva.id }),
  ));
  const successes = dispatchResults.filter((status) => status >= 200 && status < 300);
  expect(successes).toHaveLength(1);
  expect(dispatchResults).toContain(409);
  const winningPath = dispatchResults[0] === 409 ? competingPath : path;
  const losingPath = winningPath === path ? competingPath : path;
  const winner = await apiGet<Call>(request, "admin", winningPath);
  expect(winner).toMatchObject({
    status: "DISPATCHED",
    allocations: [expect.objectContaining({ assetId: reserva.id, releasedAt: null })],
  });
  expect(await apiGet<Call>(request, "admin", losingPath)).toMatchObject({
    status: "TRIAGED",
    allocations: [],
  });
  await apiPost(request, "admin", `${losingPath}/cancel`, { reason: "Sem reserva disponível." });

  const swap = {
    fromAssetId: titular.id,
    toAssetId: reserva.id,
    brokenSealNumber: "ROMPIDO-E2E",
    newSealNumber: "NOVO-E2E",
    mrTransferred: true,
    mrTransferNotes: "Transferência registrada na ata.",
  };
  expect(await statusOf(request, "admin", "POST", `${winningPath}/swap`, {
    ...swap,
    fromAssetId: reserva.id,
  })).toBe(400);
  expect(await statusOf(request, "admin", "POST", `${winningPath}/swap`, {
    ...swap,
    newSealNumber: swap.brokenSealNumber,
  })).toBe(400);
  expect(await apiPost<Call>(request, "admin", `${winningPath}/swap`, swap)).toMatchObject({
    status: "SWAPPED",
    swaps: [expect.objectContaining(swap)],
  });
  expect(await apiGet(request, "admin", `/inventory/${reserva.id}`)).toMatchObject({ status: "IN_USE" });

  const notes = "Votação restabelecida e confirmada em campo.";
  expect(await statusOf(request, "admin", "POST", `${winningPath}/restore`, { notes })).toBe(400);
  expect(await apiPost<Call>(request, "admin", `${winningPath}/restore`, { notes, confirmed: true })).toMatchObject({
    status: "RESTORED",
  });
  const signer = { role: "Presidência da mesa", name: `Responsável E2E ${uniqueSuffix()}` };
  const act = {
    summary: "Troca concluída com verificação dos lacres.",
    decisions: "Substituição autorizada pela coordenação.",
    signers: [signer],
  };
  expect(await statusOf(request, "admin", "POST", `${winningPath}/close`, { ...act, signers: [] })).toBe(400);
  await apiPost<Call>(request, "admin", `${winningPath}/close`, act);
  expect(await apiGet<Call>(request, "admin", winningPath)).toMatchObject({
    status: "CLOSED",
    act: { summary: act.summary, signers: [expect.objectContaining(signer)] },
    allocations: [expect.objectContaining({ assetId: reserva.id, releasedAt: expect.any(String) })],
  });

  const list = await apiGet<{ items: Array<{ id: string }> }>(request, "admin", calls, {
    search: winner.code,
    status: "CLOSED",
  });
  expect(list.items.map(({ id }) => id)).toEqual([winner.id]);
  expect(JSON.stringify(list)).not.toContain(signer.name);
  await expect.poll(async () => JSON.stringify(await apiGet(
    request, "admin", `/audit/entities/ContingencyCall/${winner.id}`,
  ))).toContain("contingency.call_closed");
  const audit = JSON.stringify(await apiGet(request, "admin", `/audit/entities/ContingencyCall/${winner.id}`));
  for (const event of [
    "contingency.call_opened",
    "contingency.call_triaged",
    "contingency.reserve_allocated",
    "contingency.urna_swapped",
    "contingency.voting_restored",
  ]) expect(audit).toContain(event);
  expect(audit).not.toContain(signer.name);
});

test("mantém saldo e chamado consistentes quando o despacho não pode ser atendido", async ({ request }) => {
  const section = await electionContext(request);
  const supply = await apiPost<{ id: string }>(request, "admin", supplies, {
    key: `BOBINA-${uniqueSuffix()}`,
    name: "Bobina crítica E2E",
    unit: "unidade",
  });
  await apiPost(request, "admin", `${supplies}/${supply.id}/stock`, {
    quantity: 3,
    minimumQuantity: 1,
  });
  const call = await apiPost<Call>(request, "admin", calls, callBody(section, "SUPPLY"));
  const path = `${calls}/${call.id}`;
  await apiPost(request, "admin", `${path}/triage`, { decision: "RESUPPLY" });
  const failed = await statusOf(request, "admin", "POST", `${path}/dispatch`, {
    supplies: [
      { supplyId: supply.id, quantity: 2, scopeKey: "GLOBAL" },
      { supplyId: supply.id, quantity: 2, scopeKey: "GLOBAL" },
    ],
  });
  expect(failed).toBe(409);
  expect(await apiGet<Call>(request, "admin", path)).toMatchObject({
    status: "TRIAGED",
    supplyMovements: [],
  });
  expect(await apiPost<Call>(request, "admin", `${path}/dispatch`, {
    supplies: [{ supplyId: supply.id, quantity: 3, scopeKey: "GLOBAL" }],
  })).toMatchObject({
    status: "DISPATCHED",
    supplyMovements: [{
      supplyId: supply.id,
      kind: "OUT",
      quantity: 3,
      balanceAfter: 0,
    }],
  });
  expect(await apiPost<Call>(request, "admin", `${path}/cancel`, {
    reason: "Exercício encerrado pela coordenação.",
  })).toMatchObject({ status: "CANCELLED" });
});

test("mostra um chamado do banco no cockpit acessado pela fila", async ({ page, request }) => {
  const section = await electionContext(request);
  const call = await apiPost<Call>(request, "admin", calls, callBody(section, "HARDWARE"));
  await loginAs(page, "admin");
  await page.goto(`${calls}/${call.id}`);
  await expect(page.getByRole("heading", { name: call.code })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Linha do tempo" })).toBeVisible();
  await page.goto(calls);
  await expect(page.getByRole("heading", { name: "Fila de chamados" })).toBeVisible();
  await page.getByLabel("Buscar chamado").fill(call.code);
  await page.getByRole("link", { name: call.code, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/calls/${call.id}$`));
  await apiPost(request, "admin", `${calls}/${call.id}/cancel`, {
    reason: "Exercício de interface encerrado.",
  });
});

import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { apiGet, apiPostMultipart, apiPut, currentUser, seed } from "../helpers/api";
import { loginAs } from "../helpers/ui";

const endpoint = "/polling-place-inspections";
interface Inspection {
  id: string;
  version: number;
  updatedAt: string;
  status: string;
  fitness: string;
  progress: number;
  assignees: Array<{ userId: string; active: boolean }>;
  responses: Array<{ id: string; title: string; dimension: string; answer: string }>;
  findings: Array<{ id: string; status: string }>;
}
test.use({ actionTimeout: 20_000 });

async function keyboardActivate(page: Page, name: string) {
  const button = page.getByRole("button", { name, exact: true });
  await button.focus();
  await expect(button).toBeFocused();
  await page.keyboard.press("Enter");
}

test("opera vistoria pelas telas, filtra território, revisa impeditivo e preserva histórico", async ({ page, browser, request }) => {
  const context = await seed(request);
  const executor = await currentUser(request, "admin");
  const catalog = await apiGet<Array<{ id: string; code: string }>>(request, "admin", `${endpoint}/catalog`);
  const template = catalog.find(({ code }) => code === "STANDARD_ACCESSIBILITY")!;
  expect(template).toBeDefined();
  await loginAs(page, "admin");
  await page.goto(endpoint);
  await expect(page.getByRole("heading", { name: "Vistorias de locais", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Exigem atenção", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Dimensões críticas", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Nova vistoria", exact: true }).last().click();
  await page.getByRole("combobox", { name: "Pleito", exact: true }).selectOption(context.electionId);
  await page.getByRole("combobox", { name: "Zona", exact: true }).selectOption(context.zoneId);
  await page.getByRole("combobox", { name: "Local", exact: true }).selectOption(context.placeId);
  await page.getByRole("combobox", { name: "Formulário", exact: true }).selectOption(template.id);
  await page.getByRole("textbox", { name: "Tipo", exact: true }).fill(`UI-${randomUUID()}`);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Criar vistoria", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).not.toHaveURL(/\/polling-place-inspections\/new$/);
  await expect(page).toHaveURL(/\/polling-place-inspections\/[^/]+$/);
  await expect(page.getByText(/rodada 1/, { exact: false })).toBeVisible();
  const id = page.url().split("/").at(-1)!;
  const path = `${endpoint}/${id}`;
  let inspection = await apiGet<Inspection>(request, "admin", path);
  const refresh = async () => {
    await page.reload();
    await expect(page.getByRole("heading", { name: context.placeName, exact: true })).toBeVisible();
    inspection = await apiGet<Inspection>(request, "admin", path);
  };
  const changed = async (action: () => Promise<void>) => {
    const before = (await apiGet<Inspection>(request, "admin", path)).version;
    await action();
    await expect.poll(async () => (await apiGet<Inspection>(request, "admin", path)).version).toBe(before + 1);
    await refresh();
  };
  await page.getByRole("combobox", { name: "Responsável", exact: true }).selectOption(executor.id);
  await page.getByRole("combobox", { name: "Papel do responsável", exact: true }).selectOption("LEAD");
  await changed(() => keyboardActivate(page, "Atribuir"));
  expect(inspection.assignees).toContainEqual(expect.objectContaining({ userId: executor.id, active: true }));
  await page.getByLabel("Data planejada", { exact: true }).fill("2026-11-28T09:00");
  await changed(() => keyboardActivate(page, "Agendar"));
  expect(inspection.status).toBe("SCHEDULED");
  await changed(() => keyboardActivate(page, "Iniciar execução"));
  expect(inspection.status).toBe("IN_PROGRESS");

  for (const [dimension, label] of Object.entries({ ACCESS: "Acesso", ENERGY: "Energia", CONNECTIVITY: "Conectividade", SIGNAGE: "Sinalização", INFRASTRUCTURE: "Infraestrutura" })) {
    await expect(page.getByRole("heading", { name: label, exact: true })).toBeVisible();
    const response = inspection.responses.find((item) => item.dimension === dimension)!;
    expect(response).toBeDefined();
    const row = page.getByRole("article").filter({ has: page.getByText(response.title, { exact: true }) }).first();
    await row.getByRole("combobox", { name: `Resposta: ${response.title}`, exact: true }).selectOption("COMPLIANT");
    await expect(row.getByRole("textbox", { name: `Observação: ${response.title}`, exact: true })).toBeVisible();
    await expect(row.getByRole("textbox", { name: `Justificativa: ${response.title}`, exact: true })).toBeVisible();
    await changed(() => row.getByRole("button", { name: "Salvar", exact: true }).click());
  }
  // O restante é preparado pela API para concentrar o navegador no fluxo e nas
  // cinco dimensões sem replicar dezenas de interações equivalentes.
  for (const response of inspection.responses.filter(({ answer }) => answer !== "COMPLIANT")) {
    inspection = await apiPut<Inspection>(request, "admin", `${path}/responses/${response.id}`, { expectedVersion: inspection.version, answer: "COMPLIANT" });
  }
  await refresh();
  await page.goto(`${path}/findings`);
  await page.getByPlaceholder("Título", { exact: true }).fill("Entrada bloqueada na vistoria UI");
  await page.getByPlaceholder("Descrição", { exact: true }).fill("Barreira temporária impede a passagem.");
  await page.getByRole("combobox", { name: "Severidade", exact: true }).selectOption("CRITICAL");
  await keyboardActivate(page, "Criar achado");
  await expect.poll(async () => (await apiGet<Inspection>(request, "admin", path)).findings.length).toBe(1);
  inspection = await apiGet<Inspection>(request, "admin", path);
  const evidence = await apiPostMultipart<{ id: string }>(request, "admin", "/evidence", { title: "Registro de vistoria UI", type: "RECEIPT", electionId: context.electionId }, { name: "vistoria.txt", mimeType: "text/plain", buffer: Buffer.from("Registro de barreira e posterior remoção na vistoria de teste.") });
  const finding = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Entrada bloqueada na vistoria UI", exact: true }) });
  await finding.getByRole("textbox", { name: "ID da evidência para finding", exact: true }).fill(evidence.id);
  await finding.getByRole("button", { name: "Vincular", exact: true }).click();
  await expect(finding.getByRole("link", { name: evidence.id, exact: true })).toHaveAttribute("href", `/evidence/${evidence.id}`);
  await finding.getByRole("link", { name: evidence.id, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/evidence/${evidence.id}$`));
  await expect(page.getByText("Registro de vistoria UI", { exact: true }).first()).toBeVisible();
  await page.goBack();
  await expect(finding.getByRole("heading", { name: "Entrada bloqueada na vistoria UI", exact: true })).toBeVisible();
  await page.goto(path);
  await changed(() => keyboardActivate(page, "Enviar para revisão"));
  expect(inspection.status).toBe("SUBMITTED");

  const reviewContext = await browser.newContext({ baseURL: new URL(page.url()).origin });
  const reviewer = await reviewContext.newPage();
  try {
    await loginAs(reviewer, "supervisor");
    await reviewer.goto(path);
    await expect(reviewer.getByRole("combobox", { name: "Aptidão da revisão", exact: true })).toBeVisible();
    await keyboardActivate(reviewer, "Aprovar");
    await expect(reviewer.getByText("Pendência impeditiva aberta", { exact: true })).toBeVisible();
    await reviewer.getByPlaceholder("Justificativa da revisão", { exact: true }).fill("Remover a barreira antes de aprovar o local.");
    await keyboardActivate(reviewer, "Solicitar ajustes");
    await expect.poll(async () => (await apiGet<Inspection>(request, "admin", path)).status).toBe("CHANGES_REQUESTED");
    await refresh();
    await changed(() => keyboardActivate(page, "Iniciar execução"));
    await page.goto(`${path}/findings`);
    await finding.getByPlaceholder("Descrição da resolução", { exact: true }).fill("Barreira removida e rota acessível conferida.");
    await finding.getByRole("button", { name: "Resolver", exact: true }).click();
    await expect.poll(async () => (await apiGet<Inspection>(request, "admin", path)).findings[0].status).toBe("RESOLVED");
    await page.goto(path);
    inspection = await apiGet<Inspection>(request, "admin", path);
    await changed(() => keyboardActivate(page, "Enviar para revisão"));
    await reviewer.reload();
    await reviewer.getByRole("combobox", { name: "Aptidão da revisão", exact: true }).selectOption("FIT");
    await keyboardActivate(reviewer, "Aprovar");
    await expect.poll(async () => (await apiGet<Inspection>(request, "admin", path)).status).toBe("APPROVED");
    await expect(reviewer.getByText("Aprovada", { exact: true })).toBeVisible();
    await expect(reviewer.getByText("Apto", { exact: true })).toBeVisible();
  } finally { await reviewContext.close(); }
  await page.goto(`${path}/history`);
  await expect(page.getByRole("heading", { name: "Histórico operacional", exact: true })).toBeVisible();
  await expect(page.getByText("APPROVED", { exact: true })).toBeVisible();
  await page.goto(`${endpoint}/list`);
  await page.getByRole("combobox", { name: "Pleito", exact: true }).selectOption(context.electionId);
  await page.getByRole("combobox", { name: "Zona", exact: true }).selectOption(context.zoneId);
  await page.getByRole("combobox", { name: "Local", exact: true }).selectOption(context.placeId);
  await page.getByRole("combobox", { name: "Responsável", exact: true }).selectOption(executor.id);
  await page.getByRole("combobox", { name: "Status", exact: true }).selectOption("APPROVED");
  await expect(page.locator(`a[href="${path}"]`)).toBeVisible();
  await page.getByRole("combobox", { name: "Status", exact: true }).selectOption("CANCELLED");
  await expect(page.getByText("Nenhuma vistoria encontrada.", { exact: true })).toBeVisible();
  await page.goto(endpoint);
  await page.getByRole("combobox", { name: "Pleito", exact: true }).selectOption(context.electionId);
  await page.getByRole("combobox", { name: "Zona", exact: true }).selectOption(context.zoneId);
  const scopedResponse = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === "/api/polling-place-inspections/dashboard" && url.searchParams.get("assigneeId") === executor.id;
  }, { timeout: 20_000 });
  await page.getByRole("combobox", { name: "Responsável", exact: true }).selectOption(executor.id);
  const scoped = await (await scopedResponse).json() as { coverage: number; approved: number; total: number };
  expect(scoped.approved).toBeGreaterThanOrEqual(1);
  expect(scoped.total).toBeGreaterThanOrEqual(scoped.approved);
  await expect(page.getByText("Vistorias aprovadas (%)", { exact: true }).locator("..").locator("strong")).toHaveText(`${scoped.coverage}%`);
});

test("interface mantém erro explícito, permite repetir leitura e adapta navegação ao celular", async ({ page }) => {
  await loginAs(page, "admin");
  const failing = /\/api\/polling-place-inspections\/dashboard(?:\?|$)/;
  await page.route(failing, (route) => route.fulfill({ status: 503, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ message: "Vistorias temporariamente indisponíveis no teste" }) }));
  await page.goto(endpoint);
  await expect(page.getByText("Vistorias temporariamente indisponíveis no teste", { exact: true })).toBeVisible();
  await page.unroute(failing);
  await page.getByRole("button", { name: /Tentar novamente/ }).click();
  await expect(page.getByRole("heading", { name: "Exigem atenção", exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("heading", { name: "Vistorias de locais", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

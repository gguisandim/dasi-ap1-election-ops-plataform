import { randomInt } from "node:crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { API_BASE, apiGet, apiPost, statusOf, uniqueSuffix } from "../helpers/api";
import { loginAs, openModule } from "../helpers/ui";

const root = "/poll-workers";
type Role = "PRESIDENT" | "FIRST_WORKER" | "SECOND_WORKER" | "SECRETARY";

interface References {
  rounds: { id: string; electionId: string; electionDate: string }[];
  zones: { id: string; electionId: string }[];
  places: { id: string; electoralZoneId: string }[];
  sections: { id: string; pollingPlaceId: string }[];
}

interface Composition {
  quorum: number;
  canOpen: boolean;
  windowOpen: boolean;
  slots: {
    role: Role;
    assignment: { id: string; summonsId: string } | null;
  }[];
}

interface Summons {
  id: string;
  status: string;
}

interface Certificate {
  id: string;
  kind: string;
  hours: number | null;
}

interface Report {
  attendanceCount: number;
  expectedCount: number;
  attendanceRate: number | null;
  absences: unknown[];
  certificates: Certificate[];
}

const voterTitle = () => String(randomInt(1_000_000_000_000)).padStart(12, "0");

async function freeTable(request: APIRequestContext) {
  const references = await apiGet<References>(request, "admin", `${root}/references`);
  const round = references.rounds.find(({ electionDate }) => electionDate.startsWith("2026-10-04"));
  if (!round) throw new Error("O seed deve conter o primeiro turno de demonstração.");

  const zones = new Set(references.zones.filter((zone) => zone.electionId === round.electionId).map(({ id }) => id));
  const places = new Map(
    references.places.filter((place) => zones.has(place.electoralZoneId)).map((place) => [place.id, place]),
  );
  for (const section of references.sections) {
    const place = places.get(section.pollingPlaceId);
    if (!place) continue;
    const path = `${root}/sections/${section.id}`;
    const composition = () => apiGet<Composition>(request, "admin", `${path}/composition`, { roundId: round.id });
    const table = await composition();
    if (table.slots.every(({ assignment }) => assignment === null)) {
      return { round, place, section, path, composition };
    }
  }
  throw new Error("O pleito de demonstração deve ter uma seção sem composição.");
}

test("convoca, decide dispensa, compõe a mesa e emite documentos com presença registrada", async ({ request }) => {
  const { round, place, section, path, composition } = await freeTable(request);
  const reportQuery = { electionId: round.electionId, roundId: round.id };
  const baseline = await apiGet<Report>(request, "admin", `${root}/report`, reportQuery);
  const newWorker = async (label: string) => {
    const input = {
      name: `${label} ${uniqueSuffix()}`,
      voterTitle: voterTitle(),
      email: `mesario-${uniqueSuffix()}@example.test`,
      electoralZoneId: place.electoralZoneId,
      origin: "VOLUNTEER",
    };
    const worker = await apiPost<{ id: string }>(request, "admin", root, input);
    return { ...worker, ...input };
  };

  const summoned = async (pollWorkerId: string, role: Role, reserve = false) =>
    apiPost<Summons>(request, "admin", `${root}/summons`, {
      pollWorkerId,
      electionId: round.electionId,
      electoralZoneId: place.electoralZoneId,
      role,
      ...(reserve ? { reserve } : { pollingSectionId: section.id }),
    });

  const president = await newWorker("Presidência");
  expect(await statusOf(request, "viewer", "POST", root, { ...president, id: undefined })).toBe(403);
  const viewerList = await apiGet<{ items: Record<string, unknown>[] }>(request, "viewer", root);
  const viewerWorker = viewerList.items.find(({ id }) => id === president.id);
  expect(viewerWorker).toMatchObject({ id: president.id, name: president.name });
  expect(viewerWorker).not.toHaveProperty("voterTitle");
  expect(viewerWorker).not.toHaveProperty("email");

  const presidency = await summoned(president.id, "PRESIDENT");
  expect(presidency.status).toBe("SUMMONED");
  const letterPath = `${root}/summons/${presidency.id}/letter`;
  expect(await statusOf(request, "viewer", "GET", letterPath)).toBe(403);
  const letter = await apiGet<{ body: string }>(request, "admin", letterPath);
  expect(letter.body).toContain(president.name);
  const notice = await apiGet<{ body: string }>(request, "admin", `${root}/summons/notice`, {
    electionId: round.electionId,
    electoralZoneId: place.electoralZoneId,
  });
  expect(notice.body).toContain(president.name);
  expect(notice.body).not.toContain(president.voterTitle);
  await apiPost(request, "admin", `${root}/summons/${presidency.id}/send`, { externalDelivered: true });
  expect(await apiPost<Summons>(request, "admin", `${root}/summons/${presidency.id}/confirm`)).toMatchObject({ status: "CONFIRMED" });

  const contender = await newWorker("Candidato à vaga ocupada");
  expect(await statusOf(request, "admin", "POST", `${root}/summons`, {
    pollWorkerId: contender.id,
    electionId: round.electionId,
    electoralZoneId: place.electoralZoneId,
    role: "PRESIDENT",
    pollingSectionId: section.id,
  })).toBe(409);

  const worker = await newWorker("Primeiro mesário");
  const first = await summoned(worker.id, "FIRST_WORKER");
  const relief = await newWorker("Reserva de primeiro mesário");
  const reserve = await summoned(relief.id, "FIRST_WORKER", true);
  const secretary = await newWorker("Secretaria");
  const dispensed = await summoned(secretary.id, "SECRETARY");
  const dispensePath = `${root}/summons/${dispensed.id}/dispense`;
  const decision = {
    reason: "Impedimento legal documentado",
    documentRef: "Processo acadêmico 007",
    decision: "Dispensa deferida pela autoridade competente",
  };
  expect(await statusOf(request, "admin", "POST", dispensePath, { reason: decision.reason })).toBe(400);
  expect(await statusOf(request, "operator", "POST", dispensePath, decision)).toBe(403);
  expect(await apiPost<Summons>(request, "admin", dispensePath, decision)).toMatchObject({ status: "DISPENSED" });

  const tableBefore = await composition();
  expect(tableBefore).toMatchObject({ quorum: 0, canOpen: false, windowOpen: true });
  const presidentSlot = tableBefore.slots.find(({ role }) => role === "PRESIDENT")?.assignment;
  const firstSlot = tableBefore.slots.find(({ role }) => role === "FIRST_WORKER")?.assignment;
  if (!presidentSlot || !firstSlot) throw new Error("As vagas titulares devem estar ocupadas.");
  expect(firstSlot.summonsId).toBe(first.id);
  const presidentCheckin = { roundId: round.id, assignmentId: presidentSlot.id, signature: president.name };
  expect(await statusOf(request, "viewer", "POST", `${path}/checkin`, presidentCheckin)).toBe(403);
  const concurrentCheckins = await Promise.all([
    statusOf(request, "technician", "POST", `${path}/checkin`, presidentCheckin),
    statusOf(request, "technician", "POST", `${path}/checkin`, presidentCheckin),
  ]);
  expect(concurrentCheckins.filter((status) => status >= 200 && status < 300)).toHaveLength(1);
  expect(concurrentCheckins).toContain(409);
  expect(await composition()).toMatchObject({ quorum: 1, canOpen: false });
  expect(await statusOf(request, "admin", "POST", `${path}/reserve`, {
    roundId: round.id,
    summonsId: reserve.id,
  })).toBe(409);
  await apiPost(request, "technician", `${path}/absence`, { roundId: round.id, assignmentId: firstSlot.id });
  await apiPost(request, "admin", `${path}/reserve`, { roundId: round.id, summonsId: reserve.id });

  const reserveSlot = (await composition()).slots.find(({ role }) => role === "FIRST_WORKER")?.assignment;
  if (!reserveSlot) throw new Error("A reserva deve assumir a vaga.");
  expect(reserveSlot).toMatchObject({ summonsId: reserve.id });
  expect(reserveSlot.id).not.toBe(firstSlot.id);
  await apiPost(request, "technician", `${path}/checkin`, {
    roundId: round.id,
    assignmentId: reserveSlot.id,
    signature: relief.name,
  });
  expect(await composition()).toMatchObject({ quorum: 2, canOpen: true });

  const trainingPath = `${root}/trainings/record`;
  const training = {
    summonsId: presidency.id,
    module: "APP",
    score: 95,
    hours: 2.5,
    completedAt: "2026-10-03T11:00:00.000Z",
  };
  expect(await statusOf(request, "admin", "POST", trainingPath, { ...training, score: 101 })).toBe(400);
  const result = await apiPost<{ id: string }>(request, "admin", trainingPath, training);
  expect(await apiPost(request, "admin", trainingPath, { ...training, hours: 3 }))
    .toMatchObject({ id: result.id, hours: 3 });

  const certificates = `${root}/certificates`;
  const workedDay = { kind: "WORKED_DAY", roundId: round.id, summonsId: presidency.id };
  expect(await statusOf(request, "admin", "POST", certificates, { ...workedDay, summonsId: first.id }))
    .toBeGreaterThanOrEqual(400);
  const worked = await apiPost<Certificate>(request, "admin", certificates, workedDay);
  expect(await apiPost(request, "admin", certificates, workedDay)).toMatchObject({ id: worked.id });
  const hours = await apiPost<Certificate>(request, "admin", certificates, {
    kind: "TRAINING_HOURS",
    summonsId: presidency.id,
  });
  expect(hours).toMatchObject({ kind: "TRAINING_HOURS", hours: 3 });
  const printable = await apiGet<{ body: string }>(request, "admin", `${certificates}/${worked.id}`);
  expect(printable.body).toContain(president.name);

  const report = await apiGet<Report>(request, "admin", `${root}/report`, reportQuery);
  expect(report.attendanceCount).toBe(baseline.attendanceCount + 2);
  expect(report.expectedCount).toBe(baseline.expectedCount + 3);
  expect(report.attendanceRate).toBe(Math.round(report.attendanceCount / report.expectedCount * 10_000) / 100);
  expect(report.absences).toHaveLength(baseline.absences.length + 1);
  expect(report.certificates).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: worked.id }),
    expect.objectContaining({ id: hours.id }),
  ]));
});

test("entrega a carta uma única vez ao inbox do destinatário associado", async ({ request }) => {
  const references = await apiGet<References>(request, "admin", `${root}/references`);
  const zone = references.zones[0];
  if (!zone) throw new Error("O seed deve conter uma zona eleitoral.");
  const roles = await apiGet<{ id: string; key: string }[]>(request, "admin", "/users/roles");
  const viewer = roles.find(({ key }) => key === "VIEWER");
  if (!viewer) throw new Error("O seed deve conter o perfil VIEWER.");

  const name = `Destinatário de convocação ${uniqueSuffix()}`;
  const email = `destinatario-${uniqueSuffix()}@example.test`;
  const password = `FixtureOnly-${uniqueSuffix()}-A!`;
  const user = await apiPost<{ id: string }>(request, "admin", "/users", { name, email, password, roleIds: [viewer.id] });
  const title = voterTitle();
  const worker = await apiPost<{ id: string }>(request, "admin", root, {
    name, voterTitle: title, electoralZoneId: zone.id, origin: "SUMMONED", userId: user.id,
  });
  const summons = await apiPost<Summons>(request, "admin", `${root}/summons`, {
    pollWorkerId: worker.id, electionId: zone.electionId, electoralZoneId: zone.id, role: "SECOND_WORKER", reserve: true,
  });
  const sendPath = `${root}/summons/${summons.id}/send`;
  const sent = await apiPost<{ sentAt: string }>(request, "admin", sendPath);
  expect(await apiPost(request, "admin", sendPath)).toMatchObject(sent);

  const login = await request.post(`${API_BASE}/auth/login`, { data: { email, password } });
  expect(login.ok()).toBeTruthy();
  const { token } = await login.json() as { token: string };
  const inbox = await request.get(`${API_BASE}/notifications`, {
    headers: { Authorization: `Bearer ${token}` },
    params: { eventName: "poll-workers.summons.sent" },
  });
  expect(inbox.ok()).toBeTruthy();
  const { items } = await inbox.json() as { items: { entityId: string; message: string; title: string }[] };
  expect(items).toHaveLength(1);
  expect(items[0]).toMatchObject({ entityId: summons.id, title: "Carta convocatória" });
  expect(items[0].message).toContain(name);
  expect(items[0].message).not.toContain(title);
});

test("abre mesários pela navegação e carrega o relatório do turno", async ({ page, request }) => {
  const references = await apiGet<References>(request, "admin", `${root}/references`);
  const round = references.rounds.find(({ electionDate }) => electionDate.startsWith("2026-10-04"));
  if (!round) throw new Error("O seed deve conter o primeiro turno de demonstração.");
  const report = await apiGet<Report>(request, "admin", `${root}/report`, { electionId: round.electionId, roundId: round.id });

  await loginAs(page, "admin");
  await openModule(page, "Operações", root, "Cadastro de mesários");
  const navigation = page.getByRole("navigation", { name: "Gestão de mesários" });
  await navigation.getByRole("link", { name: "Relatório e certificados" }).click();
  await expect(page.getByRole("heading", { name: "Relatório de comparecimento e certificados" })).toBeVisible();
  await page.getByRole("combobox", { name: "Pleito", exact: true }).selectOption(round.electionId);
  await page.getByRole("combobox", { name: "Turno", exact: true }).selectOption(round.id);
  await expect(page.getByRole("heading", { name: "Comparecimento", exact: true })).toBeVisible();
  const metric = page.locator("dl").filter({ hasText: "Presenças registradas" }).locator("dd");
  await expect(metric).toHaveText(String(report.attendanceCount));
  await expect(page.getByRole("heading", { name: "Documentos emitidos" })).toBeVisible();
});

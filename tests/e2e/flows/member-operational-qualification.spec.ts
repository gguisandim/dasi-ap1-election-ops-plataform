import { expect, test } from "@playwright/test";
import { API_BASE, apiGet, apiPatch, apiPost, seed, statusOf, tokenFor, uniqueSuffix } from "../helpers/api";
import { loginAs } from "../helpers/ui";

test.use({ actionTimeout: 15_000, timezoneId: "UTC" });

interface MemberDetail {
  status: string;
  qualifications: Array<{ specialtyId: string; validUntil: string }>;
}

test("explica capacitações incompatíveis e libera a alocação após regularização", async ({ page, request }) => {
  const suffix = uniqueSuffix();
  const { electionId, fieldRoleId } = await seed(request);
  const team = await apiPost<{ id: string }>(request, "admin", "/field-teams", {
    name: `Equipe de capacitação ${suffix}`,
    code: `CAP-${suffix}`,
    electionId,
    responsibleName: "Coordenação de Campo",
  });
  const specialty = await apiPost<{ id: string; name: string }>(
    request,
    "admin",
    "/field-teams/specialties",
    { key: `qualification-${suffix}`, name: `Capacitação em campo ${suffix}` },
  );
  const createMember = async (name: string) => {
    const { id } = await apiPost<{ id: string }>(request, "admin", "/field-teams/members", {
      teamId: team.id,
      roleId: fieldRoleId,
      name,
      specialtyIds: [specialty.id],
    });
    return { id, name, path: `/field-teams/members/${id}` };
  };

  const first = await createMember(`Operadora ${suffix}`);
  const second = await createMember(`Operador ${suffix}`);
  const allocationPath = "/field-teams/allocations";
  const checkPath = `${allocationPath}/qualification-check`;
  const activity = `Cobertura com capacitação ${suffix}`;
  const allocation = {
    electionId,
    teamId: team.id,
    activity,
    startsAt: "2028-02-28T23:00:00Z",
    endsAt: "2028-02-29T20:00:00Z",
    requiredQualificationIds: [specialty.id],
  };
  const expiredQualification = { specialtyId: specialty.id, validUntil: "2028-02-28" };
  const renewedQualification = { specialtyId: specialty.id, validUntil: "2028-02-29" };
  await loginAs(page, "admin");
  await page.goto(first.path);
  await expect(page.getByRole("heading", { name: "Capacitações operacionais" })).toBeVisible();
  await page.getByRole("combobox", { name: "Capacitação", exact: true }).selectOption(specialty.id);
  await page.getByLabel("Validade", { exact: true }).fill(expiredQualification.validUntil);
  await page.getByRole("button", { name: "Salvar capacitação" }).click();
  await expect(page.getByText(/28\/02\/2028|2028-02-28/)).toBeVisible();

  expect(await statusOf(request, "viewer", "PATCH", first.path, {
    qualifications: [renewedQualification],
  })).toBe(403);
  expect(await statusOf(request, "admin", "PATCH", first.path, {
    qualifications: [{ ...renewedQualification, validUntil: "2028-02-30" }],
  })).toBe(400);
  expect(await statusOf(request, "admin", "PATCH", first.path, {
    qualifications: [null],
  })).toBe(400);
  const original = await apiGet<MemberDetail>(request, "admin", first.path);
  expect(original.qualifications).toMatchObject([expiredQualification]);

  await page.goto(allocationPath);
  await page.getByRole("combobox", { name: "Pleito", exact: true }).selectOption(electionId);
  await page.getByRole("combobox", { name: "Equipe", exact: true }).selectOption(team.id);
  await page.getByLabel("Atividade", { exact: true }).fill(activity);
  await page.getByLabel("Início", { exact: true }).fill("2028-02-28T23:00");
  await page.getByLabel("Fim", { exact: true }).fill("2028-02-29T20:00");
  await page.getByRole("checkbox", { name: specialty.name }).check();
  await page.getByRole("button", { name: "Consultar compatibilidade" }).click();
  await expect(page.getByText(new RegExp(`${first.name}.*capaci.*venc`, "i"))).toBeVisible();
  await expect(page.getByText(new RegExp(`${second.name}.*capaci.*ausen`, "i"))).toBeVisible();

  const requestHeaders = { Authorization: `Bearer ${await tokenFor(request, "admin")}` };
  expect(await statusOf(request, "viewer", "POST", checkPath, allocation)).toBe(403);
  expect(await statusOf(request, "admin", "POST", checkPath, {
    ...allocation,
    requiredQualificationIds: null,
  })).toBe(400);
  expect(await apiPost(request, "admin", checkPath, {
    ...allocation,
    memberId: first.id,
    endsAt: undefined,
  })).toMatchObject({ eligible: true, incompatibilities: [] });
  const check = await apiPost<{ eligible: boolean; incompatibilities: unknown[] }>(
    request,
    "admin",
    checkPath,
    allocation,
  );
  expect(check).toMatchObject({
    eligible: false,
    incompatibilities: expect.arrayContaining([
      {
        code: "EXPIRED_QUALIFICATION",
        memberId: first.id,
        memberName: first.name,
        specialtyId: specialty.id,
        specialtyName: specialty.name,
        validUntil: "2028-02-28",
      },
      {
        code: "MISSING_QUALIFICATION",
        memberId: second.id,
        memberName: second.name,
        specialtyId: specialty.id,
        specialtyName: specialty.name,
      },
    ]),
  });
  expect(check.incompatibilities).toHaveLength(2);
  const blocked = await request.post(`${API_BASE}${allocationPath}`, {
    headers: requestHeaders,
    data: allocation,
  });
  expect(blocked.status()).toBe(409);
  expect(await blocked.json()).toMatchObject({ details: check });
  const afterBlock = await apiGet<MemberDetail>(request, "admin", first.path);
  expect(afterBlock.status).toBe("AVAILABLE");

  await page.goto(first.path);
  await page.getByRole("button", { name: "Renovar", exact: true }).click();
  await page.getByLabel("Validade", { exact: true }).fill(renewedQualification.validUntil);
  await page.getByRole("button", { name: "Salvar capacitação" }).click();
  await expect(page.getByText(/29\/02\/2028|2028-02-29/)).toBeVisible();
  await apiPatch(request, "admin", second.path, { qualifications: [renewedQualification] });
  expect(await apiPost(request, "admin", checkPath, allocation)).toMatchObject({
    eligible: true,
    incompatibilities: [],
  });

  await apiPatch(request, "admin", second.path, { qualifications: [] });
  expect(await statusOf(request, "admin", "POST", allocationPath, allocation)).toBe(409);
  await apiPatch(request, "admin", second.path, { qualifications: [renewedQualification] });
  const created = await apiPost<{ id: string }>(request, "admin", allocationPath, allocation);
  expect(await apiPost(request, "admin", checkPath, allocation)).toMatchObject({
    eligible: false,
    incompatibilities: [{ code: "NO_ELIGIBLE_MEMBERS" }],
  });
  const allocations = await apiGet<Array<{ id: string; activity: string; requiredQualificationIds: string[] }>>(
    request,
    "admin",
    allocationPath,
    { electionId },
  );
  expect(allocations.filter((item) => item.activity === activity)).toEqual([
    expect.objectContaining({ id: created.id, requiredQualificationIds: [specialty.id] }),
  ]);
});

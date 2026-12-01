import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { API_BASE, apiGet, apiPatch, apiPost, currentUser, seed, tokenFor } from "../helpers/api";
import { loginAs } from "../helpers/ui";

test("administração da plataforma e gestão de trabalho: papéis, catálogo e subtarefas", async ({
  request,
}) => {
  const { electionId } = await seed(request);

  // 1. RBAC: catálogo de permissões
  const permissions = await apiGet<Record<string, Array<{ key: string; action: string }>>>(
    request,
    "admin",
    "/permissions",
  );
  expect(permissions).toBeDefined();
  expect(Object.keys(permissions).length).toBeGreaterThan(0);

  // 2. Administração de papéis (roles)
  const roleName = `Papel Operacional ${randomUUID().slice(0, 8)}`;
  const role = await apiPost<{ id: string; name: string; key: string; permissions: Array<{ permission: { key: string } }> }>(
    request,
    "admin",
    "/roles",
    {
      name: roleName,
      description: "Papel de teste para gestão de trabalho",
      permissionKeys: ["tasks.read", "tasks.manage", "roles.read"],
    },
  );
  expect(role.id).toBeDefined();
  expect(role.name).toBe(roleName);
  expect(role.permissions.map((entry) => entry.permission.key)).toContain("tasks.read");

  // Consulta lista de papéis
  const roles = await apiGet<Array<{ id: string; name: string }>>(request, "admin", "/roles");
  expect(roles.some((r) => r.id === role.id)).toBe(true);

  // 3. Gestão de Tarefas — Rótulos e Marcos
  const labelName = `Urgente-${randomUUID().slice(0, 6)}`;
  const label = await apiPost<{ id: string; name: string }>(
    request,
    "admin",
    "/tasks/labels",
    { name: labelName },
  );
  expect(label.id).toBeDefined();
  expect(label.name).toBe(labelName);

  const milestoneName = `Marco Preparação ${randomUUID().slice(0, 6)}`;
  const milestone = await apiPost<{ id: string; name: string }>(
    request,
    "admin",
    "/tasks/milestones",
    {
      electionId,
      name: milestoneName,
      description: "Marco de entrega das urnas",
    },
  );
  expect(milestone.id).toBeDefined();
  expect(milestone.name).toBe(milestoneName);

  // 4. Criação de Tarefa Pai
  const parentTask = await apiPost<{ id: string; title: string; status: string }>(
    request,
    "admin",
    "/tasks",
    {
      electionId,
      title: `Tarefa Principal ${randomUUID().slice(0, 8)}`,
      description: "Preparar seções eleitorais",
      priority: "HIGH",
    },
  );
  expect(parentTask.id).toBeDefined();
  expect(parentTask.status).toBe("PENDING");
  await apiPatch(request, "admin", `/tasks/${parentTask.id}`, {
    labelIds: [label.id], milestoneId: milestone.id,
  });

  // 5. Criação de Subtarefa
  const subtask = await apiPost<{ id: string; title: string; parentId: string }>(
    request,
    "admin",
    `/tasks/${parentTask.id}/subtasks`,
    {
      title: `Subtarefa 1 ${randomUUID().slice(0, 6)}`,
      priority: "MEDIUM",
    },
  );
  expect(subtask.id).toBeDefined();
  expect(subtask.parentId).toBe(parentTask.id);

  // Consulta subtarefas da tarefa pai
  const subtasksList = await apiGet<Array<{ id: string }>>(
    request,
    "admin",
    `/tasks/${parentTask.id}/subtasks`,
  );
  expect(subtasksList.some((s) => s.id === subtask.id)).toBe(true);

  // 6. Regra de conclusão: tarefa pai não pode ser concluída com subtarefa aberta
  const completeAttempt = await request.patch(`${API_BASE}/tasks/${parentTask.id}`, {
    headers: { Authorization: `Bearer ${await tokenFor(request, "admin")}` },
    data: { status: "DONE" },
  });
  expect(completeAttempt.status()).toBe(400);

  // 7. Concluir subtarefa e depois concluir tarefa pai
  const completeSubtask = await request.patch(`${API_BASE}/tasks/${subtask.id}`, {
    headers: { Authorization: `Bearer ${await tokenFor(request, "admin")}` },
    data: { status: "DONE" },
  });
  expect(completeSubtask.ok()).toBe(true);

  const completeParent = await request.patch(`${API_BASE}/tasks/${parentTask.id}`, {
    headers: { Authorization: `Bearer ${await tokenFor(request, "admin")}` },
    data: { status: "DONE" },
  });
  expect(completeParent.ok()).toBe(true);

  // 8. Preparation Checklists — Visão Consolidada de Overview
  const overview = await apiGet<Array<{ id: string; readiness?: number }>>(
    request,
    "admin",
    "/preparation-checklists/overview",
  );
  expect(Array.isArray(overview)).toBe(true);
});

test("administração: revogação imediata, múltiplos perfis e proteção de contas", async ({ request }) => {
  const suffix = randomUUID().slice(0, 8);
  const adminHeaders = { Authorization: `Bearer ${await tokenFor(request, "admin")}` };
  const role = await apiPost<{ id: string }>(request, "admin", "/roles", {
    name: `Leitura ${suffix}`, permissionKeys: ["tasks.read"],
  });
  const secondRole = await apiPost<{ id: string }>(request, "admin", "/roles", {
    name: `Consulta ${suffix}`, permissionKeys: ["roles.read", "audit.read"],
  });
  const email = `gestao-${suffix}@eops.local`;
  const password = `TesteGestao-${randomUUID()}`;
  const user = await apiPost<{ id: string }>(request, "admin", "/users", {
    name: `Usuário ${suffix}`, email, password, roleIds: [role.id],
  });
  const login = await request.post(`${API_BASE}/auth/login`, { data: { email, password } });
  expect(login.ok()).toBe(true);
  const { token } = await login.json() as { token: string };
  const userHeaders = { Authorization: `Bearer ${token}` };
  expect((await request.get(`${API_BASE}/tasks`, { headers: userHeaders })).status()).toBe(200);
  expect((await request.patch(`${API_BASE}/tasks/bulk`, {
    headers: userHeaders, data: { ids: ["inexistente"], priority: "HIGH" },
  })).status()).toBe(403);
  expect((await request.get(`${API_BASE}/tasks`)).status()).toBe(401);
  expect((await request.get(`${API_BASE}/tasks`, {
    headers: { Authorization: "Bearer token-invalido" },
  })).status()).toBe(401);

  const invalidRole = await request.post(`${API_BASE}/roles`, {
    headers: adminHeaders, data: { name: `Inválido ${suffix}`, permissionKeys: ["inventada.manage"] },
  });
  expect(invalidRole.status()).toBe(400);
  await apiPost(request, "admin", `/users/${user.id}/roles`, { roleIds: [secondRole.id] });
  const detail = await apiGet<{ effectivePermissions: string[]; permissionsByRole: Record<string, string[]> }>(
    request, "admin", `/users/${user.id}`,
  );
  expect(detail.effectivePermissions).toEqual(["audit.read", "roles.read", "tasks.read"]);
  expect(detail.permissionsByRole[role.id]).toEqual(["tasks.read"]);
  expect((await request.delete(`${API_BASE}/roles/${role.id}`, { headers: adminHeaders })).status()).toBe(400);

  await apiPatch(request, "admin", `/roles/${role.id}`, { active: false });
  expect((await request.get(`${API_BASE}/tasks`, { headers: userHeaders })).status()).toBe(403);
  await apiPatch(request, "admin", `/roles/${role.id}`, { active: true });
  expect((await request.get(`${API_BASE}/tasks`, { headers: userHeaders })).status()).toBe(200);
  await apiPatch(request, "admin", `/roles/${role.id}`, { permissionKeys: ["roles.read"] });
  expect((await request.get(`${API_BASE}/tasks`, { headers: userHeaders })).status()).toBe(403);
  await apiPatch(request, "admin", `/users/${user.id}/status`, { status: "LOCKED" });
  expect((await request.get(`${API_BASE}/roles`, { headers: userHeaders })).status()).toBe(401);
  await apiPatch(request, "admin", `/users/${user.id}/status`, { status: "ACTIVE" });
  expect((await request.get(`${API_BASE}/roles`, { headers: userHeaders })).status()).toBe(200);
  const audit = await apiGet<{ items: Array<{ eventName: string }> }>(request, "admin", "/audit", {
    entityType: "access", entityId: user.id, eventName: "access.user_status_changed",
    from: new Date(Date.now() - 3_600_000).toISOString(), to: new Date().toISOString(),
  });
  expect(audit.items.filter((entry) => entry.eventName === "access.user_status_changed")).toHaveLength(2);
  const restrictedResponse = await request.get(`${API_BASE}/audit`, {
    headers: userHeaders,
    params: {
      entityType: "access", entityId: user.id,
      from: new Date(Date.now() - 3_600_000).toISOString(), to: new Date().toISOString(),
    },
  });
  expect(restrictedResponse.status()).toBe(200);
  const restricted = await restrictedResponse.json() as { items: unknown[]; restrictedCategories: string[] };
  expect(restricted.items).toEqual([]);
  expect(restricted.restrictedCategories).toContain("access");
  expect((await request.delete(`${API_BASE}/users/${user.id}/roles/${role.id}`, { headers: adminHeaders })).ok()).toBe(true);
  await apiPatch(request, "admin", `/users/${user.id}/roles`, { roleIds: [] });
  expect((await apiGet<{ effectivePermissions: string[] }>(request, "admin", `/users/${user.id}`)).effectivePermissions).toEqual([]);
  expect((await request.delete(`${API_BASE}/roles/${role.id}`, { headers: adminHeaders })).ok()).toBe(true);
  expect((await request.delete(`${API_BASE}/roles/${secondRole.id}`, { headers: adminHeaders })).ok()).toBe(true);

  const admin = await currentUser(request, "admin");
  expect((await request.patch(`${API_BASE}/users/${admin.id}/status`, {
    headers: adminHeaders, data: { status: "INACTIVE" },
  })).status()).toBe(400);
  const systemRoles = await apiGet<Array<{ id: string; system: boolean }>>(request, "admin", "/roles");
  const systemRole = systemRoles.find((item) => item.system)!;
  expect(systemRole).toBeDefined();
  expect((await request.delete(`${API_BASE}/roles/${systemRole.id}`, { headers: adminHeaders })).status()).toBe(400);
  expect((await request.patch(`${API_BASE}/roles/${systemRole.id}`, {
    headers: adminHeaders, data: { active: false },
  })).status()).toBe(400);
});

test("tarefas: hierarquia, filtros privados, lote atômico e checklist não bloqueante", async ({ request }) => {
  const { electionId, zoneId, placeId } = await seed(request);
  const suffix = randomUUID().slice(0, 8);
  const headers = { Authorization: `Bearer ${await tokenFor(request, "admin")}` };
  const parent = await apiPost<{ id: string }>(request, "admin", "/tasks", {
    electionId, electoralZoneId: zoneId, pollingPlaceId: placeId, title: `Pai ${suffix}`,
  });
  const child = await apiPost<{ id: string; electionId: string; electoralZoneId: string; pollingPlaceId: string }>(
    request, "admin", `/tasks/${parent.id}/subtasks`, { title: `Filha ${suffix}` },
  );
  expect(child).toMatchObject({ electionId, electoralZoneId: zoneId, pollingPlaceId: placeId });
  expect((await request.post(`${API_BASE}/tasks/${child.id}/subtasks`, {
    headers, data: { title: "Terceiro nível rejeitado" },
  })).status()).toBe(400);
  const item = await apiPost<{ id: string; done: boolean }>(request, "admin", `/tasks/${child.id}/checklist-items`, {
    title: "Passo interno pendente", order: 1,
  });
  expect(item.done).toBe(false);
  await apiPatch(request, "admin", `/tasks/${child.id}`, { status: "DONE" });
  const rejected = await request.patch(`${API_BASE}/tasks/bulk`, {
    headers, data: { ids: [parent.id, "inexistente"], priority: "CRITICAL" },
  });
  expect(rejected.status()).toBe(400);
  expect((await apiGet<{ priority: string }>(request, "admin", `/tasks/${parent.id}`)).priority).toBe("MEDIUM");
  await apiPatch(request, "admin", "/tasks/bulk", { ids: [parent.id, child.id], priority: "HIGH" });
  for (const id of [parent.id, child.id]) {
    expect((await apiGet<{ priority: string }>(request, "admin", `/tasks/${id}`)).priority).toBe("HIGH");
  }
  const label = await apiPost<{ id: string }>(request, "admin", "/tasks/labels", { name: `Rótulo ${suffix}` });
  const milestone = await apiPost<{ id: string }>(request, "admin", "/tasks/milestones", { electionId, name: `Marco ${suffix}` });
  await apiPatch(request, "admin", `/tasks/${parent.id}`, { labelIds: [label.id], milestoneId: milestone.id });
  const filtered = await apiGet<Array<{ id: string }>>(request, "admin", "/tasks", { labelId: label.id, milestoneId: milestone.id });
  expect(filtered.map((entry) => entry.id)).toEqual([parent.id]);
  const saved = await apiPost<{ id: string }>(request, "admin", "/tasks/saved-filters", {
    name: `Filtro ${suffix}`, filters: { labelId: label.id },
  });
  expect((await apiGet<Array<{ id: string }>>(request, "viewer", "/tasks/saved-filters")).some((entry) => entry.id === saved.id)).toBe(false);
  expect((await request.delete(`${API_BASE}/tasks/saved-filters/${saved.id}`, {
    headers: { Authorization: `Bearer ${await tokenFor(request, "operator")}` },
  })).status()).toBe(404);
  const workload = await apiGet<{ byPriority: Record<string, number>; byAssignee: unknown[]; byTeam: unknown[] }>(
    request, "admin", "/tasks/workload", { electionId },
  );
  expect(workload.byPriority.HIGH).toBeGreaterThanOrEqual(2);
  expect(Array.isArray(workload.byAssignee)).toBe(true);
  expect(Array.isArray(workload.byTeam)).toBe(true);
  const dependency = await apiPost<{ id: string }>(request, "admin", "/tasks", {
    electionId, title: `Dependência ${suffix}`,
  });
  await apiPost(request, "admin", `/tasks/${parent.id}/dependencies`, { dependsOnId: dependency.id });
  expect((await request.post(`${API_BASE}/tasks/${dependency.id}/dependencies`, {
    headers, data: { dependsOnId: parent.id },
  })).status()).toBe(400);
  const graph = await apiGet<{ blockedByDependencies: boolean; blockedBy: Array<{ id: string }> }>(
    request, "admin", `/tasks/${parent.id}/dependencies`,
  );
  expect(graph.blockedByDependencies).toBe(true);
  expect(graph.blockedBy.map((entry) => entry.id)).toContain(dependency.id);
  expect((await request.patch(`${API_BASE}/tasks/${parent.id}`, { headers, data: { status: "DONE" } })).status()).toBe(400);
});

test("preparação: snapshot, readiness, bloqueadores, prazo e aprovação consistente", async ({ request, page }) => {
  const { electionId, zoneId, placeId } = await seed(request);
  const { id: assigneeId } = await currentUser(request, "admin");
  const suffix = randomUUID().slice(0, 8);
  const headers = { Authorization: `Bearer ${await tokenFor(request, "admin")}` };
  const template = await apiPost<{ id: string; version: number }>(request, "admin", "/preparation-checklists/templates", {
    name: `Preparação ${suffix}`, items: [
      { title: "Conferência obrigatória", required: true, evidenceRequired: true, order: 1 },
      { title: "Conferência opcional", required: false, evidenceRequired: false, order: 2 },
    ],
  });
  type Checklist = { id: string; readiness: number; criticalBlockers: unknown[]; deadlineState: string; templateVersion: number; status: string; items: Array<{ id: string; title: string }> };
  const checklist = await apiPost<Checklist>(request, "admin", "/preparation-checklists", {
    electionId, electoralZoneId: zoneId, pollingPlaceId: placeId, templateId: template.id,
    dueAt: new Date(Date.now() - 86_400_000).toISOString(),
  });
  expect(checklist.readiness).toBe(0);
  expect(checklist.criticalBlockers).toHaveLength(1);
  expect(checklist.deadlineState).toBe("OVERDUE");
  expect(checklist.templateVersion).toBe(template.version);
  const renamed = await apiPatch<{ version: number }>(request, "admin", `/preparation-checklists/templates/${template.id}`, { name: `Renomeado ${suffix}` });
  expect(renamed.version).toBe(template.version);
  const updated = await apiPatch<{ version: number }>(request, "admin", `/preparation-checklists/templates/${template.id}`, { description: "Nova instrução operacional" });
  expect(updated.version).toBe(template.version + 1);
  await apiPost(request, "admin", `/preparation-checklists/templates/${template.id}/items`, { title: "Novo item", order: 3 });
  const snapshot = await apiGet<Checklist>(request, "admin", `/preparation-checklists/${checklist.id}`);
  expect(snapshot.items).toHaveLength(2);
  expect(snapshot.templateVersion).toBe(template.version);
  const approve = () => request.post(`${API_BASE}/preparation-checklists/${checklist.id}/approve`, { headers });
  expect((await approve()).status()).toBe(400);
  await apiPatch(request, "admin", `/preparation-checklists/${checklist.id}/assignee`, { assigneeId });
  expect((await approve()).status()).toBe(400);
  const itemId = checklist.items[0].id;
  expect((await request.patch(`${API_BASE}/preparation-checklists/items/${itemId}`, {
    headers, data: { status: "COMPLETED" },
  })).status()).toBe(400);
  await apiPost(request, "admin", `/preparation-checklists/items/${itemId}/evidences`, {
    description: "Conferência registrada", url: "https://example.com/evidencia",
  });
  const ready = await apiPatch<Checklist>(request, "admin", `/preparation-checklists/items/${itemId}`, { status: "COMPLETED" });
  expect(ready.readiness).toBe(100);
  expect(ready.criticalBlockers).toHaveLength(0);
  const optionalId = checklist.items[1].id;
  await apiPatch(request, "admin", `/preparation-checklists/items/${optionalId}`, { status: "BLOCKED" });
  expect((await approve()).status()).toBe(400);
  await apiPatch(request, "admin", `/preparation-checklists/items/${optionalId}`, { status: "PENDING" });
  const overview = await apiGet<Array<{ id: string; readiness: number; criticalBlockers: number }>>(
    request, "admin", "/preparation-checklists/overview", { electionId },
  );
  expect(overview.find((row) => row.id === checklist.id)).toMatchObject({ readiness: 100, criticalBlockers: 0 });
  const approved = await apiPost<Checklist>(request, "admin", `/preparation-checklists/${checklist.id}/approve`);
  expect(approved.status).toBe("APPROVED");
  expect(approved.deadlineState).toBe("ON_TRACK");
  expect((await approve()).status()).toBe(400);
  await loginAs(page, "admin");
  await page.goto("/preparation-checklists/overview");
  await expect(page.getByRole("heading", { name: "Visão consolidada" })).toBeVisible();
  const row = page.getByRole("row").filter({ has: page.locator(`a[href="/preparation-checklists/${checklist.id}"]`) });
  await expect(row).toContainText("100%");
  await expect(row).toContainText("Aprovado");
});

test("matriz de perfis apresenta permissões reais de um perfil criado pela API", async ({ request, page }) => {
  const name = `Matriz ${randomUUID().slice(0, 8)}`;
  await apiPost(request, "admin", "/roles", { name, permissionKeys: ["tasks.read"] });
  await loginAs(page, "admin");
  await page.goto("/roles/matrix");
  await expect(page.getByRole("heading", { name: "Matriz de perfis e permissões" })).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: name });
  await expect(row.locator('td[title="tasks.read"]')).toHaveText("✓");
  await expect(row.locator('td[title="tasks.manage"]')).toHaveText("·");
});

import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { API_BASE, apiGet, apiPost, seed, tokenFor } from "../helpers/api";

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
  const role = await apiPost<{ id: string; name: string; key: string; permissionKeys: string[] }>(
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
  expect(role.permissionKeys).toContain("tasks.read");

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
      labelIds: [label.id],
      milestoneId: milestone.id,
    },
  );
  expect(parentTask.id).toBeDefined();
  expect(parentTask.status).toBe("PENDING");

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

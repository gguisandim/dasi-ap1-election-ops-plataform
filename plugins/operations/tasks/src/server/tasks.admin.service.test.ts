import { BadRequestException, NotFoundException } from "@nestjs/common";
import { TaskPriority, TaskStatus } from "@prisma/client";
import type { PrismaService } from "@eops/database";
import type { EventBus } from "@eops/event-bus";
import { describe, expect, it, vi } from "vitest";
import { TasksService } from "./tasks.service";

function createService() {
  const taskSavedFilter = { findUnique: vi.fn(), delete: vi.fn() };
  const task = { findMany: vi.fn(), update: vi.fn() };
  const taskLabel = { count: vi.fn() };
  const user = { findUnique: vi.fn() };
  const tx = {
    task: { update: vi.fn() },
    taskLabelAssignment: { createMany: vi.fn(), deleteMany: vi.fn() },
    taskHistory: { create: vi.fn() },
  };
  const prisma = {
    taskSavedFilter,
    task,
    taskLabel,
    user,
    $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)),
  };
  const eventBus = { emit: vi.fn() };
  const service = new TasksService(prisma as unknown as PrismaService, eventBus as unknown as EventBus);
  return { service, prisma, taskLabel, user, tx, eventBus };
}

describe("saved filter ownership", () => {
  it("hides another user's filter behind a 404", async () => {
    const { service, prisma } = createService();
    prisma.taskSavedFilter.findUnique.mockResolvedValue({ id: "filter-1", userId: "other-user" });
    await expect(service.deleteSavedFilter("filter-1", "current-user")).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.taskSavedFilter.delete).not.toHaveBeenCalled();
  });

  it("deletes the filter when owned by the caller", async () => {
    const { service, prisma } = createService();
    prisma.taskSavedFilter.findUnique.mockResolvedValue({ id: "filter-1", userId: "current-user" });
    await expect(service.deleteSavedFilter("filter-1", "current-user")).resolves.toEqual({ id: "filter-1" });
    expect(prisma.taskSavedFilter.delete).toHaveBeenCalledWith({ where: { id: "filter-1" } });
  });
});

describe("bulk update", () => {
  const task = (id: string, overrides: Record<string, unknown> = {}) => ({
    id,
    title: `Tarefa ${id}`,
    status: TaskStatus.PENDING,
    priority: TaskPriority.LOW,
    completedAt: null,
    dependencies: [] as Array<{ dependsOn: { status: TaskStatus } }>,
    subtasks: [] as Array<{ status: TaskStatus }>,
    ...overrides,
  });

  it("rejects a payload without any mutation field", async () => {
    const { service, prisma } = createService();
    await expect(service.bulkUpdate({ ids: ["a"] }, "actor")).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.task.findMany).not.toHaveBeenCalled();
  });

  it("invalidates the whole batch when any task is missing", async () => {
    const { service, prisma } = createService();
    prisma.task.findMany.mockResolvedValue([task("a")]);
    await expect(service.bulkUpdate({ ids: ["a", "b"], status: TaskStatus.IN_PROGRESS }, "actor")).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("rejects the batch when a task still has unfinished dependencies or subtasks", async () => {
    const { service, prisma } = createService();
    prisma.task.findMany.mockResolvedValue([
      task("a", { dependencies: [{ dependsOn: { status: TaskStatus.PENDING } }] }),
      task("b"),
    ]);
    await expect(service.bulkUpdate({ ids: ["a", "b"], status: TaskStatus.DONE }, "actor")).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("applies the batch atomically and emits a single event", async () => {
    const { service, prisma, tx, eventBus } = createService();
    prisma.task.findMany.mockResolvedValue([task("a"), task("b")]);
    prisma.user.findUnique.mockResolvedValue({ id: "user-1", status: "ACTIVE" });
    prisma.taskLabel.count.mockResolvedValue(1);
    const result = await service.bulkUpdate({ ids: ["a", "b"], priority: TaskPriority.HIGH, assigneeId: "user-1", addLabelIds: ["label-1"] }, "actor");
    expect(result).toEqual({ count: 2, fields: ["priority", "assigneeId", "labels"] });
    expect(tx.task.update).toHaveBeenCalledTimes(2);
    expect(tx.taskHistory.create).toHaveBeenCalledTimes(2);
    expect(eventBus.emit).toHaveBeenCalledTimes(1);
    expect(eventBus.emit).toHaveBeenCalledWith("task.bulk_updated", expect.objectContaining({ count: 2, fields: ["priority", "assigneeId", "labels"] }));
  });
});

describe("integridade do pleito ao editar tarefas", () => {
  function setup(overrides: Record<string, unknown> = {}) {
    const current = {
      id: "tarefa", title: "Conferência", electionId: "pleito-a", parentId: null,
      electoralZoneId: null, pollingPlaceId: null, milestoneId: null,
      status: TaskStatus.PENDING, priority: TaskPriority.MEDIUM, dueAt: null,
      dependencies: [], subtasks: [], labels: [], ...overrides,
    };
    const tx = {
      task: { update: vi.fn(), findUniqueOrThrow: vi.fn().mockResolvedValue(current) },
      taskHistory: { create: vi.fn() },
    };
    const prisma = {
      task: { findUnique: vi.fn().mockResolvedValue(current) },
      election: { findUnique: vi.fn().mockResolvedValue({ id: "pleito-b" }) },
      taskMilestone: { findUnique: vi.fn().mockResolvedValue({ id: "marco", electionId: "pleito-a" }) },
      $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)),
    };
    const service = new TasksService(prisma as unknown as PrismaService, { emit: vi.fn() } as unknown as EventBus);
    return { service, prisma, tx };
  }

  it("impede mover uma subtarefa para pleito diferente do pai", async () => {
    const { service, prisma } = setup({ parentId: "pai", parent: { electionId: "pleito-a" } });
    prisma.task.findUnique.mockResolvedValueOnce({
      id: "filha", electionId: "pleito-a", parentId: "pai", parent: { electionId: "pleito-a" },
      electoralZoneId: null, pollingPlaceId: null, dependencies: [], subtasks: [],
    }).mockResolvedValue({ id: "pai", electionId: "pleito-a" });
    await expect(service.updateTask("filha", { electionId: "pleito-b" }, "ator")).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("impede mover um pai para pleito diferente de suas subtarefas", async () => {
    const { service, prisma } = setup({ subtasks: [{ id: "filha", electionId: "pleito-a", status: TaskStatus.DONE }] });
    await expect(service.updateTask("tarefa", { electionId: "pleito-b" }, "ator")).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("revalida o marco existente quando somente o pleito muda", async () => {
    const { service, prisma } = setup({ milestoneId: "marco" });
    await expect(service.updateTask("tarefa", { electionId: "pleito-b" }, "ator")).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("permite trocar o pleito removendo o marco explicitamente em tarefa sem hierarquia", async () => {
    const { service, prisma, tx } = setup({ milestoneId: "marco" });
    await service.updateTask("tarefa", { electionId: "pleito-b", milestoneId: null }, "ator");
    expect(prisma.taskMilestone.findUnique).not.toHaveBeenCalled();
    expect(tx.task.update).toHaveBeenCalledWith({
      where: { id: "tarefa" }, data: expect.objectContaining({ electionId: "pleito-b", milestoneId: null }),
    });
  });
});

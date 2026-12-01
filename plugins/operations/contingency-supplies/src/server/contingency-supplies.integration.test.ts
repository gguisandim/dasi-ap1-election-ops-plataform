import { randomUUID } from "node:crypto";
import { PrismaService } from "@eops/database";
import { EventBus } from "@eops/event-bus";
import { PERMISSIONS } from "@eops/security";
import { expect, it } from "vitest";
import type { ContingencyInventory } from "./contingency-inventory";
import { ContingencySuppliesService } from "./contingency-supplies.service";

it.skipIf(process.env.EOPS_CONTINGENCY_DB_TESTS !== "1")(
  "persiste estoque e movimentos em conjunto e publica somente saídas confirmadas",
  async () => {
    const permissions = [PERMISSIONS.contingency.read, PERMISSIONS.contingency.supplies];
    const prisma = new PrismaService();
    const eventBus = new EventBus();
    const inventory: ContingencyInventory = {
      async reserveContingencyUrna() {
        throw new Error("O teste de estoque não deve reservar urnas.");
      },
      async swapContingencyUrnas() {
        throw new Error("O teste de estoque não deve trocar urnas.");
      },
      async releaseContingencyReservations() {
        throw new Error("O teste de estoque não deve liberar reservas.");
      },
    };
    const service = new ContingencySuppliesService(prisma, eventBus, inventory);
    const emitted: string[] = [];
    const unsubscribe = eventBus.subscribeAll(({ name }) => {
      emitted.push(name);
    });
    let supplyId: string | undefined;
    try {
      const actor = await prisma.user.findFirstOrThrow({ select: { id: true } });
      const supply = await service.createSupply({
        key: `TESTE-${randomUUID()}`,
        name: "Bobina de integração",
        unit: "unidade",
      }, permissions);
      supplyId = supply.id;
      const stock = await service.upsertStock(supply.id, {
        quantity: 3,
        minimumQuantity: 1,
      }, actor.id, permissions);
      const move = () => service.recordMovement(supply.id, {
        kind: "OUT",
        quantity: 2,
        reason: "Saída concorrente de integração",
      }, actor.id, permissions);

      const results = await Promise.allSettled([move(), move()]);
      expect(results.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
      expect(await prisma.criticalSupplyStock.findUniqueOrThrow({
        where: { id: stock.id },
      })).toMatchObject({ quantity: 1, scopeKey: "GLOBAL" });
      expect(await prisma.criticalSupplyMovement.findMany({
        where: { stockId: stock.id, kind: "OUT" },
      })).toEqual([expect.objectContaining({ quantity: 2, balanceAfter: 1, actorId: actor.id })]);
      expect(emitted.filter((name) => name === "contingency.supply_moved")).toHaveLength(2);
    } finally {
      unsubscribe();
      try {
        if (supplyId) await prisma.criticalSupply.delete({ where: { id: supplyId } });
      } finally {
        await prisma.$disconnect();
      }
    }
  },
  30_000,
);

import { Module, type DynamicModule, type Type } from "@nestjs/common";
import { PrismaService } from "@eops/database";
import { EventBus } from "@eops/event-bus";
import {
  CONTINGENCY_INVENTORY,
  type ContingencyInventory,
} from "./contingency-inventory";
import { ContingencySuppliesController } from "./contingency-supplies.controller";
import { ContingencySuppliesService } from "./contingency-supplies.service";

@Module({
  controllers: [ContingencySuppliesController],
})
export class ContingencySuppliesModule {
  static register(
    inventoryModule: Type,
    inventory: Type<ContingencyInventory>,
  ): DynamicModule {
    return {
      module: ContingencySuppliesModule,
      imports: [inventoryModule],
      providers: [
        { provide: CONTINGENCY_INVENTORY, useExisting: inventory },
        {
          provide: ContingencySuppliesService,
          inject: [PrismaService, EventBus, CONTINGENCY_INVENTORY],
          useFactory: (
            prisma: PrismaService,
            bus: EventBus,
            service: ContingencyInventory,
          ) => new ContingencySuppliesService(prisma, bus, service),
        },
      ],
    };
  }
}

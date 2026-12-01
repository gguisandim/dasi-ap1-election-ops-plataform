import { Module, type DynamicModule, type Type } from "@nestjs/common";
import { PrismaService } from "@eops/database";
import { PollWorkersController } from "./poll-workers.controller";
import { PollWorkersService, type PollWorkersInbox } from "./poll-workers.service";

function pollWorkersClock() {
  const configured = process.env.NODE_ENV === "test" ? process.env.POLL_WORKERS_TEST_NOW : undefined;
  const date = configured ? Date.parse(configured) : Number.NaN;
  return Number.isFinite(date) ? () => new Date(date) : () => new Date();
}

@Module({ controllers: [PollWorkersController] })
export class PollWorkersModule {
  static register(inboxModule: Type, inbox: Type<PollWorkersInbox>): DynamicModule {
    return {
      module: PollWorkersModule,
      imports: [inboxModule],
      providers: [{
        provide: PollWorkersService,
        inject: [PrismaService, inbox],
        useFactory: (prisma: PrismaService, service: PollWorkersInbox) =>
          new PollWorkersService(prisma, service, pollWorkersClock()),
      }],
    };
  }
}

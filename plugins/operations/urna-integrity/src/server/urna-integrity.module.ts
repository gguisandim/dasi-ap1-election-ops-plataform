import { Module } from "@nestjs/common";
import { DatabaseModule } from "@eops/database";
import { EventBusModule } from "@eops/event-bus";
import { UrnaIntegrityController } from "./urna-integrity.controller";
import { UrnaIntegrityService } from "./urna-integrity.service";

@Module({
  imports: [DatabaseModule, EventBusModule],
  controllers: [UrnaIntegrityController],
  providers: [UrnaIntegrityService],
  exports: [UrnaIntegrityService],
})
export class UrnaIntegrityModule {}

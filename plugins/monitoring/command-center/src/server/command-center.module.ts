import { Module } from "@nestjs/common";
import { CommandCenterImpactService } from "./command-center-impact.service";
import { CommandCenterController } from "./command-center.controller";
import { CommandCenterService } from "./command-center.service";
import { CommandCenterSnapshotsService } from "./command-center-snapshots.service";
import { CommandCenterViewsService } from "./command-center-views.service";

@Module({
  controllers: [CommandCenterController],
  providers: [
    CommandCenterImpactService,
    CommandCenterService,
    CommandCenterViewsService,
    CommandCenterSnapshotsService,
  ],
})
export class CommandCenterModule {}

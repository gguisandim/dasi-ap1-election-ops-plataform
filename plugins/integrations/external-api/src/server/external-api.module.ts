import { Module } from "@nestjs/common";
import { ExternalApiController } from "./external-api.controller";
import { ExternalApiService } from "./external-api.service";
import { ExternalApiWorker } from "./external-api.worker";
@Module({controllers:[ExternalApiController],providers:[ExternalApiService,ExternalApiWorker]}) export class ExternalApiModule {}

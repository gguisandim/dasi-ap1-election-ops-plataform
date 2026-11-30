import { Injectable, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { ExternalSyncMode } from "@prisma/client";
import { ExternalApiService } from "./external-api.service";
@Injectable()
export class ExternalApiWorker implements OnModuleInit,OnModuleDestroy { private timer?:ReturnType<typeof setInterval>;private running=false;constructor(private readonly service:ExternalApiService){} onModuleInit(){const configured=Number(process.env.EXTERNAL_API_SYNC_INTERVAL_MS??900000);const interval=Number.isFinite(configured)?Math.max(60000,configured):900000;this.timer=setInterval(()=>void this.drain(),interval);this.timer.unref();}onModuleDestroy(){if(this.timer)clearInterval(this.timer)}async drain(){if(this.running)return;this.running=true;try{await this.service.sync(undefined,ExternalSyncMode.SCHEDULED)}finally{this.running=false}}}

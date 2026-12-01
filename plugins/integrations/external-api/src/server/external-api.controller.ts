import { Body, Controller, Get, Param, Post, Query, Req } from "@nestjs/common";
import { PERMISSIONS, Permissions, type AuthenticatedRequest } from "@eops/security";
import { ExternalApiService } from "./external-api.service";
import { RecordQueryDto, SyncDto } from "./dto/external-api.dto";
@Permissions(PERMISSIONS.externalApi.read)
@Controller("external-api")
export class ExternalApiController { constructor(private readonly service:ExternalApiService){} @Get("records") records(@Query() q:RecordQueryDto){return this.service.records(q)} @Get("records/:id") record(@Param("id") id:string){return this.service.record(id)} @Get("sync-logs") logs(){return this.service.logs()} @Get("sync-logs/:id") log(@Param("id") id:string){return this.service.log(id)} @Permissions(PERMISSIONS.externalApi.manage) @Post("sync") sync(@Body() dto:SyncDto,@Req() req:AuthenticatedRequest){return this.service.sync(dto.entityTypes,undefined,req.user.id)} @Permissions(PERMISSIONS.externalApi.manage) @Post("sync/:id/retry") retry(@Param("id") id:string,@Req() req:AuthenticatedRequest){return this.service.retry(id,req.user.id)} }

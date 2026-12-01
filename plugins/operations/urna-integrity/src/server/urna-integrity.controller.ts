import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import { Permissions } from "@eops/security";
import type { AuthenticatedRequest } from "@eops/security";
import {
  ConcludeSessionDto,
  CreateMockBallotBatchDto,
  CreateSealingDigestDto,
  CreateUrnaSessionDto,
  ReconcileVotesDto,
  TypeMockBallotBatchDto,
  UpdateUrnaSessionDto,
  VerifyHashDto,
} from "./dto/urna-integrity.dto";
import { UrnaIntegrityService } from "./urna-integrity.service";

@Controller("urna-integrity")
export class UrnaIntegrityController {
  constructor(private readonly service: UrnaIntegrityService) {}

  @Get("dashboard")
  @Permissions("urna-integrity.read")
  async getDashboard(@Query("electionId") electionId?: string) {
    return this.service.getDashboard(electionId);
  }

  @Get("sessions")
  @Permissions("urna-integrity.read")
  async listSessions(
    @Query("electionId") electionId?: string,
    @Query("electoralZoneId") electoralZoneId?: string,
    @Query("status") status?: string,
    @Query("modality") modality?: string,
  ) {
    return this.service.listSessions({
      electionId,
      electoralZoneId,
      status,
      modality,
    });
  }

  @Post("sessions")
  @Permissions("urna-integrity.manage")
  async createSession(
    @Body() dto: CreateUrnaSessionDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.createSession(dto, request.user.id);
  }

  @Get("sessions/:id")
  @Permissions("urna-integrity.read")
  async getSessionById(@Param("id") id: string) {
    return this.service.getSessionById(id);
  }

  @Patch("sessions/:id")
  @Permissions("urna-integrity.manage")
  async updateSession(
    @Param("id") id: string,
    @Body() dto: UpdateUrnaSessionDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.updateSession(id, dto, request.user.id);
  }

  @Post("sessions/:id/batches")
  @Permissions("urna-integrity.manage")
  async addBallotBatch(
    @Param("id") id: string,
    @Body() dto: CreateMockBallotBatchDto,
  ) {
    return this.service.addBallotBatch(id, dto);
  }

  @Post("sessions/:id/batches/:batchId/type")
  @Permissions("urna-integrity.manage")
  async typeBallotBatch(
    @Param("id") id: string,
    @Param("batchId") batchId: string,
    @Body() dto: TypeMockBallotBatchDto,
  ) {
    return this.service.typeBallotBatch(id, batchId, dto);
  }

  @Post("sessions/:id/verify-hash")
  @Permissions("urna-integrity.audit")
  async verifyHash(
    @Param("id") id: string,
    @Body() dto: VerifyHashDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.verifyHash(id, dto, request.user.id);
  }

  @Post("sessions/:id/reconcile")
  @Permissions("urna-integrity.audit")
  async reconcileVotes(
    @Param("id") id: string,
    @Body() dto: ReconcileVotesDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.reconcileVotes(id, dto, request.user.id);
  }

  @Post("sessions/:id/conclude")
  @Permissions("urna-integrity.audit")
  async concludeSession(
    @Param("id") id: string,
    @Body() dto: ConcludeSessionDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.concludeSession(id, dto, request.user.id);
  }

  @Get("sealing-digests")
  @Permissions("urna-integrity.read")
  async listSealingDigests() {
    return this.service.listSealingDigests();
  }

  @Post("sealing-digests")
  @Permissions("urna-integrity.audit")
  async createSealingDigest(@Body() dto: CreateSealingDigestDto) {
    return this.service.createSealingDigest(dto);
  }
}

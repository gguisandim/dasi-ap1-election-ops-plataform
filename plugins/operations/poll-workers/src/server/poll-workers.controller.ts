import { Body, Controller, Get, Param, Post, Query, Req } from "@nestjs/common";
import { PERMISSIONS, Permissions, type AuthenticatedRequest } from "@eops/security";
import {
  AttendanceDto,
  CertificateDto,
  CheckinDto,
  DispenseDto,
  NoticeDto,
  PollWorkerDto,
  ReportDto,
  ReserveDto,
  RoundQueryDto,
  SendSummonsDto,
  SummonsDto,
  TrainingDto,
} from "./poll-workers.dto";
import { PollWorkersService } from "./poll-workers.service";

const permissions = PERMISSIONS.pollWorkers;

@Controller("poll-workers")
@Permissions(permissions.read)
export class PollWorkersController {
  constructor(private readonly service: PollWorkersService) {}

  @Get()
  list(@Req() { user }: AuthenticatedRequest) {
    return this.service.list(user.permissions.includes(permissions.manage));
  }

  @Post()
  @Permissions(permissions.read, permissions.manage)
  create(@Body() body: PollWorkerDto, @Req() { user }: AuthenticatedRequest) {
    return this.service.create(body, user.id);
  }

  @Get("references")
  references(@Req() { user }: AuthenticatedRequest) {
    return this.service.references(user.permissions.includes(permissions.manage));
  }

  @Get("summons")
  summons(@Req() { user }: AuthenticatedRequest) {
    return this.service.summonsList(user.permissions.includes(permissions.decide));
  }

  @Post("summons")
  @Permissions(permissions.read, permissions.manage)
  createSummons(@Body() body: SummonsDto, @Req() { user }: AuthenticatedRequest) {
    return this.service.createSummons(body, user.id);
  }

  @Get("summons/notice")
  @Permissions(permissions.read, permissions.manage)
  notice(@Query() query: NoticeDto) {
    return this.service.notice(query);
  }

  @Get("summons/:id/letter")
  @Permissions(permissions.read, permissions.manage)
  letter(@Param("id") id: string) {
    return this.service.getLetter(id);
  }

  @Post("summons/:id/send")
  @Permissions(permissions.read, permissions.manage)
  send(@Param("id") id: string, @Body() body: SendSummonsDto, @Req() { user }: AuthenticatedRequest) {
    return this.service.send(id, body, user.id);
  }

  @Post("summons/:id/confirm")
  @Permissions(permissions.read, permissions.manage)
  confirm(@Param("id") id: string, @Req() { user }: AuthenticatedRequest) {
    return this.service.confirm(id, user.id);
  }

  @Post("summons/:id/dispense")
  @Permissions(permissions.read, permissions.decide)
  dispense(@Param("id") id: string, @Body() body: DispenseDto, @Req() { user }: AuthenticatedRequest) {
    return this.service.dispense(id, body, user.id);
  }

  @Get("trainings")
  trainings() {
    return this.service.trainings();
  }

  @Post("trainings/record")
  @Permissions(permissions.read, permissions.manage)
  recordTraining(@Body() body: TrainingDto, @Req() { user }: AuthenticatedRequest) {
    return this.service.recordTraining(body, user.id);
  }

  @Get("sections/:sectionId/composition")
  composition(@Param("sectionId") sectionId: string, @Query() { roundId }: RoundQueryDto) {
    return this.service.composition(sectionId, roundId);
  }

  @Post("sections/:sectionId/checkin")
  @Permissions(permissions.read, permissions.attendance)
  checkin(@Param("sectionId") sectionId: string, @Body() body: CheckinDto, @Req() { user }: AuthenticatedRequest) {
    return this.service.checkin(sectionId, body, user.id);
  }

  @Post("sections/:sectionId/absence")
  @Permissions(permissions.read, permissions.attendance)
  markAbsence(@Param("sectionId") sectionId: string, @Body() body: AttendanceDto, @Req() { user }: AuthenticatedRequest) {
    return this.service.markAbsence(sectionId, body, user.id);
  }

  @Post("sections/:sectionId/reserve")
  @Permissions(permissions.read, permissions.attendance)
  reserve(@Param("sectionId") sectionId: string, @Body() body: ReserveDto, @Req() { user }: AuthenticatedRequest) {
    return this.service.activateReserve(sectionId, body, user.id);
  }

  @Get("report")
  report(@Query() query: ReportDto) {
    return this.service.report(query);
  }

  @Post("certificates")
  @Permissions(permissions.read, permissions.manage)
  issueCertificate(@Body() body: CertificateDto, @Req() { user }: AuthenticatedRequest) {
    return this.service.issueCertificate(body, user.id);
  }

  @Get("certificates/:id")
  @Permissions(permissions.read, permissions.manage)
  certificate(@Param("id") id: string) {
    return this.service.certificate(id);
  }
}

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
import {
  PERMISSIONS,
  Permissions,
  type AuthenticatedRequest,
} from "@eops/security";
import { ContingencySuppliesService } from "./contingency-supplies.service";
import {
  CancelContingencyCallDto,
  CloseContingencyCallDto,
  ContingencyQueryDto,
  CreateContingencyCallDto,
  CreateCriticalSupplyDto,
  DashboardQueryDto,
  DispatchContingencyCallDto,
  RecordCriticalSupplyMovementDto,
  ReferencesQueryDto,
  ReserveQueryDto,
  RestoreContingencyCallDto,
  SupplyQueryDto,
  SwapUrnaDto,
  TriageContingencyCallDto,
  UpdateContingencyCallDto,
  UpdateCriticalSupplyDto,
  UpsertCriticalSupplyStockDto,
} from "./dto/contingency-supplies.dto";

const permission = PERMISSIONS.contingency;

@Controller("contingency-supplies")
@Permissions(permission.read)
export class ContingencySuppliesController {
  constructor(private readonly service: ContingencySuppliesService) {}

  @Get("dashboard")
  dashboard(
    @Query() input: DashboardQueryDto,
    @Req() { user }: AuthenticatedRequest,
  ) {
    return this.service.dashboard(input, user.permissions);
  }

  @Get("references")
  references(
    @Query() input: ReferencesQueryDto,
    @Req() { user }: AuthenticatedRequest,
  ) {
    return this.service.references(input, user.permissions);
  }

  @Get("calls")
  list(
    @Query() input: ContingencyQueryDto,
    @Req() { user }: AuthenticatedRequest,
  ) {
    return this.service.list(input, user.permissions);
  }

  @Get("calls/:id")
  findOne(@Param("id") id: string, @Req() { user }: AuthenticatedRequest) {
    return this.service.findOne(id, user.permissions);
  }

  @Post("calls")
  @Permissions(permission.read, permission.create)
  create(
    @Body() input: CreateContingencyCallDto,
    @Req() { user }: AuthenticatedRequest,
  ) {
    return this.service.create(input, user.id, user.permissions);
  }

  @Patch("calls/:id")
  @Permissions(permission.read, permission.create)
  update(
    @Param("id") id: string,
    @Body() input: UpdateContingencyCallDto,
    @Req() { user }: AuthenticatedRequest,
  ) {
    return this.service.update(id, input, user.id, user.permissions);
  }

  @Post("calls/:id/triage")
  @Permissions(permission.read, permission.triage)
  triage(
    @Param("id") id: string,
    @Body() input: TriageContingencyCallDto,
    @Req() { user }: AuthenticatedRequest,
  ) {
    return this.service.triage(id, input, user.id, user.permissions);
  }

  @Post("calls/:id/dispatch")
  @Permissions(permission.read, permission.dispatch)
  dispatch(
    @Param("id") id: string,
    @Body() input: DispatchContingencyCallDto,
    @Req() { user }: AuthenticatedRequest,
  ) {
    return this.service.dispatch(id, input, user.id, user.permissions);
  }

  @Post("calls/:id/swap")
  @Permissions(permission.read, permission.dispatch)
  swap(
    @Param("id") id: string,
    @Body() input: SwapUrnaDto,
    @Req() { user }: AuthenticatedRequest,
  ) {
    return this.service.swap(id, input, user.id, user.permissions);
  }

  @Post("calls/:id/restore")
  @Permissions(permission.read, permission.close)
  restore(
    @Param("id") id: string,
    @Body() input: RestoreContingencyCallDto,
    @Req() { user }: AuthenticatedRequest,
  ) {
    return this.service.restore(id, input, user.id, user.permissions);
  }

  @Post("calls/:id/close")
  @Permissions(permission.read, permission.close)
  close(
    @Param("id") id: string,
    @Body() input: CloseContingencyCallDto,
    @Req() { user }: AuthenticatedRequest,
  ) {
    return this.service.close(id, input, user.id, user.permissions);
  }

  @Post("calls/:id/cancel")
  @Permissions(permission.read, permission.close)
  cancel(
    @Param("id") id: string,
    @Body() input: CancelContingencyCallDto,
    @Req() { user }: AuthenticatedRequest,
  ) {
    return this.service.cancel(id, input, user.id, user.permissions);
  }

  @Get("supplies")
  listSupplies(
    @Query() input: SupplyQueryDto,
    @Req() { user }: AuthenticatedRequest,
  ) {
    return this.service.listSupplies(input, user.permissions);
  }

  @Post("supplies")
  @Permissions(permission.read, permission.supplies)
  createSupply(
    @Body() input: CreateCriticalSupplyDto,
    @Req() { user }: AuthenticatedRequest,
  ) {
    return this.service.createSupply(input, user.permissions);
  }

  @Patch("supplies/:id")
  @Permissions(permission.read, permission.supplies)
  updateSupply(
    @Param("id") id: string,
    @Body() input: UpdateCriticalSupplyDto,
    @Req() { user }: AuthenticatedRequest,
  ) {
    return this.service.updateSupply(id, input, user.permissions);
  }

  @Post("supplies/:id/stock")
  @Permissions(permission.read, permission.supplies)
  upsertStock(
    @Param("id") id: string,
    @Body() input: UpsertCriticalSupplyStockDto,
    @Req() { user }: AuthenticatedRequest,
  ) {
    return this.service.upsertStock(id, input, user.id, user.permissions);
  }

  @Post("supplies/:id/movements")
  @Permissions(permission.read, permission.supplies)
  recordMovement(
    @Param("id") id: string,
    @Body() input: RecordCriticalSupplyMovementDto,
    @Req() { user }: AuthenticatedRequest,
  ) {
    return this.service.recordMovement(id, input, user.id, user.permissions);
  }

  @Get("reserves")
  reserves(
    @Query() input: ReserveQueryDto,
    @Req() { user }: AuthenticatedRequest,
  ) {
    return this.service.reserves(input, user.permissions);
  }
}

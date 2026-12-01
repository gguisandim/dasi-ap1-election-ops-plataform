import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Min,
} from "class-validator";

export class CreateUrnaSessionDto {
  @IsString()
  @IsNotEmpty()
  electionId!: string;

  @IsString()
  @IsNotEmpty()
  electoralZoneId!: string;

  @IsString()
  @IsNotEmpty()
  pollingSectionId!: string;

  @IsString()
  @IsNotEmpty()
  urnaSerialNumber!: string;

  @IsEnum(["PARALLEL_VOTING", "SECTION_BIOMETRIC"])
  @IsOptional()
  modality?: "PARALLEL_VOTING" | "SECTION_BIOMETRIC";

  @IsString()
  @IsNotEmpty()
  scheduledDate!: string;

  @IsString()
  @IsNotEmpty()
  operatorName!: string;

  @IsString()
  @IsNotEmpty()
  auditorName!: string;

  @IsString()
  @IsOptional()
  auditorEntity?: string;
}

export class UpdateUrnaSessionDto {
  @IsEnum(["SCHEDULED", "PREPARATION", "VOTING", "RECONCILING", "CONCLUDED", "INVALIDATED"])
  @IsOptional()
  status?: "SCHEDULED" | "PREPARATION" | "VOTING" | "RECONCILING" | "CONCLUDED" | "INVALIDATED";

  @IsOptional()
  zeresimaVerified?: boolean;

  @IsString()
  @IsOptional()
  concludingRemarks?: string;
}

export class CreateMockBallotBatchDto {
  @IsNumber()
  @Min(1)
  batchNumber!: number;

  @IsString()
  @IsOptional()
  originParty?: string;

  @IsNumber()
  @Min(1)
  totalBallots!: number;

  @IsObject()
  votesByOption!: Record<string, number>;
}

export class TypeMockBallotBatchDto {
  @IsString()
  @IsNotEmpty()
  typedBy!: string;
}

export class VerifyHashDto {
  @IsString()
  @IsNotEmpty()
  softwareComponent!: string;

  @IsString()
  @IsNotEmpty()
  computedHash!: string;

  @IsString()
  @IsOptional()
  digestId?: string;

  @IsString()
  @IsNotEmpty()
  verifiedBy!: string;

  @IsString()
  @IsOptional()
  notes?: string;
}

export class ReconcileVotesDto {
  @IsObject()
  computedVotes!: Record<string, number>;
}

export class ConcludeSessionDto {
  @IsEnum(["CONCLUDED", "INVALIDATED"])
  status!: "CONCLUDED" | "INVALIDATED";

  @IsString()
  @IsNotEmpty()
  concludingRemarks!: string;
}

export class CreateSealingDigestDto {
  @IsString()
  @IsNotEmpty()
  packageVersion!: string;

  @IsString()
  @IsNotEmpty()
  softwareName!: string;

  @IsString()
  @IsNotEmpty()
  expectedHash!: string;

  @IsString()
  @IsNotEmpty()
  ceremonyDate!: string;

  @IsString()
  @IsNotEmpty()
  sealedBy!: string;

  @IsString()
  @IsOptional()
  certificateInfo?: string;
}

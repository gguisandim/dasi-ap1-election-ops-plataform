import {
  ContingencyDecision,
  ContingencyFailureType,
  ContingencySeverity,
  ContingencyStatus,
  CriticalSupplyMovementKind,
} from "@prisma/client";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from "class-validator";

export class ContingencyQueryDto {
  @IsString() @Length(0, 120) @IsOptional() search?: string;
  @IsString() @IsOptional() electionId?: string;
  @IsString() @IsOptional() electoralZoneId?: string;
  @IsString() @IsOptional() pollingPlaceId?: string;
  @IsString() @IsOptional() pollingSectionId?: string;
  @IsEnum(ContingencyStatus) @IsOptional() status?: ContingencyStatus;
  @IsEnum(ContingencySeverity) @IsOptional() severity?: ContingencySeverity;
  @IsEnum(ContingencyFailureType)
  @IsOptional()
  failureType?: ContingencyFailureType;
  @IsString() @IsOptional() overdue?: string;
  @IsDateString() @IsOptional() from?: string;
  @IsDateString() @IsOptional() to?: string;
  @Type(() => Number) @IsInt() @Min(1) @IsOptional() page?: number;
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  pageSize?: number;
}

export class DashboardQueryDto {
  @IsString() @IsOptional() electionId?: string;
  @IsString() @IsOptional() electoralZoneId?: string;
}

export class ReferencesQueryDto {
  @IsString() @IsOptional() electionId?: string;
  @IsString() @IsOptional() electoralZoneId?: string;
  @IsString() @IsOptional() pollingPlaceId?: string;
}

export class CreateContingencyCallDto {
  @IsString() @Length(1, 80) electionId!: string;
  @IsString() @Length(1, 80) pollingSectionId!: string;
  @IsEnum(ContingencyFailureType) failureType!: ContingencyFailureType;
  @IsEnum(ContingencySeverity) severity!: ContingencySeverity;
  @IsString() @Length(5, 4000) description!: string;
  @IsString() @IsOptional() incidentId?: string;
  @IsDateString() @IsOptional() reportedAt?: string;
}

export class UpdateContingencyCallDto {
  @IsString()
  @Length(5, 4000)
  @ValidateIf((_, value) => value !== undefined)
  description?: string;
  @IsEnum(ContingencyFailureType)
  @ValidateIf((_, value) => value !== undefined)
  failureType?: ContingencyFailureType;
  @IsEnum(ContingencySeverity)
  @ValidateIf((_, value) => value !== undefined)
  severity?: ContingencySeverity;
  @IsString() @IsOptional() incidentId?: string | null;
}

export class TriageContingencyCallDto {
  @IsEnum(ContingencyDecision) decision!: ContingencyDecision;
  @IsString() @Length(0, 2000) @IsOptional() notes?: string;
}

export class DispatchSupplyDto {
  @IsString() @Length(1, 80) supplyId!: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(1_000_000) quantity!: number;
  @IsString() @Length(1, 100) @IsOptional() scopeKey?: string;
  @IsString() @IsOptional() electoralZoneId?: string;
  @IsString() @IsOptional() pollingPlaceId?: string;
}

export class DispatchContingencyCallDto {
  @IsString() @IsOptional() assetId?: string;
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => DispatchSupplyDto)
  @IsOptional()
  supplies?: DispatchSupplyDto[];
  @IsString() @Length(0, 2000) @IsOptional() notes?: string;
}

export class SwapUrnaDto {
  @IsString() @Length(1, 80) fromAssetId!: string;
  @IsString() @Length(1, 80) toAssetId!: string;
  @IsString() @Length(1, 80) brokenSealNumber!: string;
  @IsString() @Length(1, 80) newSealNumber!: string;
  @IsBoolean() mrTransferred!: boolean;
  @IsString() @Length(0, 2000) @IsOptional() mrTransferNotes?: string;
}

export class RestoreContingencyCallDto {
  @IsBoolean() confirmed!: boolean;
  @IsString() @Length(5, 2000) notes!: string;
}

export class ContingencyActSignerDto {
  @IsString() @Length(2, 160) name!: string;
  @IsString() @Length(2, 120) role!: string;
}

export class CloseContingencyCallDto {
  @IsString() @Length(10, 4000) summary!: string;
  @IsString() @Length(5, 4000) decisions!: string;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => ContingencyActSignerDto)
  signers!: ContingencyActSignerDto[];
}

export class CancelContingencyCallDto {
  @IsString() @Length(5, 2000) reason!: string;
}

export class SupplyQueryDto {
  @IsString() @Length(0, 120) @IsOptional() search?: string;
  @IsString() @IsOptional() active?: string;
}

export class CreateCriticalSupplyDto {
  @IsString() @Length(2, 60) key!: string;
  @IsString() @Length(2, 160) name!: string;
  @IsString() @Length(1, 40) unit!: string;
}

export class UpdateCriticalSupplyDto {
  @IsString()
  @Length(2, 160)
  @ValidateIf((_, value) => value !== undefined)
  name?: string;
  @IsString()
  @Length(1, 40)
  @ValidateIf((_, value) => value !== undefined)
  unit?: string;
  @IsBoolean() @ValidateIf((_, value) => value !== undefined) active?: boolean;
}

export class UpsertCriticalSupplyStockDto {
  @Type(() => Number) @IsInt() @Min(0) @Max(1_000_000) quantity!: number;
  @Type(() => Number) @IsInt() @Min(0) @Max(1_000_000) minimumQuantity!: number;
  @IsString() @IsOptional() electoralZoneId?: string;
  @IsString() @IsOptional() pollingPlaceId?: string;
}

export class RecordCriticalSupplyMovementDto {
  @IsEnum(CriticalSupplyMovementKind) kind!: CriticalSupplyMovementKind;
  @Type(() => Number) @IsInt() @Min(0) @Max(1_000_000) quantity!: number;
  @IsString() @Length(3, 500) reason!: string;
  @IsString() @IsOptional() electoralZoneId?: string;
  @IsString() @IsOptional() pollingPlaceId?: string;
  @IsString() @IsOptional() callId?: string;
}

export class ReserveQueryDto {
  @IsString() @IsOptional() electionId?: string;
  @IsString() @IsOptional() electoralZoneId?: string;
  @IsString() @IsOptional() pollingPlaceId?: string;
}

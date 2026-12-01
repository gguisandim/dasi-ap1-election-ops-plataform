import { Type } from "class-transformer";
import { IsArray, IsEnum, IsInt, IsOptional, IsString, Max, Min } from "class-validator";
import { ExternalRecordType, ExternalRecordValidationStatus } from "@prisma/client";
export class RecordQueryDto { @IsEnum(ExternalRecordType) @IsOptional() entityType?: ExternalRecordType; @IsEnum(ExternalRecordValidationStatus) @IsOptional() validationStatus?: ExternalRecordValidationStatus; @IsString() @IsOptional() search?: string; @Type(() => Number) @IsInt() @Min(1) @IsOptional() page=1; @Type(() => Number) @IsInt() @Min(1) @Max(100) @IsOptional() pageSize=20; }
export class SyncDto { @IsArray() @IsEnum(ExternalRecordType,{each:true}) @IsOptional() entityTypes?: ExternalRecordType[]; }

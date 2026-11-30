import { Type } from "class-transformer";
import { IsArray, IsDateString, IsInt, IsOptional, IsString, Min, ValidateNested } from "class-validator";

export class AnalyticsQueryDto {
  @IsDateString() @IsOptional() from?: string;
  @IsDateString() @IsOptional() to?: string;
  @IsString() @IsOptional() electoralZoneId?: string;
  @IsString() @IsOptional() partyCode?: string;
  @IsString() @IsOptional() metric?: string;
}

export class ElectionResultInputDto {
  @IsString() electionId!: string;
  @IsString() electoralZoneId!: string;
  @IsString() partyCode!: string;
  @IsString() partyName!: string;
  @IsDateString() reportedOn!: string;
  @IsInt() @Min(0) votes!: number;
}

export class IngestElectionResultsDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => ElectionResultInputDto)
  results!: ElectionResultInputDto[];
}

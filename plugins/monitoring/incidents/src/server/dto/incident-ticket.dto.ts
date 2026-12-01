import { Type } from "class-transformer";
import { IsEnum, IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from "class-validator";
import { IncidentSeverity, IncidentTicketStatus } from "@prisma/client";

export class TicketQueryDto {
  @IsOptional() @IsString() @Length(1, 100) incidentId?: string;
  @IsOptional() @IsEnum(IncidentTicketStatus) status?: IncidentTicketStatus;
  @IsOptional() @IsEnum(IncidentSeverity) priority?: IncidentSeverity;
  @Type(() => Number) @IsInt() @Min(1) page = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize = 20;
}

export class CreateTicketDto {
  @IsString() @Length(1, 100) incidentId!: string;
  @IsString() @Length(3, 180) title!: string;
  @IsString() @Length(3, 4000) description!: string;
  @IsEnum(IncidentSeverity) priority!: IncidentSeverity;
}

export class UpdateTicketDto {
  @IsOptional() @IsString() @Length(3, 180) title?: string;
  @IsOptional() @IsString() @Length(3, 4000) description?: string;
  @IsOptional() @IsEnum(IncidentSeverity) priority?: IncidentSeverity;
  @IsOptional() @IsString() @Length(2, 160) assignedToName?: string;
  @IsOptional() @IsIn(["OPEN", "TRIAGED", "ESCALATED"]) status?: "OPEN" | "TRIAGED" | "ESCALATED";
  @IsOptional() @IsString() @Length(3, 500) reason?: string;
}

export class CloseTicketDto {
  @IsString() @Length(3, 500) reason!: string;
}

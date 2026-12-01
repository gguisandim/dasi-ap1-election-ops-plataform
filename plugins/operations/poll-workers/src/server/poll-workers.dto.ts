import { Transform } from "class-transformer";
import { IsBoolean, IsEmail, IsIn, IsISO8601, IsInt, IsNumber, IsOptional, IsString, Length, Matches, Max, Min } from "class-validator";

export const roles = ["PRESIDENT", "FIRST_WORKER", "SECOND_WORKER", "SECRETARY"] as const;
export const modules = ["APP", "IN_PERSON", "MACHINE_SIMULATION"] as const;
export const certificateKinds = ["WORKED_DAY", "TRAINING_HOURS"] as const;
const origins = ["VOLUNTEER", "SUMMONED"] as const;
const Trim = () => Transform(({ value }: { value: unknown }) => typeof value === "string" ? value.trim() : value);

export class PollWorkerDto {
  @Trim() @IsString() @Length(2, 180)
  name!: string;
  @Trim() @Matches(/^\d{12}$/)
  voterTitle!: string;
  @IsString() @Length(1, 100)
  electoralZoneId!: string;
  @IsIn(origins)
  origin!: typeof origins[number];
  @IsOptional() @Trim() @IsEmail() @Length(3, 254)
  email?: string;
  @IsOptional() @Trim() @IsString() @Length(3, 32)
  phone?: string;
  @IsOptional() @IsString() @Length(1, 100)
  preferredPollingPlaceId?: string;
  @IsOptional() @IsString() @Length(1, 100)
  userId?: string;
}

export class SummonsDto {
  @IsString() @Length(1, 100)
  pollWorkerId!: string;
  @IsString() @Length(1, 100)
  electionId!: string;
  @IsString() @Length(1, 100)
  electoralZoneId!: string;
  @IsIn(roles)
  role!: typeof roles[number];
  @IsOptional() @IsBoolean()
  reserve?: boolean;
  @IsOptional() @IsString() @Length(1, 100)
  pollingSectionId?: string;
}

export class DispenseDto {
  @Trim() @IsString() @Length(3, 2000)
  reason!: string;
  @Trim() @IsString() @Length(3, 400)
  documentRef!: string;
  @Trim() @IsString() @Length(3, 2000)
  decision!: string;
}

export class SendSummonsDto {
  @IsOptional() @IsBoolean()
  externalDelivered?: boolean;
}

export class RoundQueryDto {
  @IsString() @Length(1, 100)
  roundId!: string;
}

export class AttendanceDto extends RoundQueryDto {
  @IsString() @Length(1, 100)
  assignmentId!: string;
}

export class CheckinDto extends AttendanceDto {
  @Trim() @IsString() @Length(2, 180)
  signature!: string;
}

export class ReserveDto extends RoundQueryDto {
  @IsString() @Length(1, 100)
  summonsId!: string;
}

export class ReportDto extends RoundQueryDto {
  @IsString() @Length(1, 100)
  electionId!: string;
}

export class NoticeDto {
  @IsString() @Length(1, 100)
  electionId!: string;
  @IsString() @Length(1, 100)
  electoralZoneId!: string;
}

export class TrainingDto {
  @IsString() @Length(1, 100)
  summonsId!: string;
  @IsIn(modules)
  module!: typeof modules[number];
  @IsInt() @Min(0) @Max(100)
  score!: number;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) @Max(1000)
  hours!: number;
  @IsISO8601({ strict: true })
  completedAt!: string;
}

export class CertificateDto {
  @IsString() @Length(1, 100)
  summonsId!: string;
  @IsOptional() @IsString() @Length(1, 100)
  roundId?: string;
  @IsIn(certificateKinds)
  kind!: typeof certificateKinds[number];
}


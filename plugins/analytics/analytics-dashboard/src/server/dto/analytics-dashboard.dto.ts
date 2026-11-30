import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from "class-validator";

export class CreateOperationalKpiDto {
  @IsString()
  @IsNotEmpty()
  code!: string;

  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsEnum(["OPERATIONS", "LOGISTICS", "AUDIT", "INCIDENTS", "WORKFORCE"])
  category!: "OPERATIONS" | "LOGISTICS" | "AUDIT" | "INCIDENTS" | "WORKFORCE";

  @IsString()
  @IsOptional()
  description?: string;

  @IsNumber()
  currentValue!: number;

  @IsNumber()
  targetValue!: number;

  @IsString()
  @IsOptional()
  unit?: string;

  @IsString()
  @IsOptional()
  electionId?: string;

  @IsOptional()
  higherIsBetter?: boolean;
}

export class UpdateOperationalKpiDto {
  @IsNumber()
  @IsOptional()
  currentValue?: number;

  @IsNumber()
  @IsOptional()
  targetValue?: number;

  @IsOptional()
  higherIsBetter?: boolean;
}

export class CreateDashboardWidgetDto {
  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsEnum(["COUNTER", "BAR_CHART", "LINE_CHART", "GAUGE"])
  widgetType!: "COUNTER" | "BAR_CHART" | "LINE_CHART" | "GAUGE";

  @IsString()
  @IsOptional()
  kpiCode?: string;

  @IsNumber()
  @IsOptional()
  displayOrder?: number;

  @IsNumber()
  @Min(1)
  @IsOptional()
  width?: number;

  @IsOptional()
  config?: any;
}

export class ExportReportDto {
  @IsString()
  @IsNotEmpty()
  reportName!: string;

  @IsEnum(["CSV", "JSON"])
  format!: "CSV" | "JSON";

  @IsOptional()
  filters?: any;
}

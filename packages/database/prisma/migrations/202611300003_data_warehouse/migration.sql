CREATE TABLE "DimTime" (
  "id" TEXT NOT NULL,
  "date" DATE NOT NULL,
  "year" INTEGER NOT NULL,
  "month" INTEGER NOT NULL,
  "day" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DimTime_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DimTime_date_key" ON "DimTime"("date");
CREATE INDEX "DimTime_year_month_idx" ON "DimTime"("year", "month");
CREATE TABLE "DimLocation" ("id" TEXT NOT NULL, "sourceKey" TEXT NOT NULL, "electoralZoneId" TEXT NOT NULL, "pollingPlaceId" TEXT, "zoneNumber" INTEGER NOT NULL, "zoneName" TEXT NOT NULL, "pollingPlaceName" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "DimLocation_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "DimLocation_sourceKey_key" ON "DimLocation"("sourceKey");
CREATE INDEX "DimLocation_electoralZoneId_idx" ON "DimLocation"("electoralZoneId");
CREATE TABLE "DimParty" ("id" TEXT NOT NULL, "code" TEXT NOT NULL, "name" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "DimParty_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "DimParty_code_key" ON "DimParty"("code");
CREATE TABLE "FactElectionResult" ("id" TEXT NOT NULL, "electionId" TEXT NOT NULL, "electoralZoneId" TEXT NOT NULL, "partyId" TEXT NOT NULL, "reportedOn" DATE NOT NULL, "votes" INTEGER NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "FactElectionResult_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "FactElectionResult_electionId_electoralZoneId_partyId_reportedOn_key" ON "FactElectionResult"("electionId", "electoralZoneId", "partyId", "reportedOn");
CREATE INDEX "FactElectionResult_reportedOn_electoralZoneId_idx" ON "FactElectionResult"("reportedOn", "electoralZoneId");
CREATE INDEX "FactElectionResult_partyId_reportedOn_idx" ON "FactElectionResult"("partyId", "reportedOn");
CREATE TABLE "FactOperationMetric" ("id" TEXT NOT NULL, "recordedOn" DATE NOT NULL, "locationId" TEXT, "metric" TEXT NOT NULL, "dimension" TEXT NOT NULL DEFAULT 'all', "value" INTEGER NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "FactOperationMetric_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "FactOperationMetric_recordedOn_locationId_metric_dimension_key" ON "FactOperationMetric"("recordedOn", "locationId", "metric", "dimension");
CREATE INDEX "FactOperationMetric_recordedOn_metric_idx" ON "FactOperationMetric"("recordedOn", "metric");
CREATE INDEX "FactOperationMetric_locationId_recordedOn_idx" ON "FactOperationMetric"("locationId", "recordedOn");
CREATE TABLE "WarehouseEtlRun" ("id" TEXT NOT NULL, "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "finishedAt" TIMESTAMP(3), "status" TEXT NOT NULL, "source" TEXT NOT NULL, "processedCount" INTEGER NOT NULL DEFAULT 0, "failedCount" INTEGER NOT NULL DEFAULT 0, "errorSummary" TEXT, CONSTRAINT "WarehouseEtlRun_pkey" PRIMARY KEY ("id"));
CREATE INDEX "WarehouseEtlRun_source_startedAt_idx" ON "WarehouseEtlRun"("source", "startedAt");
ALTER TABLE "FactElectionResult" ADD CONSTRAINT "FactElectionResult_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "DimParty"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "FactOperationMetric" ADD CONSTRAINT "FactOperationMetric_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "DimLocation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

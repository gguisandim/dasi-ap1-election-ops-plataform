-- CreateEnum
CREATE TYPE "ExternalRecordType" AS ENUM ('ELECTION', 'RESULT', 'STATISTIC');

-- CreateEnum
CREATE TYPE "ExternalRecordValidationStatus" AS ENUM ('VALID', 'REJECTED');

-- CreateEnum
CREATE TYPE "ExternalSyncMode" AS ENUM ('MANUAL', 'SCHEDULED');

-- CreateEnum
CREATE TYPE "ExternalSyncStatus" AS ENUM ('RUNNING', 'COMPLETED', 'PARTIAL', 'FAILED', 'SKIPPED');

-- CreateTable
CREATE TABLE "ExternalRecord" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "entityType" "ExternalRecordType" NOT NULL,
    "externalId" TEXT NOT NULL,
    "payloadHash" TEXT NOT NULL,
    "externalVersion" TEXT,
    "externalUpdatedAt" TIMESTAMP(3),
    "rawPayload" JSONB NOT NULL,
    "normalizedPayload" JSONB NOT NULL,
    "validationStatus" "ExternalRecordValidationStatus" NOT NULL DEFAULT 'VALID',
    "rejectionReason" TEXT,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExternalRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyncLog" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "entityTypes" "ExternalRecordType"[],
    "mode" "ExternalSyncMode" NOT NULL,
    "status" "ExternalSyncStatus" NOT NULL DEFAULT 'RUNNING',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "readCount" INTEGER NOT NULL DEFAULT 0,
    "createdCount" INTEGER NOT NULL DEFAULT 0,
    "updatedCount" INTEGER NOT NULL DEFAULT 0,
    "unchangedCount" INTEGER NOT NULL DEFAULT 0,
    "rejectedCount" INTEGER NOT NULL DEFAULT 0,
    "cursor" TEXT,
    "errorSummary" TEXT,
    "metadata" JSONB,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SyncLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ExternalRecord_entityType_validationStatus_lastSeenAt_idx" ON "ExternalRecord"("entityType", "validationStatus", "lastSeenAt");

-- CreateIndex
CREATE INDEX "ExternalRecord_source_externalUpdatedAt_idx" ON "ExternalRecord"("source", "externalUpdatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ExternalRecord_source_entityType_externalId_key" ON "ExternalRecord"("source", "entityType", "externalId");

-- CreateIndex
CREATE INDEX "SyncLog_status_startedAt_idx" ON "SyncLog"("status", "startedAt");

-- CreateIndex
CREATE INDEX "SyncLog_source_startedAt_idx" ON "SyncLog"("source", "startedAt");


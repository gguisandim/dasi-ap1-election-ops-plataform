-- CreateEnum
CREATE TYPE "ContingencyFailureType" AS ENUM ('POWER', 'HARDWARE', 'SEAL', 'SUPPLY', 'SOFTWARE', 'OTHER');

-- CreateEnum
CREATE TYPE "ContingencySeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "ContingencyStatus" AS ENUM ('OPEN', 'TRIAGED', 'DISPATCHED', 'SWAPPED', 'RESTORED', 'CLOSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ContingencyDecision" AS ENUM ('REPLACE_URNA', 'RESUPPLY', 'REPAIR_IN_PLACE', 'OTHER');

-- CreateEnum
CREATE TYPE "CriticalSupplyMovementKind" AS ENUM ('IN', 'OUT', 'ADJUSTMENT');

-- CreateTable
CREATE TABLE "ContingencyCall" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "electionId" TEXT NOT NULL,
    "electoralZoneId" TEXT NOT NULL,
    "pollingPlaceId" TEXT NOT NULL,
    "pollingSectionId" TEXT NOT NULL,
    "incidentId" TEXT,
    "failureType" "ContingencyFailureType" NOT NULL,
    "severity" "ContingencySeverity" NOT NULL,
    "status" "ContingencyStatus" NOT NULL DEFAULT 'OPEN',
    "decision" "ContingencyDecision",
    "description" TEXT NOT NULL,
    "triageNotes" TEXT,
    "reportedById" TEXT,
    "reportedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "triagedById" TEXT,
    "triagedAt" TIMESTAMP(3),
    "dispatchNotes" TEXT,
    "dispatchedAt" TIMESTAMP(3),
    "swappedAt" TIMESTAMP(3),
    "restoredById" TEXT,
    "restoredAt" TIMESTAMP(3),
    "restorationNotes" TEXT,
    "closedById" TEXT,
    "closedAt" TIMESTAMP(3),
    "cancelledById" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "cancellationReason" TEXT,
    "slaDeadline" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContingencyCall_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReserveUrnaAllocation" (
    "id" TEXT NOT NULL,
    "callId" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "reservationId" TEXT NOT NULL,
    "reservedById" TEXT NOT NULL,
    "allocatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "releasedAt" TIMESTAMP(3),
    "releaseReason" TEXT,

    CONSTRAINT "ReserveUrnaAllocation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ReserveUrnaAllocation_reservationId_key" ON "ReserveUrnaAllocation"("reservationId");
ALTER TABLE "ReserveUrnaAllocation" ADD CONSTRAINT "ReserveUrnaAllocation_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "AssetReservation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "UrnaSwap" (
    "id" TEXT NOT NULL,
    "callId" TEXT NOT NULL,
    "fromAssetId" TEXT NOT NULL,
    "toAssetId" TEXT NOT NULL,
    "fromSerialNumber" TEXT,
    "toSerialNumber" TEXT,
    "brokenSealNumber" TEXT NOT NULL,
    "newSealNumber" TEXT NOT NULL,
    "mrTransferred" BOOLEAN NOT NULL DEFAULT false,
    "mrTransferNotes" TEXT,
    "performedById" TEXT NOT NULL,
    "performedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UrnaSwap_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "UrnaSwap_distinct_assets" CHECK ("fromAssetId" <> "toAssetId")
);

-- CreateTable
CREATE TABLE "CriticalSupply" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CriticalSupply_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CriticalSupplyStock" (
    "id" TEXT NOT NULL,
    "supplyId" TEXT NOT NULL,
    "scopeKey" TEXT NOT NULL,
    "electoralZoneId" TEXT,
    "pollingPlaceId" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "minimumQuantity" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CriticalSupplyStock_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CriticalSupplyStock_non_negative" CHECK ("quantity" >= 0 AND "minimumQuantity" >= 0),
    CONSTRAINT "CriticalSupplyStock_canonical_scope" CHECK (
        ("pollingPlaceId" IS NOT NULL AND "electoralZoneId" IS NOT NULL AND "scopeKey" = 'PLACE:' || "pollingPlaceId")
        OR ("pollingPlaceId" IS NULL AND "electoralZoneId" IS NOT NULL AND "scopeKey" = 'ZONE:' || "electoralZoneId")
        OR ("pollingPlaceId" IS NULL AND "electoralZoneId" IS NULL AND "scopeKey" = 'GLOBAL')
    )
);

-- CreateTable
CREATE TABLE "CriticalSupplyMovement" (
    "id" TEXT NOT NULL,
    "supplyId" TEXT NOT NULL,
    "stockId" TEXT,
    "callId" TEXT,
    "kind" "CriticalSupplyMovementKind" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CriticalSupplyMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContingencyAct" (
    "id" TEXT NOT NULL,
    "callId" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "decisions" TEXT NOT NULL,
    "signers" JSONB NOT NULL,
    "closedById" TEXT NOT NULL,
    "closedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContingencyAct_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ContingencyCall_code_key" ON "ContingencyCall"("code");
CREATE INDEX "ContingencyCall_electionId_status_idx" ON "ContingencyCall"("electionId", "status");
CREATE INDEX "ContingencyCall_pollingSectionId_status_idx" ON "ContingencyCall"("pollingSectionId", "status");
CREATE INDEX "ContingencyCall_severity_status_idx" ON "ContingencyCall"("severity", "status");
CREATE INDEX "ContingencyCall_slaDeadline_status_idx" ON "ContingencyCall"("slaDeadline", "status");
CREATE INDEX "ContingencyCall_status_reportedAt_idx" ON "ContingencyCall"("status", "reportedAt");

CREATE UNIQUE INDEX "ReserveUrnaAllocation_callId_assetId_key" ON "ReserveUrnaAllocation"("callId", "assetId");
CREATE INDEX "ReserveUrnaAllocation_assetId_releasedAt_idx" ON "ReserveUrnaAllocation"("assetId", "releasedAt");
CREATE INDEX "ReserveUrnaAllocation_callId_releasedAt_idx" ON "ReserveUrnaAllocation"("callId", "releasedAt");

-- Uma urna só pode ter uma alocação ativa por vez. O serviço também valida em
-- transação, mas o índice parcial protege contra concorrência entre chamados.
CREATE UNIQUE INDEX "ReserveUrnaAllocation_active_asset_key" ON "ReserveUrnaAllocation"("assetId") WHERE "releasedAt" IS NULL;

CREATE INDEX "UrnaSwap_callId_performedAt_idx" ON "UrnaSwap"("callId", "performedAt");
CREATE INDEX "UrnaSwap_fromAssetId_idx" ON "UrnaSwap"("fromAssetId");
CREATE INDEX "UrnaSwap_toAssetId_idx" ON "UrnaSwap"("toAssetId");

CREATE UNIQUE INDEX "CriticalSupply_key_key" ON "CriticalSupply"("key");
CREATE INDEX "CriticalSupply_active_name_idx" ON "CriticalSupply"("active", "name");

CREATE UNIQUE INDEX "CriticalSupplyStock_supplyId_scopeKey_key" ON "CriticalSupplyStock"("supplyId", "scopeKey");
CREATE INDEX "CriticalSupplyStock_supplyId_quantity_idx" ON "CriticalSupplyStock"("supplyId", "quantity");
CREATE INDEX "CriticalSupplyStock_scopeKey_idx" ON "CriticalSupplyStock"("scopeKey");

CREATE INDEX "CriticalSupplyMovement_supplyId_createdAt_idx" ON "CriticalSupplyMovement"("supplyId", "createdAt");
CREATE INDEX "CriticalSupplyMovement_stockId_createdAt_idx" ON "CriticalSupplyMovement"("stockId", "createdAt");
CREATE INDEX "CriticalSupplyMovement_callId_idx" ON "CriticalSupplyMovement"("callId");

CREATE UNIQUE INDEX "ContingencyAct_callId_key" ON "ContingencyAct"("callId");
CREATE INDEX "ContingencyAct_closedAt_idx" ON "ContingencyAct"("closedAt");

-- AddForeignKey
ALTER TABLE "ReserveUrnaAllocation" ADD CONSTRAINT "ReserveUrnaAllocation_callId_fkey" FOREIGN KEY ("callId") REFERENCES "ContingencyCall"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UrnaSwap" ADD CONSTRAINT "UrnaSwap_callId_fkey" FOREIGN KEY ("callId") REFERENCES "ContingencyCall"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CriticalSupplyStock" ADD CONSTRAINT "CriticalSupplyStock_supplyId_fkey" FOREIGN KEY ("supplyId") REFERENCES "CriticalSupply"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CriticalSupplyMovement" ADD CONSTRAINT "CriticalSupplyMovement_supplyId_fkey" FOREIGN KEY ("supplyId") REFERENCES "CriticalSupply"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CriticalSupplyMovement" ADD CONSTRAINT "CriticalSupplyMovement_stockId_fkey" FOREIGN KEY ("stockId") REFERENCES "CriticalSupplyStock"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CriticalSupplyMovement" ADD CONSTRAINT "CriticalSupplyMovement_callId_fkey" FOREIGN KEY ("callId") REFERENCES "ContingencyCall"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ContingencyAct" ADD CONSTRAINT "ContingencyAct_callId_fkey" FOREIGN KEY ("callId") REFERENCES "ContingencyCall"("id") ON DELETE CASCADE ON UPDATE CASCADE;

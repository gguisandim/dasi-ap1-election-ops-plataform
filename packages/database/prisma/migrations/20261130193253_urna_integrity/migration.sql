-- CreateEnum
CREATE TYPE "UrnaIntegrityMode" AS ENUM ('PARALLEL_VOTING', 'SECTION_BIOMETRIC');

-- CreateEnum
CREATE TYPE "UrnaIntegrityStatus" AS ENUM ('SCHEDULED', 'PREPARATION', 'VOTING', 'RECONCILING', 'CONCLUDED', 'INVALIDATED');

-- CreateEnum
CREATE TYPE "UrnaIntegrityFindingKind" AS ENUM ('HASH_MISMATCH', 'VOTE_DIVERGENCE', 'PROCEDURAL', 'NOTE');

-- CreateTable
CREATE TABLE "UrnaIntegrityAudit" (
    "id" TEXT NOT NULL,
    "electionId" TEXT NOT NULL,
    "electoralZoneId" TEXT NOT NULL,
    "pollingSectionId" TEXT,
    "assetId" TEXT,
    "urnSerialNumber" TEXT NOT NULL,
    "mode" "UrnaIntegrityMode" NOT NULL,
    "status" "UrnaIntegrityStatus" NOT NULL DEFAULT 'SCHEDULED',
    "operatorId" TEXT NOT NULL,
    "auditorId" TEXT NOT NULL,
    "preparationConfirmedAt" TIMESTAMP(3),
    "reconciliationAt" TIMESTAMP(3),
    "concludedAt" TIMESTAMP(3),
    "conclusionJustification" TEXT,
    "operatorSignature" TEXT,
    "auditorSignature" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UrnaIntegrityAudit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UrnaMockBallotBatch" (
    "id" TEXT NOT NULL,
    "auditId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "expectedVotes" JSONB NOT NULL,
    "computedVotes" JSONB,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UrnaMockBallotBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UrnaHashVerification" (
    "id" TEXT NOT NULL,
    "auditId" TEXT NOT NULL,
    "packageName" TEXT NOT NULL,
    "officialDigest" TEXT NOT NULL,
    "observedDigest" TEXT NOT NULL,
    "matched" BOOLEAN NOT NULL,
    "verifiedById" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UrnaHashVerification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UrnaIntegrityFinding" (
    "id" TEXT NOT NULL,
    "auditId" TEXT NOT NULL,
    "kind" "UrnaIntegrityFindingKind" NOT NULL,
    "voteKey" TEXT,
    "expectedCount" INTEGER,
    "observedCount" INTEGER,
    "description" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UrnaIntegrityFinding_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UrnaIntegrityAudit_electionId_electoralZoneId_status_idx" ON "UrnaIntegrityAudit"("electionId", "electoralZoneId", "status");

-- CreateIndex
CREATE INDEX "UrnaIntegrityAudit_urnSerialNumber_status_idx" ON "UrnaIntegrityAudit"("urnSerialNumber", "status");

-- CreateIndex
CREATE INDEX "UrnaMockBallotBatch_auditId_idx" ON "UrnaMockBallotBatch"("auditId");

-- CreateIndex
CREATE INDEX "UrnaHashVerification_auditId_matched_idx" ON "UrnaHashVerification"("auditId", "matched");

-- CreateIndex
CREATE INDEX "UrnaIntegrityFinding_auditId_kind_idx" ON "UrnaIntegrityFinding"("auditId", "kind");

-- AddForeignKey
ALTER TABLE "UrnaMockBallotBatch" ADD CONSTRAINT "UrnaMockBallotBatch_auditId_fkey" FOREIGN KEY ("auditId") REFERENCES "UrnaIntegrityAudit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UrnaHashVerification" ADD CONSTRAINT "UrnaHashVerification_auditId_fkey" FOREIGN KEY ("auditId") REFERENCES "UrnaIntegrityAudit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UrnaIntegrityFinding" ADD CONSTRAINT "UrnaIntegrityFinding_auditId_fkey" FOREIGN KEY ("auditId") REFERENCES "UrnaIntegrityAudit"("id") ON DELETE CASCADE ON UPDATE CASCADE;


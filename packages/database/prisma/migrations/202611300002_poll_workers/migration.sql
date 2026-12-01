-- CreateEnum
CREATE TYPE "PollWorkerOrigin" AS ENUM ('VOLUNTEER', 'SUMMONED');

-- CreateEnum
CREATE TYPE "PollWorkerRole" AS ENUM ('PRESIDENT', 'FIRST_WORKER', 'SECOND_WORKER', 'SECRETARY');

-- CreateEnum
CREATE TYPE "PollWorkerSummonsStatus" AS ENUM ('SUMMONED', 'CONFIRMED', 'DISPENSED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "PollWorkerTrainingModule" AS ENUM ('APP', 'IN_PERSON', 'MACHINE_SIMULATION');

-- CreateEnum
CREATE TYPE "PollWorkerCertificateKind" AS ENUM ('WORKED_DAY', 'TRAINING_HOURS');

-- CreateTable
CREATE TABLE "PollWorker" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "voterTitle" TEXT NOT NULL,
    "electoralZoneId" TEXT NOT NULL,
    "origin" "PollWorkerOrigin" NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "preferredPollingPlaceId" TEXT,
    "userId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PollWorker_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PollWorkerSummons" (
    "id" TEXT NOT NULL,
    "pollWorkerId" TEXT NOT NULL,
    "electionId" TEXT NOT NULL,
    "electoralZoneId" TEXT NOT NULL,
    "role" "PollWorkerRole" NOT NULL,
    "reserve" BOOLEAN NOT NULL DEFAULT false,
    "status" "PollWorkerSummonsStatus" NOT NULL DEFAULT 'SUMMONED',
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "sentAt" TIMESTAMP(3),
    "sentById" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "confirmedById" TEXT,
    "dispensedAt" TIMESTAMP(3),
    "dispensedById" TEXT,
    "dispenseReason" TEXT,
    "dispenseDocumentRef" TEXT,
    "dispenseDecision" TEXT,

    CONSTRAINT "PollWorkerSummons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PollWorkerTraining" (
    "id" TEXT NOT NULL,
    "summonsId" TEXT NOT NULL,
    "module" "PollWorkerTrainingModule" NOT NULL,
    "score" INTEGER NOT NULL,
    "hours" DOUBLE PRECISION NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL,
    "recordedById" TEXT NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PollWorkerTraining_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TableAssignment" (
    "id" TEXT NOT NULL,
    "summonsId" TEXT NOT NULL,
    "electionId" TEXT NOT NULL,
    "pollingSectionId" TEXT NOT NULL,
    "role" "PollWorkerRole" NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "assignedById" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "releasedById" TEXT,
    "releasedAt" TIMESTAMP(3),

    CONSTRAINT "TableAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CheckinAttendance" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "roundId" TEXT NOT NULL,
    "signature" TEXT NOT NULL,
    "checkedInById" TEXT NOT NULL,
    "checkedInAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CheckinAttendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PollWorkerAbsence" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "roundId" TEXT NOT NULL,
    "markedById" TEXT NOT NULL,
    "markedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PollWorkerAbsence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PollWorkerCertificate" (
    "id" TEXT NOT NULL,
    "summonsId" TEXT NOT NULL,
    "roundId" TEXT,
    "kind" "PollWorkerCertificateKind" NOT NULL,
    "hours" DOUBLE PRECISION,
    "issuedById" TEXT NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PollWorkerCertificate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PollWorker_voterTitle_key" ON "PollWorker"("voterTitle");

-- CreateIndex
CREATE UNIQUE INDEX "PollWorker_userId_key" ON "PollWorker"("userId");

-- CreateIndex
CREATE INDEX "PollWorker_electoralZoneId_name_idx" ON "PollWorker"("electoralZoneId", "name");

-- CreateIndex
CREATE INDEX "PollWorker_preferredPollingPlaceId_idx" ON "PollWorker"("preferredPollingPlaceId");

-- CreateIndex
CREATE INDEX "PollWorkerSummons_electionId_electoralZoneId_status_reserve_idx" ON "PollWorkerSummons"("electionId", "electoralZoneId", "status", "reserve");

-- CreateIndex
CREATE INDEX "PollWorkerSummons_electoralZoneId_idx" ON "PollWorkerSummons"("electoralZoneId");

-- CreateIndex
CREATE UNIQUE INDEX "PollWorkerSummons_pollWorkerId_electionId_key" ON "PollWorkerSummons"("pollWorkerId", "electionId");

-- CreateIndex
CREATE UNIQUE INDEX "PollWorkerTraining_summonsId_module_key" ON "PollWorkerTraining"("summonsId", "module");

-- CreateIndex
CREATE INDEX "TableAssignment_summonsId_idx" ON "TableAssignment"("summonsId");

-- CreateIndex
CREATE INDEX "TableAssignment_electionId_pollingSectionId_active_idx" ON "TableAssignment"("electionId", "pollingSectionId", "active");

-- CreateIndex
CREATE INDEX "TableAssignment_pollingSectionId_idx" ON "TableAssignment"("pollingSectionId");

-- CreateIndex
CREATE INDEX "CheckinAttendance_roundId_checkedInAt_idx" ON "CheckinAttendance"("roundId", "checkedInAt");

-- CreateIndex
CREATE UNIQUE INDEX "CheckinAttendance_assignmentId_roundId_key" ON "CheckinAttendance"("assignmentId", "roundId");

-- CreateIndex
CREATE INDEX "PollWorkerAbsence_roundId_markedAt_idx" ON "PollWorkerAbsence"("roundId", "markedAt");

-- CreateIndex
CREATE UNIQUE INDEX "PollWorkerAbsence_assignmentId_roundId_key" ON "PollWorkerAbsence"("assignmentId", "roundId");

-- CreateIndex
CREATE INDEX "PollWorkerCertificate_roundId_issuedAt_idx" ON "PollWorkerCertificate"("roundId", "issuedAt");

-- CreateIndex
CREATE UNIQUE INDEX "PollWorkerCertificate_summonsId_kind_roundId_key" ON "PollWorkerCertificate"("summonsId", "kind", "roundId");

-- AddForeignKey
ALTER TABLE "PollWorker" ADD CONSTRAINT "PollWorker_electoralZoneId_fkey" FOREIGN KEY ("electoralZoneId") REFERENCES "ElectoralZone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PollWorker" ADD CONSTRAINT "PollWorker_preferredPollingPlaceId_fkey" FOREIGN KEY ("preferredPollingPlaceId") REFERENCES "PollingPlace"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PollWorker" ADD CONSTRAINT "PollWorker_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PollWorkerSummons" ADD CONSTRAINT "PollWorkerSummons_pollWorkerId_fkey" FOREIGN KEY ("pollWorkerId") REFERENCES "PollWorker"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PollWorkerSummons" ADD CONSTRAINT "PollWorkerSummons_electionId_fkey" FOREIGN KEY ("electionId") REFERENCES "Election"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PollWorkerSummons" ADD CONSTRAINT "PollWorkerSummons_electoralZoneId_fkey" FOREIGN KEY ("electoralZoneId") REFERENCES "ElectoralZone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PollWorkerTraining" ADD CONSTRAINT "PollWorkerTraining_summonsId_fkey" FOREIGN KEY ("summonsId") REFERENCES "PollWorkerSummons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TableAssignment" ADD CONSTRAINT "TableAssignment_summonsId_fkey" FOREIGN KEY ("summonsId") REFERENCES "PollWorkerSummons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TableAssignment" ADD CONSTRAINT "TableAssignment_electionId_fkey" FOREIGN KEY ("electionId") REFERENCES "Election"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TableAssignment" ADD CONSTRAINT "TableAssignment_pollingSectionId_fkey" FOREIGN KEY ("pollingSectionId") REFERENCES "PollingSection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckinAttendance" ADD CONSTRAINT "CheckinAttendance_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "TableAssignment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckinAttendance" ADD CONSTRAINT "CheckinAttendance_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "ElectionRound"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PollWorkerAbsence" ADD CONSTRAINT "PollWorkerAbsence_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "TableAssignment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PollWorkerAbsence" ADD CONSTRAINT "PollWorkerAbsence_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "ElectionRound"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PollWorkerCertificate" ADD CONSTRAINT "PollWorkerCertificate_summonsId_fkey" FOREIGN KEY ("summonsId") REFERENCES "PollWorkerSummons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PollWorkerCertificate" ADD CONSTRAINT "PollWorkerCertificate_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "ElectionRound"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Uma vaga ativa por papel e uma vaga ativa por convocação. Vagas liberadas
-- permanecem disponíveis para consulta de presença, falta e substituição.
CREATE UNIQUE INDEX "TableAssignment_active_section_role_key"
ON "TableAssignment"("electionId", "pollingSectionId", "role")
WHERE "active";

CREATE UNIQUE INDEX "TableAssignment_active_summons_key"
ON "TableAssignment"("summonsId")
WHERE "active";

-- PostgreSQL permite repetir NULL em índices únicos. Certificados de
-- treinamento não têm turno e precisam da mesma proteção contra reemissão.
CREATE UNIQUE INDEX "PollWorkerCertificate_training_hours_key"
ON "PollWorkerCertificate"("summonsId", "kind")
WHERE "roundId" IS NULL;

ALTER TABLE "PollWorkerTraining"
    ADD CONSTRAINT "PollWorkerTraining_score_check" CHECK ("score" BETWEEN 0 AND 100),
    ADD CONSTRAINT "PollWorkerTraining_hours_check" CHECK (
        "hours" > 0 AND "hours" < 'Infinity'::double precision
    );

ALTER TABLE "CheckinAttendance"
    ADD CONSTRAINT "CheckinAttendance_signature_check" CHECK (btrim("signature") <> '');

ALTER TABLE "PollWorkerCertificate"
    ADD CONSTRAINT "PollWorkerCertificate_kind_scope_check" CHECK (
        ("kind" = 'WORKED_DAY' AND "roundId" IS NOT NULL AND "hours" IS NULL)
        OR (
            "kind" = 'TRAINING_HOURS' AND "roundId" IS NULL AND "hours" IS NOT NULL
            AND "hours" > 0 AND "hours" < 'Infinity'::double precision
        )
    );

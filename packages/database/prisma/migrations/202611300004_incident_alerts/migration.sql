CREATE TABLE "EscalationPolicy" ("id" TEXT NOT NULL, "severity" "IncidentSeverity" NOT NULL, "alertAfterMinutes" INTEGER NOT NULL, "targetLevel" INTEGER NOT NULL, "active" BOOLEAN NOT NULL DEFAULT true, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "EscalationPolicy_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "EscalationPolicy_severity_key" ON "EscalationPolicy"("severity");
CREATE TABLE "Alert" ("id" TEXT NOT NULL, "incidentId" TEXT NOT NULL, "policyId" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'OPEN', "message" TEXT NOT NULL, "acknowledgedAt" TIMESTAMP(3), "acknowledgedById" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Alert_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "Alert_incidentId_policyId_key" ON "Alert"("incidentId", "policyId");
CREATE INDEX "Alert_status_createdAt_idx" ON "Alert"("status", "createdAt");
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "EscalationPolicy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

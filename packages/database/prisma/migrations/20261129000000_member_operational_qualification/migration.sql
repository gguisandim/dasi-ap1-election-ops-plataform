CREATE TABLE "FieldMemberQualification" (
  "id" TEXT NOT NULL,
  "memberId" TEXT NOT NULL,
  "specialtyId" TEXT NOT NULL,
  "validUntil" DATE NOT NULL,
  CONSTRAINT "FieldMemberQualification_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "FieldMemberQualification_memberId_specialtyId_key" ON "FieldMemberQualification"("memberId", "specialtyId");
CREATE INDEX "FieldMemberQualification_specialtyId_idx" ON "FieldMemberQualification"("specialtyId");
ALTER TABLE "FieldMemberQualification" ADD CONSTRAINT "FieldMemberQualification_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "FieldMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FieldMemberQualification" ADD CONSTRAINT "FieldMemberQualification_specialtyId_fkey" FOREIGN KEY ("specialtyId") REFERENCES "FieldSpecialty"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "FieldAllocation" ADD COLUMN "requiredQualificationIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

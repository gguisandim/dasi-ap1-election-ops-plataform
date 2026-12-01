-- AlterTable
ALTER TABLE "FieldShift" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- RenameIndex
ALTER INDEX "FieldShiftTemplateSpecialtyRequirement_templateId_specialtyId_k" RENAME TO "FieldShiftTemplateSpecialtyRequirement_templateId_specialty_key";

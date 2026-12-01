import { BadRequestException } from "@nestjs/common";
import type {
  QualificationCheck,
  QualificationIncompatibility,
} from "../types";

export function parseQualificationDate(value: string): Date {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (
    value.startsWith("0000-") ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new BadRequestException(
      "Informe uma data de validade real no formato YYYY-MM-DD.",
    );
  }
  return date;
}

export function evaluateQualifications(
  members: readonly {
    id: string;
    name: string;
    qualifications: readonly { specialtyId: string; validUntil: Date }[];
  }[],
  requirements: readonly { id: string; name: string }[],
  referenceDate: Date,
): QualificationCheck {
  const incompatibilities: QualificationIncompatibility[] = [];
  if (requirements.length && !members.length)
    incompatibilities.push({ code: "NO_ELIGIBLE_MEMBERS" });
  const day = referenceDate.toISOString().slice(0, 10);
  for (const member of members) {
    for (const specialty of requirements) {
      const qualification = member.qualifications.find(
        (item) => item.specialtyId === specialty.id,
      );
      const detail = {
        memberId: member.id,
        memberName: member.name,
        specialtyId: specialty.id,
        specialtyName: specialty.name,
      };
      if (!qualification)
        incompatibilities.push({ ...detail, code: "MISSING_QUALIFICATION" });
      else if (qualification.validUntil.toISOString().slice(0, 10) < day) {
        incompatibilities.push({
          ...detail,
          code: "EXPIRED_QUALIFICATION",
          validUntil: qualification.validUntil.toISOString().slice(0, 10),
        });
      }
    }
  }
  return { eligible: !incompatibilities.length, incompatibilities };
}

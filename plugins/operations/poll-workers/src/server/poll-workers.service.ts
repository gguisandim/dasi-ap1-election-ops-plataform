import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, ResourceStatus, UserStatus } from "@prisma/client";
import { PrismaService } from "@eops/database";
import {
  type AttendanceDto,
  type CertificateDto,
  type CheckinDto,
  type DispenseDto,
  type NoticeDto,
  type PollWorkerDto,
  type ReportDto,
  type ReserveDto,
  type SendSummonsDto,
  type SummonsDto,
  type TrainingDto,
  roles,
} from "./poll-workers.dto";
import { attendanceRate, attendanceWindowOpen, canDispense, roundDayBounds, tableCanOpen } from "./poll-workers.rules";

const workerSummary = { id: true, name: true } as const;
const summonsInclude = {
  pollWorker: { select: workerSummary },
  election: { select: { id: true, name: true } },
  electoralZone: { select: { id: true, number: true, name: true } },
  assignments: { where: { active: true }, select: { id: true, pollingSectionId: true } },
} satisfies Prisma.PollWorkerSummonsInclude;

const roleLabels = {
  PRESIDENT: "Presidente de mesa",
  FIRST_WORKER: "1º Mesário",
  SECOND_WORKER: "2º Mesário",
  SECRETARY: "1º Secretário",
} as const;

export interface PollWorkersInbox {
  recordPollWorkerSummons(
    transaction: Prisma.TransactionClient,
    input: { userId: string; summonsId: string; title: string; message: string },
  ): Promise<unknown>;
}

function errorCode(error: unknown, code: string) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

function dateText(date: Date) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "long",
    timeZone: "America/Sao_Paulo",
  }).format(date);
}

function academicDocument(title: string, paragraphs: string[]) {
  return { title, body: ["Election Ops Platform · Documento acadêmico", ...paragraphs].join("\n\n") };
}

@Injectable()
export class PollWorkersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inbox: PollWorkersInbox,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async references(canManage: boolean) {
    const [elections, rounds, zones, places, sections, users] = await Promise.all([
      this.prisma.election.findMany({ select: { id: true, name: true, year: true }, orderBy: { year: "desc" } }),
      this.prisma.electionRound.findMany({ select: { id: true, electionId: true, roundNumber: true, date: true }, orderBy: { date: "asc" } }),
      this.prisma.electoralZone.findMany({ select: { id: true, electionId: true, number: true, name: true }, where: { status: ResourceStatus.ACTIVE }, orderBy: { number: "asc" } }),
      this.prisma.pollingPlace.findMany({ select: { id: true, electoralZoneId: true, name: true }, where: { status: ResourceStatus.ACTIVE }, orderBy: { name: "asc" } }),
      this.prisma.pollingSection.findMany({ select: { id: true, pollingPlaceId: true, number: true }, where: { status: ResourceStatus.ACTIVE }, orderBy: { number: "asc" } }),
      canManage ? this.prisma.user.findMany({
        select: { id: true, name: true },
        where: { status: UserStatus.ACTIVE, pollWorker: { is: null } },
        orderBy: { name: "asc" },
      }) : [],
    ]);
    return {
      elections,
      rounds: rounds.map(({ roundNumber, date, ...round }) => ({ ...round, number: roundNumber, electionDate: date })),
      zones,
      places,
      sections,
      users,
    };
  }

  async list(canManage: boolean) {
    return { items: await this.prisma.pollWorker.findMany({
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: {
        id: true, name: true, origin: true, electoralZoneId: true,
        preferredPollingPlaceId: true, createdAt: true,
        voterTitle: canManage, email: canManage, phone: canManage, userId: canManage,
        electoralZone: { select: { id: true, number: true, name: true } },
        preferredPollingPlace: { select: { id: true, name: true } },
        summons: {
          select: {
            id: true, status: true, role: true, reserve: true,
            election: { select: { id: true, name: true } },
            trainings: { select: { module: true, hours: true, completedAt: true } },
            assignments: {
              select: {
                pollingSectionId: true, active: true,
                attendances: { select: { roundId: true, checkedInAt: true } },
                absences: { select: { roundId: true, markedAt: true } },
              },
            },
          },
        },
      },
    }) };
  }

  async create(input: PollWorkerDto, actorId: string) {
    try {
      return await this.transaction(async (tx) => {
        const zone = await tx.electoralZone.findFirst({ where: { id: input.electoralZoneId, status: ResourceStatus.ACTIVE } });
        if (!zone) throw new BadRequestException("Selecione uma zona eleitoral ativa.");
        if (input.preferredPollingPlaceId) {
          const place = await tx.pollingPlace.findFirst({
            where: { id: input.preferredPollingPlaceId, electoralZoneId: zone.id, status: ResourceStatus.ACTIVE },
          });
          if (!place) throw new BadRequestException("O local de preferência deve pertencer à zona eleitoral.");
        }
        if (input.userId) {
          const user = await tx.user.findFirst({ where: { id: input.userId, status: UserStatus.ACTIVE } });
          if (!user) throw new BadRequestException("O usuário vinculado deve estar ativo.");
        }
        return tx.pollWorker.create({ data: { ...input, createdById: actorId } });
      });
    } catch (error) {
      if (errorCode(error, "P2002")) throw new ConflictException("O título eleitoral ou o usuário já consta em outro cadastro.");
      throw error;
    }
  }

  async summonsList(canDecide: boolean) {
    return { items: await this.prisma.pollWorkerSummons.findMany({
      include: summonsInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      omit: { dispenseReason: !canDecide, dispenseDocumentRef: !canDecide, dispenseDecision: !canDecide },
    }) };
  }

  async createSummons(input: SummonsDto, actorId: string) {
    const reserve = input.reserve ?? false;
    if (reserve === Boolean(input.pollingSectionId)) {
      throw new BadRequestException("Informe a seção da convocação titular e deixe a seção vazia para a reserva.");
    }
    try {
      return await this.transaction(async (tx) => {
        const [worker, zone] = await Promise.all([
          tx.pollWorker.findUnique({ where: { id: input.pollWorkerId } }),
          tx.electoralZone.findFirst({ where: { id: input.electoralZoneId, electionId: input.electionId, status: ResourceStatus.ACTIVE } }),
        ]);
        if (!worker || !zone || worker.electoralZoneId !== zone.id) {
          throw new BadRequestException("Mesário, zona e pleito devem corresponder ao mesmo vínculo eleitoral.");
        }
        if (input.pollingSectionId) {
          const section = await this.section(tx, input.pollingSectionId);
          if (section.pollingPlace.electoralZoneId !== zone.id) {
            throw new BadRequestException("A seção deve pertencer à zona da convocação.");
          }
        }
        const summons = await tx.pollWorkerSummons.create({
          data: {
            pollWorkerId: worker.id, electionId: zone.electionId, electoralZoneId: zone.id,
            role: input.role, reserve, createdById: actorId,
          },
        });
        if (input.pollingSectionId) {
          await tx.tableAssignment.create({
            data: {
              summonsId: summons.id, electionId: summons.electionId, pollingSectionId: input.pollingSectionId,
              role: summons.role, assignedById: actorId, assignedAt: this.now(),
            },
          });
        }
        return summons;
      });
    } catch (error) {
      if (errorCode(error, "P2002")) throw new ConflictException("Já existe convocação para o mesário neste pleito ou a vaga da seção está ocupada.");
      throw error;
    }
  }

  async confirm(id: string, actorId: string) {
    const changed = await this.prisma.pollWorkerSummons.updateMany({
      where: { id, status: "SUMMONED" },
      data: { status: "CONFIRMED", confirmedAt: this.now(), confirmedById: actorId },
    });
    if (!changed.count) {
      const summons = await this.findSummons(this.prisma, id);
      if (summons.status === "CONFIRMED") return summons;
      throw new ConflictException("A convocação não pode ser confirmada neste estado.");
    }
    return this.findSummons(this.prisma, id);
  }

  dispense(id: string, input: DispenseDto, actorId: string) {
    return this.transaction(async (tx) => {
      const summons = await this.findSummons(tx, id);
      if (!canDispense(summons.status)) throw new ConflictException("A convocação não admite dispensa neste estado.");
      const attendance = await tx.checkinAttendance.findFirst({ where: { assignment: { summonsId: id } } });
      if (attendance) throw new ConflictException("A convocação já possui presença registrada.");
      return tx.pollWorkerSummons.update({
        where: { id },
        data: {
          status: "DISPENSED", dispensedAt: this.now(), dispensedById: actorId,
          dispenseReason: input.reason, dispenseDocumentRef: input.documentRef, dispenseDecision: input.decision,
        },
      });
    });
  }

  send(id: string, input: SendSummonsDto, actorId: string) {
    return this.transaction(async (tx) => {
      const summons = await tx.pollWorkerSummons.findUnique({
        where: { id },
        include: {
          ...summonsInclude,
          pollWorker: { select: { id: true, name: true, userId: true } },
        },
      });
      if (!summons) throw new NotFoundException("Convocação não encontrada.");
      if (summons.sentAt) return { id, sentAt: summons.sentAt };
      if (!canDispense(summons.status)) throw new ConflictException("A convocação não pode ser enviada neste estado.");
      if (summons.pollWorker.userId) {
        const document = await this.letter(tx, id);
        await this.inbox.recordPollWorkerSummons(tx, {
          userId: summons.pollWorker.userId, summonsId: id, title: document.title, message: document.body,
        });
      } else if (!input?.externalDelivered) {
        throw new BadRequestException("Baixe a carta e confirme a entrega externa realizada.");
      }
      const sentAt = this.now();
      await tx.pollWorkerSummons.update({ where: { id }, data: { sentAt, sentById: actorId } });
      return { id, sentAt };
    });
  }

  async letter(tx: Prisma.TransactionClient, id: string) {
    const summons = await tx.pollWorkerSummons.findUnique({
      where: { id },
      include: {
        ...summonsInclude,
        election: {
          select: {
            name: true,
            rounds: { select: { roundNumber: true, date: true }, orderBy: { roundNumber: "asc" } },
          },
        },
        assignments: {
          where: { active: true },
          select: { pollingSection: { select: { number: true, pollingPlace: { select: { name: true, address: true } } } } },
        },
      },
    });
    if (!summons) throw new NotFoundException("Convocação não encontrada.");
    const section = summons.assignments[0]?.pollingSection;
    return academicDocument("Carta convocatória", [
      `Convocação ${summons.id} · ${summons.election.name}`,
      `${summons.pollWorker.name} · Zona ${summons.electoralZone.number} · ${roleLabels[summons.role]}`,
      section
        ? `Seção ${section.number} · ${section.pollingPlace.name} · ${section.pollingPlace.address}`
        : "Integrante do cadastro de reserva. Aguarde a designação da seção.",
      ...summons.election.rounds.map((round) => `${round.roundNumber}º turno · ${dateText(round.date)}`),
      "O registro de presença abre às 07:00 no horário de Brasília, na data do turno.",
    ]);
  }

  getLetter(id: string) {
    return this.letter(this.prisma, id);
  }

  async notice(input: NoticeDto) {
    const zone = await this.prisma.electoralZone.findFirst({
      where: { id: input.electoralZoneId, electionId: input.electionId },
      select: { number: true, name: true, election: { select: { name: true } } },
    });
    if (!zone) throw new NotFoundException("Zona eleitoral não encontrada no pleito.");
    const summons = await this.prisma.pollWorkerSummons.findMany({
      where: { electionId: input.electionId, electoralZoneId: input.electoralZoneId, status: { not: "DISPENSED" } },
      include: summonsInclude,
      orderBy: { pollWorker: { name: "asc" } },
    });
    return academicDocument("Edital de convocação", [
      `${zone.election.name} · Zona ${zone.number} · ${zone.name}`,
      ...summons.map((item) => `${item.pollWorker.name} · ${roleLabels[item.role]}${item.reserve ? " · Reserva" : ""}`),
    ]);
  }

  async trainings() {
    return { items: await this.prisma.pollWorkerTraining.findMany({
      include: { summons: { select: { pollWorker: { select: workerSummary }, election: { select: { id: true, name: true } } } } },
      orderBy: { completedAt: "desc" },
    }) };
  }

  async recordTraining(input: TrainingDto, actorId: string) {
    const { summonsId, module, score, hours } = input;
    const completedAt = new Date(input.completedAt);
    if (completedAt > this.now()) throw new BadRequestException("A conclusão do treinamento não pode estar no futuro.");
    await this.findSummons(this.prisma, summonsId);
    return this.prisma.pollWorkerTraining.upsert({
      where: { summonsId_module: { summonsId, module } },
      create: { summonsId, module, score, hours, completedAt, recordedById: actorId },
      update: { score, hours, completedAt, recordedById: actorId, recordedAt: this.now() },
    });
  }

  composition(sectionId: string, roundId: string) {
    return this.prisma.$transaction((tx) => this.sectionComposition(tx, sectionId, roundId));
  }

  checkin(sectionId: string, input: CheckinDto, actorId: string) {
    return this.transaction(async (tx) => {
      const now = this.now();
      const { round } = await this.sectionRound(tx, sectionId, input.roundId);
      this.assertWindow(round.date, now);
      const assignment = await this.findActiveAssignment(tx, sectionId, round.electionId, input.assignmentId);
      const existing = await tx.checkinAttendance.findUnique({
        where: { assignmentId_roundId: { assignmentId: assignment.id, roundId: round.id } },
        select: { id: true },
      });
      if (existing) throw new ConflictException("A presença deste mesário já foi registrada neste turno.");
      const absence = await tx.pollWorkerAbsence.findUnique({
        where: { assignmentId_roundId: { assignmentId: assignment.id, roundId: round.id } },
        select: { id: true },
      });
      if (absence) throw new ConflictException("Já existe falta registrada para esta designação no turno.");
      if (assignment.summons.status === "DISPENSED") {
        throw new ConflictException("Convocação dispensada não admite registro de presença.");
      }

      await tx.checkinAttendance.create({
        data: {
          assignmentId: assignment.id, roundId: round.id, signature: input.signature,
          checkedInAt: now, checkedInById: actorId,
        },
      });
      if (assignment.summons.status !== "CONFIRMED") {
        await tx.pollWorkerSummons.update({
          where: { id: assignment.summonsId },
          data: assignment.summons.status === "SUMMONED"
            ? { status: "CONFIRMED", confirmedAt: now, confirmedById: actorId }
            : { status: "CONFIRMED" },
        });
      }
      return this.sectionComposition(tx, sectionId, input.roundId);
    });
  }

  markAbsence(sectionId: string, input: AttendanceDto, actorId: string) {
    return this.transaction(async (tx) => {
      const now = this.now();
      const { round } = await this.sectionRound(tx, sectionId, input.roundId);
      this.assertWindow(round.date, now);
      const assignment = await this.findActiveAssignment(tx, sectionId, round.electionId, input.assignmentId);
      if (assignment.summons.status === "DISPENSED") {
        throw new ConflictException("Convocação dispensada não admite registro de falta.");
      }
      const assignmentRound = { assignmentId: assignment.id, roundId: round.id };
      const attendance = await tx.checkinAttendance.findUnique({
        where: { assignmentId_roundId: assignmentRound },
        select: { id: true },
      });
      if (attendance) throw new ConflictException("A presença deste mesário já foi registrada neste turno.");
      const absence = await tx.pollWorkerAbsence.findUnique({
        where: { assignmentId_roundId: assignmentRound },
        select: { id: true },
      });
      if (!absence) {
        await tx.pollWorkerAbsence.create({
          data: { ...assignmentRound, markedAt: now, markedById: actorId },
        });
        await tx.pollWorkerSummons.update({ where: { id: assignment.summonsId }, data: { status: "NO_SHOW" } });
      }
      return this.sectionComposition(tx, sectionId, input.roundId);
    });
  }

  async activateReserve(sectionId: string, input: ReserveDto, actorId: string) {
    try {
      return await this.transaction(async (tx) => {
        const now = this.now();
        const { section, round } = await this.sectionRound(tx, sectionId, input.roundId);
        const summons = await this.findSummons(tx, input.summonsId);
        if (!summons.reserve || !canDispense(summons.status) ||
          summons.electionId !== round.electionId ||
          summons.electoralZoneId !== section.pollingPlace.electoralZoneId) {
          throw new BadRequestException("Selecione uma reserva ativa do mesmo pleito e zona.");
        }
        const assignment = await tx.tableAssignment.findFirst({
          where: { summonsId: summons.id, active: true },
        });
        if (assignment) throw new ConflictException("Esta reserva já ocupa uma vaga.");
        const incumbent = await tx.tableAssignment.findFirst({
          where: { electionId: round.electionId, pollingSectionId: sectionId, role: summons.role, active: true },
          include: {
            summons: { select: { status: true } },
            absences: { where: { roundId: round.id }, select: { id: true } },
          },
        });
        if (incumbent && incumbent.summons.status !== "DISPENSED" && !incumbent.absences.length) {
          throw new ConflictException("A vaga permanece ocupada por titular sem dispensa ou falta no turno.");
        }
        if (incumbent) {
          await tx.tableAssignment.update({
            where: { id: incumbent.id },
            data: { active: false, releasedAt: now, releasedById: actorId },
          });
        }
        await tx.tableAssignment.create({
          data: {
            summonsId: summons.id, electionId: round.electionId, pollingSectionId: sectionId,
            role: summons.role, assignedAt: now, assignedById: actorId,
          },
        });
        return this.sectionComposition(tx, sectionId, input.roundId);
      });
    } catch (error) {
      if (errorCode(error, "P2002")) throw new ConflictException("A reserva ou a vaga já está vinculada a outra designação.");
      throw error;
    }
  }

  async report(input: ReportDto) {
    const round = await this.prisma.electionRound.findFirst({
      where: { id: input.roundId, electionId: input.electionId },
    });
    if (!round) throw new BadRequestException("Selecione um turno do pleito informado.");
    const assignmentScope = { electionId: round.electionId };
    const assignmentSummary = {
      id: true,
      pollingSection: { select: { id: true, number: true } },
      summons: { select: { id: true, pollWorker: { select: workerSummary } } },
    } as const;
    const { start, end } = roundDayBounds(round.date);
    const [attendanceCount, outstanding, absences, certificates] = await this.prisma.$transaction([
      this.prisma.checkinAttendance.count({ where: { roundId: round.id, assignment: assignmentScope } }),
      this.prisma.tableAssignment.count({
        where: {
          ...assignmentScope, assignedAt: { lt: end },
          OR: [{ releasedAt: null }, { releasedAt: { gte: start } }],
          summons: { OR: [{ dispensedAt: null }, { dispensedAt: { gte: end } }] },
          attendances: { none: { roundId: round.id } },
          absences: { none: { roundId: round.id } },
        },
      }),
      this.prisma.pollWorkerAbsence.findMany({
        where: { roundId: round.id, assignment: assignmentScope },
        select: { id: true, markedAt: true, assignment: { select: assignmentSummary } },
        orderBy: { markedAt: "asc" },
      }),
      this.prisma.pollWorkerCertificate.findMany({
        where: { summons: { electionId: round.electionId }, OR: [{ roundId: round.id }, { roundId: null }] },
        include: { summons: { select: { pollWorker: { select: workerSummary } } } },
        orderBy: { issuedAt: "desc" },
      }),
    ]);
    const expectedCount = attendanceCount + outstanding + absences.length;
    return {
      roundId: round.id,
      attendanceCount,
      expectedCount,
      attendanceRate: attendanceRate(attendanceCount, expectedCount),
      absences: absences.map((absence) => ({
        ...absence,
        pollWorker: absence.assignment.summons.pollWorker,
        pollingSection: absence.assignment.pollingSection,
      })),
      certificates: certificates.map((certificate) => ({
        ...certificate, pollWorker: certificate.summons.pollWorker,
      })),
    };
  }

  async issueCertificate(input: CertificateDto, actorId: string) {
    const { kind, summonsId } = input;
    const roundId = input.roundId ?? null;
    if ((kind === "WORKED_DAY") !== Boolean(roundId)) {
      throw new BadRequestException("Informe o turno apenas para a certidão de dia trabalhado.");
    }
    const key = { kind, summonsId, roundId };
    try {
      const certificate = await this.transaction(async (tx) => {
        await this.findSummons(tx, summonsId);
        const existing = await tx.pollWorkerCertificate.findFirst({ where: key });
        if (existing) return existing;
        let hours: number | null = null;
        if (kind === "WORKED_DAY") {
          const attendance = await tx.checkinAttendance.findFirst({
            where: { roundId: roundId ?? "", assignment: { summonsId } },
            select: { id: true },
          });
          if (!attendance) throw new BadRequestException("É necessário registrar presença no turno para emitir a certidão.");
        } else {
          const total = await tx.pollWorkerTraining.aggregate({ where: { summonsId }, _sum: { hours: true } });
          hours = Math.round((total._sum.hours ?? 0) * 100) / 100;
          if (hours <= 0) throw new BadRequestException("Registre treinamento concluído antes de emitir o certificado.");
        }
        return tx.pollWorkerCertificate.create({ data: { ...key, hours, issuedById: actorId, issuedAt: this.now() } });
      });
      return { ...certificate, ...await this.certificate(certificate.id) };
    } catch (error) {
      if (errorCode(error, "P2002") || error instanceof ConflictException) {
        const existing = await this.prisma.pollWorkerCertificate.findFirst({ where: key });
        if (existing) return { ...existing, ...await this.certificate(existing.id) };
      }
      throw error;
    }
  }

  async certificate(id: string) {
    const certificate = await this.prisma.pollWorkerCertificate.findUnique({
      where: { id },
      include: {
        summons: { include: summonsInclude },
        round: { select: { date: true, roundNumber: true } },
      },
    });
    if (!certificate) throw new NotFoundException("Certificado não encontrado.");
    const title = certificate.kind === "WORKED_DAY" ? "Certidão de dia trabalhado" : "Certificado de horas complementares";
    const summary = certificate.round
      ? `Presença registrada no ${certificate.round.roundNumber}º turno, em ${dateText(certificate.round.date)}.`
      : `Carga horária de treinamentos concluídos: ${certificate.hours} h.`;
    return academicDocument(title, [
      `Documento ${certificate.id} · Emitido em ${dateText(certificate.issuedAt)}`,
      `${certificate.summons.pollWorker.name} · ${certificate.summons.election.name}`,
      summary,
    ]);
  }

  private async sectionComposition(tx: Prisma.TransactionClient, sectionId: string, roundId: string) {
    const { section, round } = await this.sectionRound(tx, sectionId, roundId);
    const windowOpen = attendanceWindowOpen(round.date, this.now());
    const { start, end } = roundDayBounds(round.date);
    const [assignments, reserves] = await Promise.all([
      tx.tableAssignment.findMany({
        where: {
          electionId: round.electionId, pollingSectionId: section.id,
          OR: [
            { assignedAt: { lt: end }, OR: [{ releasedAt: null }, { releasedAt: { gte: start } }] },
            { attendances: { some: { roundId } } },
            { absences: { some: { roundId } } },
          ],
        },
        include: {
          summons: { select: { status: true, pollWorker: { select: workerSummary } } },
          attendances: { where: { roundId }, select: { id: true, checkedInAt: true } },
          absences: { where: { roundId }, select: { id: true, markedAt: true } },
        },
        orderBy: [{ assignedAt: "desc" }, { id: "desc" }],
      }),
      tx.pollWorkerSummons.findMany({
        where: {
          electionId: round.electionId, electoralZoneId: section.pollingPlace.electoralZoneId,
          reserve: true, status: { in: ["SUMMONED", "CONFIRMED"] }, assignments: { none: { active: true } },
        },
        select: { id: true, role: true, pollWorker: { select: workerSummary } },
        orderBy: { pollWorker: { name: "asc" } },
      }),
    ]);
    const slots = roles.map((role) => {
      const candidates = assignments.filter((item) => item.role === role);
      const assignment = candidates.find((item) => item.active) ?? candidates[0];
      return {
        role,
        assignment: assignment ? {
          id: assignment.id, summonsId: assignment.summonsId, status: assignment.summons.status,
          pollWorker: assignment.summons.pollWorker,
        } : null,
        attendance: assignment?.attendances[0] ?? null,
        absence: assignment?.absences[0] ?? null,
      };
    });
    const quorum = assignments.filter((assignment) => assignment.attendances.length > 0).length;
    return {
      sectionId, roundId, quorum, canOpen: tableCanOpen(quorum),
      windowOpen, slots, reserves,
    };
  }

  private async sectionRound(tx: Prisma.TransactionClient, sectionId: string, roundId: string) {
    const section = await this.section(tx, sectionId);
    const round = await tx.electionRound.findFirst({
      where: { id: roundId, electionId: section.pollingPlace.electoralZone.electionId },
    });
    if (!round) throw new BadRequestException("O turno deve pertencer ao pleito da seção.");
    return { section, round };
  }

  private async section(tx: Prisma.TransactionClient, id: string) {
    const section = await tx.pollingSection.findFirst({
      where: { id, status: ResourceStatus.ACTIVE, pollingPlace: { status: ResourceStatus.ACTIVE } },
      include: { pollingPlace: { include: { electoralZone: true } } },
    });
    if (!section) throw new NotFoundException("Seção eleitoral ativa não encontrada.");
    return section;
  }

  private async findSummons(tx: Prisma.TransactionClient, id: string) {
    const summons = await tx.pollWorkerSummons.findUnique({ where: { id } });
    if (!summons) throw new NotFoundException("Convocação não encontrada.");
    return summons;
  }

  private async findActiveAssignment(tx: Prisma.TransactionClient, sectionId: string, electionId: string, id: string) {
    const assignment = await tx.tableAssignment.findFirst({
      where: { id, electionId, pollingSectionId: sectionId, active: true },
      include: { summons: { select: { status: true } } },
    });
    if (!assignment) throw new NotFoundException("Designação ativa não encontrada nesta seção.");
    return assignment;
  }

  private assertWindow(roundDate: Date, now: Date) {
    if (!attendanceWindowOpen(roundDate, now)) {
      throw new ConflictException("O registro abre às 07:00 no horário de Brasília, na data do turno.");
    }
  }

  private async transaction<T>(
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
    uniqueConflict?: string,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(operation, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (errorCode(error, "P2034")) {
        throw new ConflictException("Outra atualização ocorreu nesta operação. Atualize a página e tente novamente.");
      }
      if (uniqueConflict && errorCode(error, "P2002")) throw new ConflictException(uniqueConflict);
      throw error;
    }
  }
}

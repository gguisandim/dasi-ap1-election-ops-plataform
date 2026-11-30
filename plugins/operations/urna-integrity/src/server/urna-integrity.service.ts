import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "@eops/database";
import { EventBusService } from "@eops/event-bus";
import {
  generateAuditSessionCode,
  reconcileUrnaVotes,
  verifySha512Hash,
} from "@eops/shared";
import type {
  ConcludeSessionDto,
  CreateMockBallotBatchDto,
  CreateSealingDigestDto,
  CreateUrnaSessionDto,
  ReconcileVotesDto,
  TypeMockBallotBatchDto,
  UpdateUrnaSessionDto,
  VerifyHashDto,
} from "./dto/urna-integrity.dto";

@Injectable()
export class UrnaIntegrityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBus: EventBusService,
  ) {}

  async getDashboard(electionId?: string) {
    const where = electionId ? { electionId } : {};

    const [
      totalSessions,
      parallelVotingCount,
      sectionBiometricCount,
      concludedCount,
      verifiedHashesCount,
      hashMismatchCount,
      sessions,
    ] = await Promise.all([
      this.prisma.urnaIntegritySession.count({ where }),
      this.prisma.urnaIntegritySession.count({
        where: { ...where, modality: "PARALLEL_VOTING" },
      }),
      this.prisma.urnaIntegritySession.count({
        where: { ...where, modality: "SECTION_BIOMETRIC" },
      }),
      this.prisma.urnaIntegritySession.count({
        where: { ...where, status: "CONCLUDED" },
      }),
      this.prisma.urnaHashVerification.count(),
      this.prisma.urnaHashVerification.count({ where: { status: "MISMATCH" } }),
      this.prisma.urnaIntegritySession.findMany({
        where,
        take: 10,
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    const totalDiscrepancies = sessions.reduce(
      (sum, s) => sum + (s.discrepancyCount || 0),
      0,
    );

    return {
      stats: {
        totalSessions,
        parallelVotingCount,
        sectionBiometricCount,
        concludedCount,
        discrepancyCount: totalDiscrepancies,
        verifiedHashesCount,
        hashMismatchCount,
      },
      recentSessions: sessions,
    };
  }

  async listSessions(params: {
    electionId?: string;
    electoralZoneId?: string;
    status?: string;
    modality?: string;
  }) {
    const where: any = {};
    if (params.electionId) where.electionId = params.electionId;
    if (params.electoralZoneId) where.electoralZoneId = params.electoralZoneId;
    if (params.status) where.status = params.status;
    if (params.modality) where.modality = params.modality;

    return this.prisma.urnaIntegritySession.findMany({
      where,
      orderBy: { scheduledDate: "asc" },
      include: {
        _count: {
          select: {
            ballotBatches: true,
            hashVerifications: true,
            findings: true,
          },
        },
      },
    });
  }

  async getSessionById(id: string) {
    const session = await this.prisma.urnaIntegritySession.findUnique({
      where: { id },
      include: {
        ballotBatches: { orderBy: { batchNumber: "asc" } },
        hashVerifications: { orderBy: { verifiedAt: "asc" } },
        findings: { orderBy: { loggedAt: "desc" } },
      },
    });

    if (!session) {
      throw new NotFoundException("Sessão de auditoria de urna não encontrada.");
    }

    return session;
  }

  async createSession(dto: CreateUrnaSessionDto, actorId?: string) {
    const existingActive = await this.prisma.urnaIntegritySession.findFirst({
      where: {
        urnaSerialNumber: dto.urnaSerialNumber,
        status: { notIn: ["CONCLUDED", "INVALIDATED"] },
      },
    });

    if (existingActive) {
      throw new BadRequestException(
        `Já existe uma sessão ativa (${existingActive.code}) para a urna de número de série ${dto.urnaSerialNumber}.`,
      );
    }

    const count = await this.prisma.urnaIntegritySession.count();
    const code = generateAuditSessionCode(
      new Date(dto.scheduledDate).getFullYear() || 2026,
      count + 1,
    );

    const session = await this.prisma.urnaIntegritySession.create({
      data: {
        code,
        electionId: dto.electionId,
        electoralZoneId: dto.electoralZoneId,
        pollingSectionId: dto.pollingSectionId,
        urnaSerialNumber: dto.urnaSerialNumber,
        modality: dto.modality || "PARALLEL_VOTING",
        status: "SCHEDULED",
        scheduledDate: new Date(dto.scheduledDate),
        operatorName: dto.operatorName,
        auditorName: dto.auditorName,
        auditorEntity: dto.auditorEntity,
        createdById: actorId,
      },
    });

    await this.eventBus.publish({
      name: "urna_integrity.session_scheduled",
      payload: {
        sessionId: session.id,
        code: session.code,
        electionId: session.electionId,
        electoralZoneId: session.electoralZoneId,
        pollingSectionId: session.pollingSectionId,
        urnaSerialNumber: session.urnaSerialNumber,
        modality: session.modality,
        actorId,
      },
    });

    return session;
  }

  async updateSession(id: string, dto: UpdateUrnaSessionDto, actorId?: string) {
    const current = await this.getSessionById(id);

    const data: any = {};
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.zeresimaVerified !== undefined) data.zeresimaVerified = dto.zeresimaVerified;
    if (dto.concludingRemarks !== undefined) data.concludingRemarks = dto.concludingRemarks;

    if (dto.status === "PREPARATION" && !current.startedAt) {
      data.startedAt = new Date();
    }

    const updated = await this.prisma.urnaIntegritySession.update({
      where: { id },
      data,
    });

    if (dto.status === "PREPARATION") {
      await this.eventBus.publish({
        name: "urna_integrity.preparation_started",
        payload: {
          sessionId: updated.id,
          urnaSerialNumber: updated.urnaSerialNumber,
          zeresimaVerified: updated.zeresimaVerified,
          actorId,
        },
      });
    }

    return updated;
  }

  async addBallotBatch(sessionId: string, dto: CreateMockBallotBatchDto) {
    const session = await this.getSessionById(sessionId);
    if (session.status !== "PREPARATION" && session.status !== "VOTING") {
      throw new BadRequestException(
        "Lotes de cédulas só podem ser cadastrados nos estados PREPARATION ou VOTING.",
      );
    }

    const batch = await this.prisma.mockBallotBatch.create({
      data: {
        sessionId,
        batchNumber: dto.batchNumber,
        originParty: dto.originParty,
        totalBallots: dto.totalBallots,
        votesByOption: dto.votesByOption,
      },
    });

    return batch;
  }

  async typeBallotBatch(
    sessionId: string,
    batchId: string,
    dto: TypeMockBallotBatchDto,
  ) {
    const batch = await this.prisma.mockBallotBatch.findUnique({
      where: { id: batchId },
    });

    if (!batch || batch.sessionId !== sessionId) {
      throw new NotFoundException("Lote de cédulas não encontrado na sessão.");
    }

    const updated = await this.prisma.mockBallotBatch.update({
      where: { id: batchId },
      data: {
        isTyped: true,
        typedAt: new Date(),
        typedBy: dto.typedBy,
      },
    });

    await this.eventBus.publish({
      name: "urna_integrity.batch_typed",
      payload: {
        sessionId,
        batchNumber: updated.batchNumber,
        totalBallots: updated.totalBallots,
        typedBy: dto.typedBy,
      },
    });

    return updated;
  }

  async verifyHash(sessionId: string, dto: VerifyHashDto, actorId?: string) {
    await this.getSessionById(sessionId);

    let expectedHash = "";
    if (dto.digestId) {
      const digest = await this.prisma.urnaSealingDigest.findUnique({
        where: { id: dto.digestId },
      });
      if (digest) {
        expectedHash = digest.expectedHash;
      }
    }

    const status = verifySha512Hash(dto.computedHash, expectedHash);

    const verification = await this.prisma.urnaHashVerification.create({
      data: {
        sessionId,
        digestId: dto.digestId,
        softwareComponent: dto.softwareComponent,
        computedHash: dto.computedHash,
        expectedHash,
        status,
        verifiedBy: dto.verifiedBy,
        notes: dto.notes,
      },
    });

    if (status === "MISMATCH") {
      await this.prisma.urnaIntegrityFinding.create({
        data: {
          sessionId,
          severity: "CRITICAL",
          title: `Divergência de Hash no software ${dto.softwareComponent}`,
          description: `O hash calculado (${dto.computedHash}) diverge do hash oficial lacrado (${expectedHash}).`,
          loggedBy: dto.verifiedBy,
        },
      });
    }

    await this.eventBus.publish({
      name: "urna_integrity.hash_verified",
      payload: {
        sessionId,
        softwareComponent: dto.softwareComponent,
        status,
        computedHash: dto.computedHash,
        actorId,
      },
    });

    return verification;
  }

  async reconcileVotes(sessionId: string, dto: ReconcileVotesDto, actorId?: string) {
    const session = await this.getSessionById(sessionId);

    const batches = await this.prisma.mockBallotBatch.findMany({
      where: { sessionId },
    });

    if (batches.length === 0) {
      throw new BadRequestException("Nenhum lote de cédulas cadastrado para reconciliação.");
    }

    const unTyped = batches.filter((b) => !b.isTyped);
    if (unTyped.length > 0) {
      throw new BadRequestException(
        `Existem ${unTyped.length} lotes de cédulas que ainda não foram digitados na urna.`,
      );
    }

    const reconciliation = reconcileUrnaVotes(
      batches.map((b) => ({
        votesByOption: b.votesByOption as Record<string, number>,
      })),
      dto.computedVotes,
    );

    const updated = await this.prisma.urnaIntegritySession.update({
      where: { id: sessionId },
      data: {
        status: "RECONCILING",
        totalExpectedVotes: reconciliation.totalExpectedVotes,
        totalComputedVotes: reconciliation.totalComputedVotes,
        discrepancyCount: reconciliation.discrepancyCount,
        reconciliationSummary: reconciliation as any,
      },
    });

    if (reconciliation.discrepancyCount > 0) {
      await this.prisma.urnaIntegrityFinding.create({
        data: {
          sessionId,
          severity: "CRITICAL",
          title: `Divergência apurada na reconciliação (${reconciliation.discrepancyCount} votos)`,
          description: `Foram detectadas divergências entre as cédulas simuladas e o Boletim de Urna: ${JSON.stringify(reconciliation.discrepancies)}`,
          loggedBy: session.auditorName,
        },
      });
    }

    await this.eventBus.publish({
      name: "urna_integrity.reconciled",
      payload: {
        sessionId,
        discrepancyCount: reconciliation.discrepancyCount,
        totalExpectedVotes: reconciliation.totalExpectedVotes,
        totalComputedVotes: reconciliation.totalComputedVotes,
        actorId,
      },
    });

    return {
      session: updated,
      reconciliation,
    };
  }

  async concludeSession(
    sessionId: string,
    dto: ConcludeSessionDto,
    actorId?: string,
  ) {
    const session = await this.getSessionById(sessionId);

    if (session.status !== "RECONCILING" && dto.status === "CONCLUDED") {
      throw new BadRequestException(
        "A sessão precisa passar pela etapa de reconciliação (RECONCILING) antes de ser concluída.",
      );
    }

    if (dto.status === "CONCLUDED" && session.discrepancyCount > 0) {
      if (!dto.concludingRemarks || dto.concludingRemarks.length < 20) {
        throw new BadRequestException(
          "Para concluir uma sessão com discrepâncias é obrigatório registrar uma justificativa técnica circunstanciada (mínimo 20 caracteres).",
        );
      }
    }

    const updated = await this.prisma.urnaIntegritySession.update({
      where: { id: sessionId },
      data: {
        status: dto.status,
        concludedAt: new Date(),
        concludingRemarks: dto.concludingRemarks,
      },
    });

    await this.eventBus.publish({
      name: "urna_integrity.concluded",
      payload: {
        sessionId,
        status: dto.status,
        discrepancyCount: session.discrepancyCount,
        auditorName: session.auditorName,
        actorId,
      },
    });

    return updated;
  }

  async listSealingDigests() {
    return this.prisma.urnaSealingDigest.findMany({
      orderBy: { ceremonyDate: "desc" },
    });
  }

  async createSealingDigest(dto: CreateSealingDigestDto) {
    return this.prisma.urnaSealingDigest.create({
      data: {
        packageVersion: dto.packageVersion,
        softwareName: dto.softwareName,
        expectedHash: dto.expectedHash.toLowerCase().trim(),
        ceremonyDate: new Date(dto.ceremonyDate),
        sealedBy: dto.sealedBy,
        certificateInfo: dto.certificateInfo,
      },
    });
  }
}

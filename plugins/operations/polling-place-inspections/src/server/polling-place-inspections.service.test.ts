import { BadRequestException } from "@nestjs/common";
import { PollingPlaceInspectionAnswer as Answer, PollingPlaceInspectionDimension as Dimension, PollingPlaceInspectionFindingStatus as FindingStatus, PollingPlaceInspectionFitness as Fitness, PollingPlaceInspectionSeverity as Severity, PollingPlaceInspectionStatus as Status } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import type { PrismaService } from "@eops/database";
import { PollingPlaceInspectionsService } from "./polling-place-inspections.service";
const updatedAt=new Date("2026-11-17T12:00:00.000Z"); const concurrency={expectedUpdatedAt:updatedAt.toISOString()};
function inspection(overrides:Record<string,unknown>={}){return{id:"inspection-1",electionId:"election-1",pollingPlaceId:"place-1",status:Status.IN_PROGRESS,fitness:Fitness.NOT_ASSESSED,version:1,updatedAt,lastExecutorId:"executor-1",responses:[],findings:[],assignees:[],evidenceLinks:[],...overrides};}
function setup(current=inspection()){const prisma={pollingPlaceInspection:{findUnique:vi.fn().mockResolvedValue(current),findMany:vi.fn().mockResolvedValue([]),update:vi.fn().mockImplementation(({data})=>Promise.resolve({...current,...data})),updateMany:vi.fn().mockResolvedValue({count:1})},pollingPlaceInspectionResponse:{findFirst:vi.fn(),update:vi.fn()},pollingPlaceInspectionFinding:{findFirst:vi.fn(),create:vi.fn(),update:vi.fn(),updateMany:vi.fn()},pollingPlaceInspectionReview:{create:vi.fn()},pollingPlaceInspectionHistory:{create:vi.fn(),findMany:vi.fn()},pollingPlaceInspectionEvidenceLink:{upsert:vi.fn(),updateMany:vi.fn()},$transaction:vi.fn().mockImplementation(async(value)=>Array.isArray(value)?Promise.all(value):value(prisma))};const bus={emit:vi.fn()};return{prisma,bus,service:new PollingPlaceInspectionsService(prisma as unknown as PrismaService,bus as never)};}

describe("contrato do dashboard de vistorias", () => {
  it("preserva a rodada persistida na leitura e no alias público", async () => {
    const row = inspection({ roundNumber: 3 });
    const { service, prisma } = setup(row);
    prisma.pollingPlaceInspection.findMany.mockResolvedValue([row]);
    await expect(service.get("inspection-1")).resolves.toMatchObject({ roundNumber: 3, round: 3 });
    await expect(service.list({})).resolves.toEqual([expect.objectContaining({ roundNumber: 3, round: 3 })]);
  });
  it("retorna listas e indicadores vazios compatíveis com a interface", async () => {
    const { service } = setup();
    const result = await service.dashboard({});
    expect(result).toMatchObject({ total: 0, scheduled: 0, inProgress: 0, submitted: 0, approved: 0, unfit: 0, openBlocking: 0, averageProgress: 0, coverage: 0, attention: [] });
    expect(result.byStatus).toEqual(Object.fromEntries(Object.values(Status).map((status) => [status, 0])));
    expect(result.criticalDimensions).toEqual(Object.fromEntries(Object.values(Dimension).map((dimension) => [dimension, 0])));
  });

  it("deriva contagens, progresso, aprovação e atenção de registros reais do escopo", async () => {
    const { service, prisma } = setup();
    const rows = [
      inspection({ id: "scheduled", status: Status.SCHEDULED, responses: [{ answer: Answer.COMPLIANT }, { answer: Answer.NOT_VERIFIED }], findings: [{ blocking: true, status: FindingStatus.OPEN, dimension: Dimension.ACCESS }] }),
      inspection({ id: "running", status: Status.IN_PROGRESS, responses: [{ answer: Answer.COMPLIANT }] }),
      inspection({ id: "submitted", status: Status.SUBMITTED, responses: [{ answer: Answer.NOT_VERIFIED }], findings: [{ blocking: false, status: FindingStatus.OPEN, dimension: Dimension.ENERGY }] }),
      inspection({ id: "approved", status: Status.APPROVED, fitness: Fitness.FIT, responses: [{ answer: Answer.COMPLIANT }] }),
      inspection({ id: "unfit", status: Status.DRAFT, fitness: Fitness.UNFIT, responses: [{ answer: Answer.COMPLIANT }, { answer: Answer.NOT_VERIFIED }, { answer: Answer.NOT_VERIFIED }, { answer: Answer.NOT_VERIFIED }] }),
    ];
    prisma.pollingPlaceInspection.findMany.mockResolvedValue(rows);
    const result = await service.dashboard({ electionId: "election-1", electoralZoneId: "zone-1", assigneeId: "inspector-1" });
    expect(result).toMatchObject({ total: 5, scheduled: 1, inProgress: 1, submitted: 1, approved: 1, unfit: 1, openBlocking: 1, averageProgress: 55, coverage: 20 });
    expect(result.attention.map(({ id }) => id)).toEqual(["scheduled", "unfit"]);
    expect(result.criticalDimensions).toMatchObject({ ACCESS: 1, ENERGY: 1, CONNECTIVITY: 0, SIGNAGE: 0, INFRASTRUCTURE: 0 });
    expect(prisma.pollingPlaceInspection.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ electionId: "election-1", electoralZoneId: "zone-1", assignees: { some: { userId: "inspector-1", active: true } } }) }));
  });
});
describe("regras derivadas e concorrência",()=>{
it("calcula progresso, impeditivos e dimensões críticas",async()=>{const row=inspection({responses:[{answer:Answer.COMPLIANT},{answer:Answer.NOT_APPLICABLE},{answer:Answer.NOT_VERIFIED}],findings:[{blocking:true,status:FindingStatus.OPEN,dimension:Dimension.ACCESS},{blocking:false,status:FindingStatus.IN_TREATMENT,dimension:Dimension.ENERGY},{blocking:true,status:FindingStatus.RESOLVED,dimension:Dimension.SIGNAGE}]});const{prisma,service}=setup();prisma.pollingPlaceInspection.findMany.mockResolvedValue([row]);await expect(service.list({})).resolves.toEqual([expect.objectContaining({progress:67,openBlockingFindings:1,criticalDimensions:[Dimension.ACCESS,Dimension.ENERGY]})]);});
it("recusa timestamp obsoleto com código estável",async()=>{const{service,prisma}=setup();await expect(service.update("inspection-1",{expectedUpdatedAt:"2026-11-17T11:59:59.000Z"},"actor-1")).rejects.toMatchObject({response:expect.objectContaining({code:"STALE_VERSION"})});expect(prisma.pollingPlaceInspection.update).not.toHaveBeenCalled();});
it("recusa versão obsoleta com código estável",async()=>{const{service,prisma}=setup();prisma.pollingPlaceInspection.updateMany.mockResolvedValue({count:0});await expect(service.update("inspection-1",{expectedVersion:1},"actor-1")).rejects.toMatchObject({response:expect.objectContaining({code:"STALE_VERSION"})});expect(prisma.pollingPlaceInspection.update).not.toHaveBeenCalled();});
it("aceita timestamp vigente durante a migração",async()=>{const{service}=setup();await expect(service.update("inspection-1",concurrency,"actor-1")).resolves.toBeDefined();});
it("validação inválida reverte transação de versão",async()=>{const row=inspection({status:Status.DRAFT,assignees:[]});const{service,prisma}=setup(row);prisma.pollingPlaceInspection.updateMany.mockImplementation(async()=>{row.version++;return {count:1};});prisma.$transaction.mockImplementation(async(value)=>{const before=row.version;try{return await value(prisma);}catch(error){row.version=before;throw error;}});await expect(service.schedule("inspection-1",{expectedVersion:1,plannedAt:"2026-11-18T10:00:00Z"},"actor-1")).rejects.toBeInstanceOf(BadRequestException);expect(row.version).toBe(1);});});
describe("transições e obrigatoriedade",()=>{
it("exige responsável ativo para agendar",async()=>{await expect(setup(inspection({status:Status.DRAFT,assignees:[]})).service.schedule("inspection-1",{...concurrency,plannedAt:"2026-11-18T10:00:00Z"},"actor-1")).rejects.toThrow("Agendamento exige responsável ativo");});
it("rejeita início fora dos estados permitidos",async()=>{await expect(setup(inspection({status:Status.DRAFT})).service.start("inspection-1",concurrency,"actor-1")).rejects.toThrow("Transição DRAFT -> IN_PROGRESS inválida");});
it("inicia e emite evento",async()=>{const{service,bus,prisma}=setup(inspection({status:Status.SCHEDULED}));await service.start("inspection-1",concurrency,"executor-2");expect(prisma.pollingPlaceInspection.update).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({status:Status.IN_PROGRESS,lastExecutorId:"executor-2"})}));expect(bus.emit).toHaveBeenCalledWith("polling_place_inspection.started",expect.objectContaining({inspectionId:"inspection-1",actorId:"executor-2"}));});
it("bloqueia submissão com obrigatório pendente",async()=>{await expect(setup(inspection({responses:[{required:true,answer:Answer.NOT_VERIFIED,evidenceRequired:false}]})).service.submit("inspection-1",concurrency,"actor-1")).rejects.toThrow("Itens obrigatórios");});
it("exige justificativa e evidência configurada",async()=>{const base={id:"response-1",required:true,evidenceRequired:true};await expect(setup(inspection({responses:[{...base,answer:Answer.NOT_APPLICABLE,justification:null}]})).service.submit("inspection-1",concurrency,"actor-1")).rejects.toBeInstanceOf(BadRequestException);await expect(setup(inspection({responses:[{...base,answer:Answer.NON_COMPLIANT,justification:null}]})).service.submit("inspection-1",concurrency,"actor-1")).rejects.toThrow("evidências pendentes");});});
describe("impedimentos, resolução, risco e aptidão",()=>{
it("torna achado crítico impeditivo e publica evento",async()=>{const{service,prisma,bus}=setup();prisma.pollingPlaceInspectionFinding.create.mockResolvedValue({id:"finding-1"});await service.finding("inspection-1",{...concurrency,title:"Rampa",description:"Inclinação perigosa",dimension:Dimension.ACCESS,severity:Severity.CRITICAL},"actor-1");expect(prisma.pollingPlaceInspectionFinding.create).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({blocking:true,blockingReason:"Achado crítico"})}));expect(bus.emit).toHaveBeenCalledWith("polling_place_inspection.blocking_finding_created",expect.objectContaining({findingId:"finding-1"}));});
it("resolve impeditivo e publica evento",async()=>{const{service,prisma,bus}=setup();prisma.pollingPlaceInspectionFinding.findFirst.mockResolvedValue({id:"finding-1",blocking:true});await service.resolve("inspection-1","finding-1",{...concurrency,resolution:"Rampa corrigida"},"actor-1");expect(prisma.pollingPlaceInspectionFinding.update).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({status:FindingStatus.RESOLVED,resolvedById:"actor-1"})}));expect(bus.emit).toHaveBeenCalledWith("polling_place_inspection.blocking_finding_resolved",expect.objectContaining({findingId:"finding-1"}));});
it("formaliza aceite de risco",async()=>{const{service,prisma}=setup();await service.acceptRisk("inspection-1","finding-1",{...concurrency,reason:"Mitigação temporária",validUntil:"2026-11-30T23:59:59Z"},"reviewer-1");expect(prisma.pollingPlaceInspectionFinding.updateMany).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({status:FindingStatus.ACCEPTED,riskAcceptedById:"reviewer-1",riskAcceptanceReason:"Mitigação temporária"})}));});
it("bloqueia aprovação por impeditivo, auto-revisão ou aptidão ausente",async()=>{const base={status:Status.SUBMITTED,responses:[],evidenceLinks:[],fitness:Fitness.NOT_ASSESSED};await expect(setup(inspection({...base,findings:[{blocking:true,status:FindingStatus.OPEN}]})).service.approve("inspection-1",{...concurrency,fitness:Fitness.UNFIT},"reviewer-1")).rejects.toThrow("Pendência impeditiva");await expect(setup(inspection({...base,findings:[],lastExecutorId:"reviewer-1"})).service.approve("inspection-1",{...concurrency,fitness:Fitness.FIT},"reviewer-1")).rejects.toThrow("Revisor deve ser diferente");await expect(setup(inspection({...base,findings:[]})).service.approve("inspection-1",{...concurrency,fitness:Fitness.NOT_ASSESSED},"reviewer-1")).rejects.toThrow("Aptidão explícita");});
it("impede FIT com pendência aberta",async()=>{await expect(setup(inspection({status:Status.SUBMITTED,findings:[{blocking:false,status:FindingStatus.OPEN}]})).service.approve("inspection-1",{...concurrency,fitness:Fitness.FIT},"reviewer-1")).rejects.toThrow("FIT não permite pendência aberta");});});

import { describe, expect, it, vi, beforeEach } from "vitest";
import { AnalyticsDashboardService } from "./analytics-dashboard.service";

describe("AnalyticsDashboardService", () => {
  let service: AnalyticsDashboardService;
  let prismaMock: any;
  let eventBusMock: any;

  beforeEach(() => {
    prismaMock = {
      operationalKpi: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      dashboardWidget: {
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn(),
        delete: vi.fn(),
      },
      reportExportLog: {
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn(),
      },
    };

    eventBusMock = {
      publish: vi.fn().mockResolvedValue(undefined),
    };

    service = new AnalyticsDashboardService(prismaMock, eventBusMock);
  });

  it("deve criar um KPI com status calculado e emitir evento", async () => {
    const kpiData = {
      id: "kpi-1",
      code: "KPI_POLL_WORKERS",
      name: "Comparecimento de Mesários",
      category: "WORKFORCE" as const,
      currentValue: 98,
      targetValue: 100,
      unit: "%",
      status: "ON_TRACK" as const,
      calculatedAt: new Date(),
    };

    prismaMock.operationalKpi.findUnique.mockResolvedValue(null);
    prismaMock.operationalKpi.create.mockResolvedValue(kpiData);

    const result = await service.createKpi({
      code: "KPI_POLL_WORKERS",
      name: "Comparecimento de Mesários",
      category: "WORKFORCE",
      currentValue: 98,
      targetValue: 100,
      unit: "%",
    });

    expect(result.code).toBe("KPI_POLL_WORKERS");
    expect(result.status).toBe("ON_TRACK");
    expect(prismaMock.operationalKpi.create).toHaveBeenCalled();
    expect(eventBusMock.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "analytics.kpi_calculated",
        payload: expect.objectContaining({ kpiCode: "KPI_POLL_WORKERS" }),
      }),
    );
  });

  it("não deve permitir criar KPI com código duplicado", async () => {
    prismaMock.operationalKpi.findUnique.mockResolvedValue({ id: "existente" });

    await expect(
      service.createKpi({
        code: "KPI_POLL_WORKERS",
        name: "Comparecimento",
        category: "WORKFORCE",
        currentValue: 90,
        targetValue: 100,
      }),
    ).rejects.toThrow("Já existe um KPI cadastrado");
  });

  it("deve exportar relatório consolidado e registrar histórico", async () => {
    prismaMock.operationalKpi.findMany.mockResolvedValue([
      {
        code: "KPI_TEST",
        name: "Teste",
        category: "OPERATIONS",
        currentValue: 10,
        targetValue: 10,
        unit: "un",
        status: "ON_TRACK",
        calculatedAt: new Date("2026-11-30"),
      },
    ]);

    prismaMock.reportExportLog.create.mockResolvedValue({
      id: "log-1",
      format: "CSV",
      reportName: "Relatório de Metas",
      recordsCount: 1,
    });

    const result = await service.exportReport(
      {
        reportName: "Relatório de Metas",
        format: "CSV",
      },
      "Operador CICC",
    );

    expect(result.payload).toContain("code,name,category");
    expect(result.payload).toContain("KPI_TEST,Teste,OPERATIONS");
    expect(eventBusMock.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "analytics.report_exported",
      }),
    );
  });
});

import { describe, expect, it } from "vitest";
import { calculateKpiStatus, convertToCsv } from "./analytics-dashboard";

describe("analytics-dashboard shared rules", () => {
  describe("calculateKpiStatus", () => {
    it("deve calcular status para métricas onde maior é melhor", () => {
      expect(calculateKpiStatus(98, 100, true)).toBe("ON_TRACK");
      expect(calculateKpiStatus(85, 100, true)).toBe("AT_RISK");
      expect(calculateKpiStatus(70, 100, true)).toBe("CRITICAL");
    });

    it("deve calcular status para métricas onde menor é melhor", () => {
      expect(calculateKpiStatus(9, 10, false)).toBe("ON_TRACK");
      expect(calculateKpiStatus(11, 10, false)).toBe("AT_RISK");
      expect(calculateKpiStatus(15, 10, false)).toBe("CRITICAL");
    });
  });

  describe("convertToCsv", () => {
    it("deve converter lista de objetos para string CSV válida", () => {
      const records = [
        { code: "KPI_1", name: "Presença", value: 95 },
        { code: "KPI_2", name: "Incidentes", value: 4 },
      ];
      const csv = convertToCsv(records);
      expect(csv).toContain("code,name,value");
      expect(csv).toContain("KPI_1,Presença,95");
      expect(csv).toContain("KPI_2,Incidentes,4");
    });

    it("deve escapar valores que contenham vírgulas ou aspas", () => {
      const records = [{ name: 'Zona 1, Centro', obs: 'Nota "urgente"' }];
      const csv = convertToCsv(records);
      expect(csv).toContain('"Zona 1, Centro"');
      expect(csv).toContain('"Nota ""urgente"""');
    });
  });
});

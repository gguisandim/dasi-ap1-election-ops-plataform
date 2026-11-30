import { describe, expect, it } from "vitest";
import {
  IMPACT_ENTITY_LABELS,
  IMPACT_RELATION_LABELS,
  IMPACT_RELATION_ORDER,
} from "./command-center";

describe("contrato de análise de impacto", () => {
  it("mantém rótulo para cada tipo de entidade selecionável", () => {
    expect(Object.keys(IMPACT_ENTITY_LABELS).sort()).toEqual([
      "ASSET",
      "FIELD_TEAM",
      "POLLING_PLACE",
      "VEHICLE",
    ]);
  });

  it("mantém a ordem determinística das origens de relação", () => {
    expect(IMPACT_RELATION_ORDER).toEqual([
      "ROUTE_STOP",
      "ROUTE_DELIVERY",
      "ROUTE_VEHICLE",
      "ROUTE_ALLOCATION",
      "DELIVERY_ITEM_ASSET",
      "TASK_POLLING_PLACE",
      "TASK_DISPATCH",
      "DISPATCH_POLLING_PLACE",
      "DISPATCH_TEAM",
    ]);
  });

  it("possui rótulo em português para toda origem de relação", () => {
    for (const origin of IMPACT_RELATION_ORDER) {
      expect(IMPACT_RELATION_LABELS[origin]).toMatch(/\S/);
    }
    expect(Object.keys(IMPACT_RELATION_LABELS).sort()).toEqual(
      [...IMPACT_RELATION_ORDER].sort(),
    );
  });
});

import { describe, expect, it } from "vitest";
import {
  validateActSigners,
  validateDispatchSelection,
  validateStockScope,
} from "./contingency-supplies.rules";

describe("validações do serviço de contingência", () => {
  it("bloqueia o despacho sem recurso e exige o recurso correspondente à decisão", () => {
    expect(validateDispatchSelection({ decision: "OTHER" })).toBeTruthy();
    expect(validateDispatchSelection({
      decision: "REPLACE_URNA",
      supplies: [{ quantity: 1 }],
    })).toBeTruthy();
    expect(validateDispatchSelection({
      decision: "REPLACE_URNA",
      assetId: "urna-reserva",
    })).toBeNull();
    expect(validateDispatchSelection({
      decision: "RESUPPLY",
      assetId: "urna-reserva",
    })).toBeTruthy();
    expect(validateDispatchSelection({
      decision: "RESUPPLY",
      supplies: [{ quantity: 1.5 }],
    })).toBeTruthy();
    expect(validateDispatchSelection({
      decision: "RESUPPLY",
      supplies: [{ quantity: 2 }],
    })).toBeNull();
  });

  it("exige zona ao definir estoque por local", () => {
    expect(validateStockScope({})).toBeNull();
    expect(validateStockScope({ pollingPlaceId: "local-1" })).toBeTruthy();
    expect(validateStockScope({
      pollingPlaceId: "local-1",
      electoralZoneId: "zona-1",
    })).toBeNull();
  });

  it("rejeita a ata sem aceites válidos ou com responsável duplicado", () => {
    const signer = { name: "João Silva", role: "Coordenação" };
    expect(validateActSigners([])).toBeTruthy();
    expect(validateActSigners([{ ...signer, role: "  " }])).toBeTruthy();
    expect(validateActSigners([signer, { name: " JOÃO SILVA ", role: "coordenação" }])).toBeTruthy();
    expect(validateActSigners([signer, { name: "Maria Silva", role: "Coordenação" }])).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import {
  attendanceRate,
  attendanceWindowOpen,
  canDispense,
  tableCanOpen,
} from "./poll-workers.rules";

describe("janela de presença no horário de São Paulo", () => {
  const round = new Date("2026-10-04T11:00:00.000Z");

  it.each([
    ["2026-10-04T02:59:59.000Z", false],
    ["2026-10-04T03:00:00.000Z", false],
    ["2026-10-04T09:59:59.999Z", false],
    ["2026-10-04T10:00:00.000Z", true],
    ["2026-10-05T02:59:59.999Z", true],
    ["2026-10-05T03:00:00.000Z", false],
  ])("avalia %s em relação à manhã do turno", (instant, expected) => {
    expect(attendanceWindowOpen(round, new Date(instant))).toBe(expected);
  });
});

describe("quórum, comparecimento e dispensa", () => {
  it.each([[0, false], [1, false], [2, true], [4, true]])(
    "permite abertura com %i presentes conforme o mínimo",
    (present, expected) => {
      expect(tableCanOpen(present)).toBe(expected);
    },
  );

  it("distingue denominador vazio de ausência total", () => {
    expect(attendanceRate(0, 0)).toBeNull();
    expect(attendanceRate(0, 3)).toBe(0);
  });

  it("consolida taxa percentual com duas casas de precisão", () => {
    expect(attendanceRate(2, 3)).toBe(66.67);
    expect(attendanceRate(3, 3)).toBe(100);
  });

  it.each([
    ["SUMMONED", true],
    ["CONFIRMED", true],
    ["DISPENSED", false],
    ["NO_SHOW", false],
  ])("valida dispensa no estado %s", (status, expected) => {
    expect(canDispense(status)).toBe(expected);
  });
});

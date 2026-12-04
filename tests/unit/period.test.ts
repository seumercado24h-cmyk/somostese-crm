import { describe, expect, it } from "vitest";
import { resolvePeriod } from "@/lib/dates/period";

const now = new Date("2026-12-04T15:00:00");

describe("resolvePeriod", () => {
  it("usa o mês atual por padrão", () => {
    expect(resolvePeriod({}, now)).toMatchObject({ preset: "month", from: "2026-12-01", to: "2026-12-04", granularity: "day" });
  });
  it("calcula 7 dias incluindo hoje", () => {
    expect(resolvePeriod({ periodo: "7d" }, now)).toMatchObject({ from: "2026-11-28", to: "2026-12-04" });
  });
  it("trimestre e ano", () => {
    expect(resolvePeriod({ periodo: "quarter" }, now).from).toBe("2026-10-01");
    expect(resolvePeriod({ periodo: "year" }, now)).toMatchObject({ from: "2026-01-01", granularity: "month" });
  });
  it("aceita período personalizado válido", () => {
    expect(resolvePeriod({ periodo: "custom", de: "2026-01-10", ate: "2026-03-10" }, now)).toMatchObject({ from: "2026-01-10", to: "2026-03-10", granularity: "week" });
  });
  it("rejeita período personalizado invertido ou malformado", () => {
    expect(resolvePeriod({ periodo: "custom", de: "2026-05-10", ate: "2026-01-10" }, now).from).toBe("2026-12-01");
    expect(resolvePeriod({ periodo: "custom", de: "x'; drop table", ate: "2026-01-10" }, now).from).toBe("2026-12-01");
  });
  it("ignora agrupamento inválido e limita pontos diários", () => {
    expect(resolvePeriod({ agrupar: "hora" }, now).granularity).toBe("day");
    expect(resolvePeriod({ periodo: "year", agrupar: "day" }, now).granularity).toBe("week");
  });
});

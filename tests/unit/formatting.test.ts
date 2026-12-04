import { describe, expect, it } from "vitest";
import { formatCurrency, formatPercent, initials, percentChange } from "@/lib/formatting";

describe("formatação", () => {
  it("moeda em reais", () => {
    expect(formatCurrency(1234.5).replace(/\s/g, " ")).toBe("R$ 1.234,50");
  });
  it("variação percentual", () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(50, 100)).toBe(-50);
    expect(percentChange(0, 0)).toBe(0);
    expect(percentChange(10, 0)).toBeNull();
    expect(percentChange(10, null)).toBeNull();
  });
  it("percentual sem base", () => {
    expect(formatPercent(null)).toBe("—");
    expect(formatPercent(12.345)).toBe("12,3%");
  });
  it("iniciais", () => {
    expect(initials("Rodrigo Silva Santos")).toBe("RS");
  });
});

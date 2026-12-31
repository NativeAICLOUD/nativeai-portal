import { describe, expect, it } from "vitest";
import { calculate, EXAMPLE, parseInput } from "../src/app/components/partials/payment-automation/calculate";
import { formatMoney } from "../src/app/components/partials/payment-automation/content";

describe("NativePay calculator", () => {
  it("matches the published example", () => {
    expect(calculate(EXAMPLE)).toEqual({ paid: 400, open: 100, invoiced: 415000, collected: 332000, outstanding: 83000 });
  });

  it("always splits the total exactly", () => {
    const r = calculate({ invoices: 7, amount: 333, share: 33 });
    expect(r.collected + r.outstanding).toBe(r.invoiced);
  });

  it("rejects unusable input", () => {
    expect(["", "0", "-5", "2.5", "abc", "1000001", "250"].map(parseInput)).toEqual([null, null, null, null, null, null, 250]);
  });

  it("groups thousands per language", () => {
    expect(formatMoney(415000, "en")).toBe("415,000\u00a0MKD");
    expect(formatMoney(415000, "mk")).toBe("415.000\u00a0ден.");
    expect(formatMoney(415000, "sq")).toBe("415\u00a0000\u00a0MKD");
  });
});

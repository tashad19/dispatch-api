import { describe, expect, it } from "vitest";
import { MAX_WEIGHT_KG, baseRateCents, insuranceCents, quoteRate } from "../src/pricing/rates.js";

describe("baseRateCents", () => {
  it("uses the lowest tier that fits, moving up just past a boundary", () => {
    expect(baseRateCents(0.4)).toBe(650);
    expect(baseRateCents(1)).toBe(650);
    expect(baseRateCents(1.01)).toBe(950);
    expect(baseRateCents(5)).toBe(950);
    expect(baseRateCents(5.5)).toBe(1600);
    expect(baseRateCents(50)).toBe(2800);
  });

  it("charges per started kilogram beyond 50 kg", () => {
    expect(baseRateCents(50.2)).toBe(2860);
    expect(baseRateCents(60)).toBe(3400);
    expect(baseRateCents(MAX_WEIGHT_KG)).toBe(8800);
  });
});

describe("insuranceCents", () => {
  it("is 1% of the value, free when undeclared, with a minimum premium and half-up rounding", () => {
    expect(insuranceCents(0)).toBe(0);
    expect(insuranceCents(50_000)).toBe(500);
    expect(insuranceCents(5_000)).toBe(150);
    expect(insuranceCents(25_050)).toBe(251);
  });
});

describe("quoteRate", () => {
  it("prices the cheapest parcel and rounds a half cent up", () => {
    expect(quoteRate({ weightKg: 1, zone: 1, serviceLevel: "standard" })).toMatchObject({
      currency: "USD",
      baseCents: 650,
      shippingCents: 650,
      fuelSurchargeCents: 55,
      insuranceCents: 0,
      totalCents: 705,
    });
    const halfCent = quoteRate({ weightKg: 1, zone: 2, serviceLevel: "standard" });
    expect(halfCent.shippingCents).toBe(748);
    expect(halfCent.fuelSurchargeCents).toBe(64);
    expect(halfCent.totalCents).toBe(812);
  });

  it("applies zone and service multipliers together", () => {
    const express = quoteRate({ weightKg: 5, zone: 3, serviceLevel: "express" });
    expect(express.shippingCents).toBe(2244);
    expect(express.totalCents).toBe(2435);
    const economy = quoteRate({ weightKg: 20, zone: 5, serviceLevel: "economy" });
    expect(economy.shippingCents).toBe(2584);
    expect(economy.fuelSurchargeCents).toBe(220);
    expect(economy.totalCents).toBe(2804);
  });

  it("adds insurance without applying the fuel surcharge to it", () => {
    const quote = quoteRate({ weightKg: 1, zone: 1, serviceLevel: "standard", declaredValue: 50_000 });
    expect(quote.insuranceCents).toBe(500);
    expect(quote.fuelSurchargeCents).toBe(55);
    expect(quote.totalCents).toBe(1205);
  });

  it("charges more for faster service on the same parcel", () => {
    const parcel = { weightKg: 8, zone: 4 } as const;
    const economy = quoteRate({ ...parcel, serviceLevel: "economy" }).totalCents;
    const standard = quoteRate({ ...parcel, serviceLevel: "standard" }).totalCents;
    const express = quoteRate({ ...parcel, serviceLevel: "express" }).totalCents;
    expect(economy).toBeLessThan(standard);
    expect(standard).toBeLessThan(express);
  });

  it("rejects weights and declared values outside the supported range", () => {
    for (const weightKg of [0, -2, Number.NaN, Number.POSITIVE_INFINITY, MAX_WEIGHT_KG + 0.5]) {
      expect(() => quoteRate({ weightKg, zone: 1, serviceLevel: "standard" })).toThrow(RangeError);
    }
    const base = { weightKg: 1, zone: 1, serviceLevel: "standard" } as const;
    expect(() => quoteRate({ ...base, declaredValue: 12.5 })).toThrow(RangeError);
    expect(() => quoteRate({ ...base, declaredValue: -1 })).toThrow(RangeError);
    expect(() => quoteRate({ ...base, declaredValue: 2_000_000 })).toThrow(RangeError);
  });
});

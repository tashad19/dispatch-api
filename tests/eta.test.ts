import { describe, expect, it } from "vitest";
import {
  addBusinessDays,
  estimateDelivery,
  isBusinessDay,
  toIsoDate,
  transitBusinessDays,
} from "../src/shipments/eta.js";
import type { ServiceLevel, Zone } from "../src/types.js";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

function eta(ship: string, level: ServiceLevel, zone: Zone): string {
  return toIsoDate(estimateDelivery(day(ship), level, zone));
}

describe("business day helpers", () => {
  it("treats weekends and listed holidays as non-business days", () => {
    expect(isBusinessDay(day("2026-12-19"))).toBe(false); // Saturday
    expect(isBusinessDay(day("2026-12-20"))).toBe(false); // Sunday
    expect(isBusinessDay(day("2026-12-25"))).toBe(false); // Christmas Day
    expect(isBusinessDay(day("2026-12-21"))).toBe(true); // Monday
  });

  it("adds business days across a weekend and returns the same day for zero", () => {
    expect(toIsoDate(addBusinessDays(day("2026-12-18"), 0))).toBe("2026-12-18");
    expect(toIsoDate(addBusinessDays(day("2026-12-18"), 1))).toBe("2026-12-21");
  });

  it("adds a transit day per two zones beyond the first", () => {
    expect(transitBusinessDays("economy", 1)).toBe(5);
    expect(transitBusinessDays("standard", 3)).toBe(4);
    expect(transitBusinessDays("express", 5)).toBe(3);
  });
});

describe("estimateDelivery", () => {
  it("counts business days for weekday shipments", () => {
    expect(eta("2026-12-14", "express", 5)).toBe("2026-12-17");
    expect(eta("2026-12-21", "economy", 5)).toBe("2026-12-31");
  });

  it("rolls over a weekend", () => {
    expect(eta("2026-12-18", "standard", 1)).toBe("2026-12-23");
  });

  it("starts counting on Monday when handed over on a Saturday", () => {
    expect(eta("2026-12-19", "standard", 1)).toBe("2026-12-24");
  });

  it("skips Christmas Day", () => {
    expect(eta("2026-12-22", "standard", 1)).toBe("2026-12-28");
    expect(eta("2026-12-24", "express", 1)).toBe("2026-12-28");
  });

  it("starts after a holiday when handed over on one", () => {
    expect(eta("2026-12-25", "standard", 1)).toBe("2026-12-31");
  });

  it("crosses the new year past New Year's Day", () => {
    expect(eta("2026-12-31", "express", 1)).toBe("2027-01-04");
  });

  it("rejects an unknown zone", () => {
    expect(() => estimateDelivery(day("2026-12-14"), "standard", 9 as Zone)).toThrow(RangeError);
  });
});

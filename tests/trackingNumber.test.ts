import { describe, expect, it } from "vitest";
import {
  checkDigit,
  formatTrackingNumber,
  generateTrackingNumber,
  normalizeTrackingNumber,
  validateTrackingNumber,
} from "../src/tracking/trackingNumber.js";

describe("checkDigit", () => {
  it("matches the published Luhn example and an all-zero payload", () => {
    expect(checkDigit("7992739871")).toBe(3);
    expect(checkDigit("0000000000")).toBe(0);
  });
});

describe("generateTrackingNumber", () => {
  it("builds HL + 10 digits + check digit and pads short serials", () => {
    expect(generateTrackingNumber(7992739871)).toBe("HL79927398713");
    expect(generateTrackingNumber(42)).toMatch(/^HL0{8}42\d$/);
  });

  it("produces valid numbers when the serial is random", () => {
    for (let i = 0; i < 25; i += 1) {
      expect(validateTrackingNumber(generateTrackingNumber())).toBe(true);
    }
  });

  it("rejects serials that do not fit in 10 digits", () => {
    expect(() => generateTrackingNumber(-1)).toThrow(RangeError);
    expect(() => generateTrackingNumber(1.5)).toThrow(RangeError);
    expect(() => generateTrackingNumber(10 ** 10)).toThrow(RangeError);
  });
});

describe("validateTrackingNumber", () => {
  it("accepts a correct number in any friendly spelling", () => {
    expect(validateTrackingNumber("HL79927398713")).toBe(true);
    expect(validateTrackingNumber("hl 79927 39871 3")).toBe(true);
    expect(validateTrackingNumber("HL-79927-39871-3")).toBe(true);
  });

  it("rejects wrong check digits, prefixes, lengths and characters", () => {
    expect(validateTrackingNumber("HL79927398714")).toBe(false);
    expect(validateTrackingNumber("XX79927398713")).toBe(false);
    expect(validateTrackingNumber("HL7992739871")).toBe(false);
    expect(validateTrackingNumber("HL799273987133")).toBe(false);
    expect(validateTrackingNumber("HL7992739871A")).toBe(false);
    expect(validateTrackingNumber("")).toBe(false);
  });
});

describe("normalize and format", () => {
  it("normalizes, groups valid numbers and leaves invalid input untouched", () => {
    expect(normalizeTrackingNumber(" hl-79927 39871-3 ")).toBe("HL79927398713");
    expect(formatTrackingNumber("HL79927398713")).toBe("HL 79927 39871 3");
    expect(formatTrackingNumber("not-a-number")).toBe("not-a-number");
  });
});

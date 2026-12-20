import { describe, expect, it } from "vitest";
import { isServiceLevel, isZone } from "../src/types.js";

describe("type guards", () => {
  it("accept only known service levels and integer zones 1 through 5", () => {
    expect(isServiceLevel("express")).toBe(true);
    expect(isServiceLevel("overnight")).toBe(false);
    expect(isServiceLevel(2)).toBe(false);
    expect(isZone(1)).toBe(true);
    expect(isZone(5)).toBe(true);
    expect(isZone(0)).toBe(false);
    expect(isZone(2.5)).toBe(false);
    expect(isZone("3")).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import {
  InvalidTransitionError,
  applyEvent,
  canTransition,
  createShipment,
  isTerminal,
  type Shipment,
} from "../src/shipments/status.js";

function newShipment(): Shipment {
  return createShipment(
    {
      trackingNumber: "HL00000000000",
      serviceLevel: "standard",
      zone: 2,
      origin: "Tacoma, WA",
      destination: "Olympia, WA",
      weightKg: 2.4,
      estimatedDelivery: "2026-12-23",
    },
    "2026-12-14T09:00:00Z",
  );
}

describe("canTransition", () => {
  it("allows the happy path and the exception branches", () => {
    expect(canTransition("created", "picked_up")).toBe(true);
    expect(canTransition("picked_up", "in_transit")).toBe(true);
    expect(canTransition("in_transit", "out_for_delivery")).toBe(true);
    expect(canTransition("out_for_delivery", "delivered")).toBe(true);
    expect(canTransition("exception", "in_transit")).toBe(true);
    expect(canTransition("exception", "returned")).toBe(true);
  });

  it("rejects skipped steps, backward moves and exits from terminal states", () => {
    expect(canTransition("created", "in_transit")).toBe(false);
    expect(canTransition("in_transit", "picked_up")).toBe(false);
    expect(canTransition("exception", "delivered")).toBe(false);
    expect(canTransition("delivered", "exception")).toBe(false);
    expect(isTerminal("delivered")).toBe(true);
    expect(isTerminal("returned")).toBe(true);
    expect(isTerminal("exception")).toBe(false);
  });
});

describe("applyEvent", () => {
  it("returns a new shipment, appends history and leaves the input untouched", () => {
    const before = newShipment();
    expect(before.history).toEqual([
      { status: "created", at: "2026-12-14T09:00:00Z", location: "Tacoma, WA" },
    ]);
    const after = applyEvent(before, { status: "picked_up", at: "2026-12-14T15:30:00Z" });
    expect(after).not.toBe(before);
    expect(after.status).toBe("picked_up");
    expect(after.history.map((entry) => entry.status)).toEqual(["created", "picked_up"]);
    expect(before.status).toBe("created");
    expect(before.history).toHaveLength(1);
  });

  it("walks a shipment all the way to delivered", () => {
    let shipment = newShipment();
    for (const status of ["picked_up", "in_transit", "out_for_delivery", "delivered"] as const) {
      shipment = applyEvent(shipment, { status, at: "2026-12-15T10:00:00Z" });
    }
    expect(shipment.status).toBe("delivered");
    expect(shipment.history).toHaveLength(5);
  });

  it("throws a typed error that names the rejected states", () => {
    const attempt = () => applyEvent(newShipment(), { status: "delivered", at: "2026-12-14T10:00:00Z" });
    expect(attempt).toThrow(InvalidTransitionError);
    expect(attempt).toThrow("created -> delivered");

    const delivered = { ...newShipment(), status: "delivered" as const };
    try {
      applyEvent(delivered, { status: "in_transit", at: "2026-12-16T10:00:00Z" });
      expect.unreachable("expected applyEvent to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidTransitionError);
      expect((error as InvalidTransitionError).from).toBe("delivered");
      expect((error as InvalidTransitionError).to).toBe("in_transit");
    }
  });
});

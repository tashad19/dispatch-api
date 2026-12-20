import { describe, expect, it } from "vitest";
import { createRouter } from "../src/api/router.js";
import { createDemoShipments, createSeededStore } from "../src/api/seed.js";
import { quoteRate } from "../src/pricing/rates.js";
import { formatTrackingNumber } from "../src/tracking/trackingNumber.js";

const router = createRouter(createSeededStore());
const [delivered] = createDemoShipments();

describe("GET /health", () => {
  it("reports the service is up", () => {
    expect(router({ method: "GET", path: "/health" })).toEqual({
      status: 200,
      body: { status: "ok", service: "dispatch-api" },
    });
  });
});

describe("GET /shipments/:trackingNumber", () => {
  it("returns a seeded shipment with its history", () => {
    const response = router({ method: "GET", path: `/shipments/${delivered.trackingNumber}` });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      trackingNumber: delivered.trackingNumber,
      status: "delivered",
      estimatedDelivery: "2026-12-17",
    });
    expect((response.body as { history: unknown[] }).history).toHaveLength(5);
  });

  it("accepts a formatted, URL-encoded tracking number", () => {
    const encoded = encodeURIComponent(formatTrackingNumber(delivered.trackingNumber));
    const response = router({ method: "GET", path: `/shipments/${encoded}?verbose=1` });
    expect(response.status).toBe(200);
  });

  it("distinguishes malformed numbers (400) from unknown ones (404)", () => {
    const malformed = router({ method: "GET", path: "/shipments/HL123" });
    expect(malformed.status).toBe(400);
    expect(malformed.body).toMatchObject({ error: "invalid_tracking_number" });

    const unknown = router({ method: "GET", path: "/shipments/HL79927398713" });
    expect(unknown.status).toBe(404);
    expect(unknown.body).toMatchObject({ error: "shipment_not_found" });
  });
});

describe("POST /quotes", () => {
  it("returns the same quote as quoteRate for a valid body", () => {
    const body = { weightKg: 3.2, zone: 3, serviceLevel: "express", declaredValue: 20_000 };
    const response = router({ method: "POST", path: "/quotes", body });
    expect(response.status).toBe(200);
    expect(response.body).toEqual(quoteRate({ weightKg: 3.2, zone: 3, serviceLevel: "express", declaredValue: 20_000 }));
  });

  it("returns 400 with a message for every invalid field", () => {
    const body = { weightKg: -1, zone: 7, serviceLevel: "overnight", declaredValue: 1.5 };
    const response = router({ method: "POST", path: "/quotes", body });
    expect(response.status).toBe(400);
    const { fields } = response.body as { fields: Record<string, string> };
    expect(Object.keys(fields).sort()).toEqual(["declaredValue", "serviceLevel", "weightKg", "zone"]);

    const missing = router({ method: "POST", path: "/quotes" });
    expect(missing.status).toBe(400);
    expect(missing.body).toMatchObject({ fields: { body: "must be a JSON object" } });
  });
});

describe("routing", () => {
  it("returns 404 for unknown routes and 405 for the wrong method", () => {
    expect(router({ method: "GET", path: "/parcels" }).status).toBe(404);
    expect(router({ method: "DELETE", path: "/health" }).status).toBe(405);
    expect(router({ method: "GET", path: "/quotes" }).status).toBe(405);
  });
});

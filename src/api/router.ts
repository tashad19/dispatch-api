import { quoteRate } from "../pricing/rates.js";
import { normalizeTrackingNumber, validateTrackingNumber } from "../tracking/trackingNumber.js";
import type { ShipmentStore } from "./store.js";
import { validateQuoteRequest } from "./validate.js";

export interface ApiRequest {
  method: string;
  /** Request target, optionally with a query string. */
  path: string;
  /** Parsed JSON body, if any. */
  body?: unknown;
}

export interface ApiResponse {
  status: number;
  body: unknown;
}

export type Router = (request: ApiRequest) => ApiResponse;

const json = (status: number, body: unknown): ApiResponse => ({ status, body });

const methodNotAllowed = (allowed: string): ApiResponse =>
  json(405, { error: "method_not_allowed", message: `Use ${allowed} for this endpoint` });

function lookupShipment(store: ShipmentStore, rawId: string): ApiResponse {
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawId);
  } catch {
    return json(400, { error: "invalid_tracking_number", message: "Tracking number is not valid URL encoding" });
  }
  if (!validateTrackingNumber(decoded)) {
    return json(400, {
      error: "invalid_tracking_number",
      message: "Tracking numbers look like HL + 10 digits + check digit",
    });
  }
  const shipment = store.get(decoded);
  if (!shipment) {
    return json(404, {
      error: "shipment_not_found",
      message: `No shipment for ${normalizeTrackingNumber(decoded)}`,
    });
  }
  return json(200, shipment);
}

function createQuote(body: unknown): ApiResponse {
  const result = validateQuoteRequest(body);
  if (!result.ok) {
    return json(400, { error: "validation_failed", message: "Request body is invalid", fields: result.fields });
  }
  return json(200, quoteRate(result.value));
}

/** Builds a pure request handler: no sockets, no globals, easy to call from tests. */
export function createRouter(store: ShipmentStore): Router {
  return (request) => {
    const method = request.method.toUpperCase();
    const path = request.path.split("?")[0] ?? "/";
    const segments = path.split("/").filter(Boolean);
    const [resource, id] = segments;

    if (resource === "health" && segments.length === 1) {
      return method === "GET" ? json(200, { status: "ok", service: "dispatch-api" }) : methodNotAllowed("GET");
    }
    if (resource === "quotes" && segments.length === 1) {
      return method === "POST" ? createQuote(request.body) : methodNotAllowed("POST");
    }
    if (resource === "shipments" && id !== undefined && segments.length === 2) {
      return method === "GET" ? lookupShipment(store, id) : methodNotAllowed("GET");
    }
    return json(404, { error: "not_found", message: `No route for ${method} ${path}` });
  };
}
